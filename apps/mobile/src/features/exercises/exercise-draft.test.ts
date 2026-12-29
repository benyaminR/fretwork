import { exerciseLimits as limits, type Exercise } from "@fretwork/shared";
import { autoName, draftOf, newDraft, requestOf, startingTarget, stepped } from "./exercise-draft";

describe("startingTarget", () => {
  it("is 30 changes for chord changes and 10 for a custom exercise", () => {
    expect(startingTarget("chordChanges")).toBe(30);
    expect(startingTarget("custom")).toBe(10);
  });
});

describe("newDraft", () => {
  it("starts chord changes at G ↔ C, 1:00, 60 BPM, mic on, at least 30 changes", () => {
    expect(newDraft("chordChanges")).toMatchObject({ kind: "chordChanges", name: "", durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, unit: "changes", chordA: "G", chordB: "C" });
  });

  it("starts a scale at A minor pentatonic, 2:00, mic on, no target", () => {
    expect(newDraft("scale")).toMatchObject({ kind: "scale", durationSeconds: 120, bpm: 60, metronomeOn: true, detectionOn: true, target: null, root: "A", scaleType: "minorPentatonic" });
  });

  it("starts a play-along at Wonderwall, 100 %, click off", () => {
    expect(newDraft("playAlong")).toMatchObject({ kind: "playAlong", metronomeOn: false, songId: "wonderwall", speedPercent: 100, target: null });
  });

  it("starts a custom exercise at 2:00, 60 BPM, no target, no note", () => {
    expect(newDraft("custom")).toMatchObject({ kind: "custom", durationSeconds: 120, bpm: 60, metronomeOn: true, target: null, unit: "", note: "" });
  });
});

describe("autoName", () => {
  it("names chord changes, scales and songs after what they play, and custom not at all", () => {
    expect(autoName({ ...newDraft("chordChanges"), chordA: "Am", chordB: "F" })).toBe("Am ↔ F");
    expect(autoName({ ...newDraft("scale"), root: "C#", scaleType: "blues" })).toBe("C# blues");
    expect(autoName({ ...newDraft("playAlong"), songId: "knockin" })).toBe("Knockin' on Heaven's Door");
    expect(autoName(newDraft("custom"))).toBe("");
  });
});

describe("requestOf", () => {
  it("sends only the fields of the kind, with a typed name trimmed", () => {
    expect(requestOf({ ...newDraft("chordChanges"), name: "  Campfire " })).toEqual({ kind: "chordChanges", name: "Campfire", durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, chordA: "G", chordB: "C" });
    expect(requestOf(newDraft("scale"))).toEqual({ kind: "scale", name: "A minor pentatonic", durationSeconds: 120, bpm: 60, metronomeOn: true, detectionOn: true, root: "A", scaleType: "minorPentatonic" });
    expect(requestOf(newDraft("playAlong"))).toEqual({ kind: "playAlong", name: "Wonderwall", metronomeOn: false, songId: "wonderwall", speedPercent: 100 });
  });

  it("sends a custom exercise's unit only with a target", () => {
    expect(requestOf({ ...newDraft("custom"), name: "Spider", note: "Slowly", unit: "reps" })).toEqual({ kind: "custom", name: "Spider", durationSeconds: 120, bpm: 60, metronomeOn: true, target: null, unit: null, note: "Slowly" });
    expect(requestOf({ ...newDraft("custom"), name: "Spider", target: 12, unit: " reps " })).toMatchObject({ target: 12, unit: "reps" });
  });
});

describe("draftOf", () => {
  it("fills a draft from a saved exercise, and its round trip gives the same request", () => {
    const saved: Exercise = { id: 7, kind: "custom", name: "Barre", durationSeconds: 600, bpm: 48, metronomeOn: false, target: 120, unit: "clean chords", note: "Thumb low." };
    expect(draftOf(saved)).toMatchObject({ kind: "custom", name: "Barre", durationSeconds: 600, bpm: 48, metronomeOn: false, target: 120, unit: "clean chords", note: "Thumb low." });
    expect(requestOf(draftOf(saved))).toEqual({ kind: "custom", name: "Barre", durationSeconds: 600, bpm: 48, metronomeOn: false, target: 120, unit: "clean chords", note: "Thumb low." });
  });

  it("keeps the other kinds' defaults, so that nothing is missing", () => {
    const song: Exercise = { id: 8, kind: "playAlong", name: "Slow one", metronomeOn: true, songId: "standByMe", speedPercent: 60, target: null, unit: null };
    expect(draftOf(song)).toMatchObject({ songId: "standByMe", speedPercent: 60, chordA: "G", chordB: "C", durationSeconds: 60, bpm: 60, unit: "" });
  });
});

describe("stepped", () => {
  it("moves by the step and stays inside the limits", () => {
    expect(stepped(60, 1, limits.bpm)).toBe(61);
    expect(stepped(250, 1, limits.bpm)).toBe(250);
    expect(stepped(30, -1, limits.bpm)).toBe(30);
    expect(stepped(60, 1, limits.durationSeconds)).toBe(75);
    expect(stepped(15, -1, limits.durationSeconds)).toBe(15);
    expect(stepped(3600, 1, limits.durationSeconds)).toBe(3600);
    expect(stepped(100, 1, limits.speedPercent)).toBe(100);
    expect(stepped(50, -1, limits.speedPercent)).toBe(50);
    expect(stepped(55, -1, limits.speedPercent)).toBe(50);
  });

});

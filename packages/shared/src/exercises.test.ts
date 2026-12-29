import { describe, expect, it } from "vitest";
import { exercise, exerciseKindNames, exerciseKinds, exerciseLimits, exerciseList, exerciseRequest, runTiming, type Exercise } from "./exercises";

const chordChanges = { kind: "chordChanges", name: "G ↔ C", durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, chordA: "G", chordB: "C" };
const scale = { kind: "scale", name: "A minor pentatonic", durationSeconds: 120, bpm: 60, metronomeOn: true, detectionOn: true, root: "A", scaleType: "minorPentatonic" };
const playAlong = { kind: "playAlong", name: "Wonderwall", metronomeOn: false, songId: "wonderwall", speedPercent: 100 };
const custom = { kind: "custom", name: "Chord memory", durationSeconds: 120, bpm: 60, metronomeOn: true, target: 10, unit: "chords", note: "Name a chord, then play it." };

const messagesOf = (body: unknown) => exerciseRequest.safeParse(body).error?.issues.map((issue) => issue.message);

describe("exercise kinds", () => {
  it("are chord changes, scales, play-along and custom, with their names", () => {
    expect(exerciseKinds).toEqual(["chordChanges", "scale", "playAlong", "custom"]);
    expect(exerciseKindNames).toEqual({ chordChanges: "Chord changes", scale: "Scales", playAlong: "Play-along", custom: "Custom" });
  });
});

describe("exerciseRequest", () => {
  it("takes an exercise of each kind, the name trimmed", () => {
    expect(exerciseRequest.parse({ ...chordChanges, name: "  G ↔ C " })).toEqual(chordChanges);
    expect(exerciseRequest.parse(scale)).toEqual(scale);
    expect(exerciseRequest.parse(playAlong)).toEqual(playAlong);
    expect(exerciseRequest.parse(custom)).toEqual(custom);
  });

  it("refuses an unknown kind", () => {
    expect(messagesOf({ ...chordChanges, kind: "song" })).toEqual(["Pick what kind of exercise it is."]);
    expect(messagesOf(undefined)).toEqual(["Pick what kind of exercise it is."]);
  });

  it("asks for a name", () => {
    expect(messagesOf({ ...custom, name: "   " })).toEqual(["Give the exercise a name."]);
    expect(messagesOf({ ...custom, name: undefined })).toEqual(["Give the exercise a name."]);
  });

  it("takes a name of 200 characters and refuses 201", () => {
    expect(exerciseRequest.safeParse({ ...custom, name: "x".repeat(200) }).success).toBe(true);
    expect(messagesOf({ ...custom, name: "x".repeat(201) })).toEqual(["Keep the name to 200 characters."]);
  });

  it("needs two different built-in chords", () => {
    expect(messagesOf({ ...chordChanges, chordB: "G" })).toEqual(["Pick two different chords."]);
    expect(messagesOf({ ...chordChanges, chordA: "B7" })).toEqual(["Pick a built-in chord."]);
  });

  it("takes a tempo from 30 to 250 BPM, whole", () => {
    expect(exerciseRequest.safeParse({ ...chordChanges, bpm: 30 }).success).toBe(true);
    expect(exerciseRequest.safeParse({ ...scale, bpm: 250 }).success).toBe(true);
    expect(messagesOf({ ...chordChanges, bpm: 29 })).toEqual(["Tempo is 30 to 250 BPM."]);
    expect(messagesOf({ ...custom, bpm: 251 })).toEqual(["Tempo is 30 to 250 BPM."]);
    expect(messagesOf({ ...custom, bpm: 60.5 })).toEqual(["Tempo is 30 to 250 BPM."]);
  });

  it("takes a duration from 0:15 to 60:00, in whole seconds", () => {
    expect(exerciseRequest.safeParse({ ...custom, durationSeconds: 15 }).success).toBe(true);
    expect(exerciseRequest.safeParse({ ...custom, durationSeconds: 3600 }).success).toBe(true);
    expect(messagesOf({ ...custom, durationSeconds: 14 })).toEqual(["Duration is 0:15 to 60:00."]);
    expect(messagesOf({ ...scale, durationSeconds: 3601 })).toEqual(["Duration is 0:15 to 60:00."]);
  });

  it("takes a speed from 50 to 100 % in steps of 5", () => {
    expect(exerciseRequest.safeParse({ ...playAlong, speedPercent: 50 }).success).toBe(true);
    expect(exerciseRequest.safeParse({ ...playAlong, speedPercent: 85 }).success).toBe(true);
    expect(messagesOf({ ...playAlong, speedPercent: 45 })).toEqual(["Speed is 50 to 100 % in steps of 5."]);
    expect(messagesOf({ ...playAlong, speedPercent: 105 })).toEqual(["Speed is 50 to 100 % in steps of 5."]);
    expect(messagesOf({ ...playAlong, speedPercent: 82 })).toEqual(["Speed is 50 to 100 % in steps of 5."]);
  });

  it("gives the editor the same limits, stepping a tempo by 1 BPM, a duration by 0:15 and a speed by 5 %", () => {
    expect(exerciseLimits).toEqual({ bpm: { min: 30, max: 250, step: 1 }, durationSeconds: { min: 15, max: 3600, step: 15 }, speedPercent: { min: 50, max: 100, step: 5 } });
  });

  it("takes only a bundled song, a known root and a known scale type", () => {
    expect(messagesOf({ ...playAlong, songId: "yesterday" })).toEqual(["Pick one of the songs."]);
    expect(messagesOf({ ...scale, root: "H" })).toEqual(["Pick a root note."]);
    expect(messagesOf({ ...scale, scaleType: "dorian" })).toEqual(["Pick a scale type."]);
  });

  it("refuses a target on scales and play-along", () => {
    expect(messagesOf({ ...scale, target: 10 })).toEqual(["Scales and play-along have no target."]);
    expect(messagesOf({ ...playAlong, target: 10 })).toEqual(["Scales and play-along have no target."]);
    expect(exerciseRequest.safeParse({ ...scale, target: null }).success).toBe(true);
  });

  it("takes a target of 1 or more, or none", () => {
    expect(exerciseRequest.safeParse({ ...chordChanges, target: 1 }).success).toBe(true);
    expect(exerciseRequest.safeParse({ ...chordChanges, target: null }).success).toBe(true);
    expect(messagesOf({ ...chordChanges, target: 0 })).toEqual(["The target is a whole number above 0."]);
    expect(messagesOf({ ...custom, target: 2.5 })).toEqual(["The target is a whole number above 0."]);
  });

  it("counts chord changes only in changes", () => {
    expect(exerciseRequest.safeParse({ ...chordChanges, unit: "changes" }).success).toBe(true);
    expect(messagesOf({ ...chordChanges, unit: "chords" })).toEqual(["Chord changes count in changes."]);
  });

  it("asks a custom target what it counts", () => {
    expect(messagesOf({ ...custom, unit: " " })).toEqual(["Say what the target counts, such as reps."]);
    expect(messagesOf({ ...custom, unit: null })).toEqual(["Say what the target counts, such as reps."]);
    expect(exerciseRequest.parse({ ...custom, unit: " reps " })).toMatchObject({ unit: "reps" });
    expect(exerciseRequest.safeParse({ ...custom, target: null, unit: null }).success).toBe(true);
  });

  it("takes a unit of 40 characters and refuses 41", () => {
    expect(exerciseRequest.safeParse({ ...custom, unit: "x".repeat(40) }).success).toBe(true);
    expect(messagesOf({ ...custom, unit: "x".repeat(41) })).toEqual(["Keep the unit to 40 characters."]);
  });

  it("keeps a custom note, which may be empty", () => {
    expect(exerciseRequest.safeParse({ ...custom, note: "" }).success).toBe(true);
    expect(messagesOf({ ...custom, note: "x".repeat(2001) })).toEqual(["Keep the note to 2000 characters."]);
  });
});

describe("exercise", () => {
  it("carries the id and every field of its kind", () => {
    const saved = [
      { id: 1, ...chordChanges, unit: "changes" },
      { id: 2, ...scale, target: null, unit: null },
      { id: 3, ...playAlong, target: null, unit: null },
      { id: 4, ...custom },
    ];
    expect(exerciseList.parse(saved)).toEqual(saved);
    expect(exercise.safeParse({ ...chordChanges, unit: "changes" }).success).toBe(false);
  });
});

describe("runTiming", () => {
  it("is the saved tempo and time, and a play-along's from its song at the speed", () => {
    expect(runTiming({ id: 2, ...scale, target: null, unit: null } as Exercise)).toEqual({ bpm: 60, durationSeconds: 120 });
    expect(runTiming({ id: 3, ...playAlong, target: null, unit: null } as Exercise)).toEqual({ bpm: 87, durationSeconds: 235 });
    expect(runTiming({ id: 3, ...playAlong, speedPercent: 50, target: null, unit: null } as Exercise)).toEqual({ bpm: 44, durationSeconds: 471 });
  });
});

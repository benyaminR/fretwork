import type { Exercise } from "@fretwork/shared";
import { clock, exerciseFacts, hasOwnName, newExerciseTitles, settingsLine, targetLine } from "./exercise-text";

const gc: Exercise = { id: 1, kind: "chordChanges", name: "G ↔ C", durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, unit: "changes", chordA: "G", chordB: "C" };
const scale: Exercise = { id: 2, kind: "scale", name: "A minor pentatonic", durationSeconds: 120, bpm: 72, metronomeOn: false, detectionOn: false, target: null, unit: null, root: "A", scaleType: "minorPentatonic" };
const song: Exercise = { id: 3, kind: "playAlong", name: "Stand By Me", metronomeOn: true, songId: "standByMe", speedPercent: 50, target: null, unit: null };
const custom: Exercise = { id: 4, kind: "custom", name: "Chord memory", durationSeconds: 3600, bpm: 250, metronomeOn: true, target: 10, unit: "chords", note: "" };

describe("clock", () => {
  it("writes minutes and two-digit seconds", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(9)).toBe("0:09");
    expect(clock(59)).toBe("0:59");
    expect(clock(60)).toBe("1:00");
    expect(clock(75)).toBe("1:15");
    expect(clock(3600)).toBe("60:00");
  });
});

describe("settingsLine", () => {
  it("is the time and tempo", () => {
    expect(settingsLine(gc)).toBe("1:00 · 60 BPM");
    expect(settingsLine(custom)).toBe("60:00 · 250 BPM");
  });

  it("is the length, speed and click of a play-along", () => {
    expect(settingsLine(song)).toBe("5:56 · 50% · 59 BPM");
  });
});

describe("targetLine", () => {
  it("is the target with its unit, or nothing", () => {
    expect(targetLine(gc)).toBe("≥ 30 changes");
    expect(targetLine(custom)).toBe("≥ 10 chords");
    expect(targetLine(scale)).toBeUndefined();
    expect(targetLine({ ...gc, target: null })).toBeUndefined();
  });
});

describe("exerciseFacts", () => {
  it("gives chord changes their time, tempo, click, mic and target", () => {
    expect(exerciseFacts(gc)).toEqual([
      ["Time", "1:00"],
      ["Tempo", "60 BPM"],
      ["Click", "On at start"],
      ["Mic", "Counts changes"],
      ["Target", "≥ 30 changes"],
    ]);
  });

  it("gives a scale its mic, and no target", () => {
    expect(exerciseFacts(scale)).toEqual([
      ["Time", "2:00"],
      ["Tempo", "72 BPM"],
      ["Click", "Off at start"],
      ["Mic", "Off"],
      ["Target", "None · done"],
    ]);
    expect(exerciseFacts({ ...scale, detectionOn: true })[3]).toEqual(["Mic", "Checks notes"]);
    expect(exerciseFacts({ ...gc, detectionOn: false })[3]).toEqual(["Mic", "Off"]);
  });

  it("gives a play-along the song's time and tempo at its speed, and no mic", () => {
    expect(exerciseFacts(song)).toEqual([
      ["Time", "5:56 (song)"],
      ["Tempo", "59 BPM · 50%"],
      ["Click", "On at start"],
      ["Target", "None · done"],
    ]);
  });

  it("gives a custom exercise no mic", () => {
    expect(exerciseFacts(custom).map(([label]) => label)).toEqual(["Time", "Tempo", "Click", "Target"]);
  });
});

describe("hasOwnName", () => {
  it("is true only when the name says more than the tile's face", () => {
    expect(hasOwnName(gc)).toBe(false);
    expect(hasOwnName({ ...gc, name: "Campfire switch" })).toBe(true);
    expect(hasOwnName(scale)).toBe(false);
    expect(hasOwnName({ ...scale, name: "A Minor Pentatonic" })).toBe(false);
    expect(hasOwnName({ ...scale, name: "Box one" })).toBe(true);
    expect(hasOwnName(song)).toBe(false);
    expect(hasOwnName(custom)).toBe(false);
  });
});

describe("newExerciseTitles", () => {
  it("names a new exercise of each kind", () => {
    expect(newExerciseTitles).toEqual({ chordChanges: "New chord changes", scale: "New scale", playAlong: "New play-along", custom: "New custom exercise" });
  });
});

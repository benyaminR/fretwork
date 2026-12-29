import { testSound } from "../../../test-sound";
import { chordChangeCounter, chordTemplate } from "./chord-change-counter";

/** C and G strummed in turn, one strum a second from 0.5 s: 19 strums and so 18 changes, at 48 kHz. */
const { samples: gcChanges, sampleRate, seconds } = testSound("g-c-changes.wav");

/** Feeds `samples` to the counter in buffers of `bufferLength`, as the recorder does, and returns what it heard last. */
function hearAll(counter: ReturnType<typeof chordChangeCounter>, samples: Float32Array, bufferLength = 4096) {
  let hearing = { heard: null as string | null, changes: 0 };
  for (let start = 0; start < samples.length; start += bufferLength) hearing = counter.hear(samples.subarray(start, start + bufferLength), sampleRate);
  return hearing;
}

/** A steady strum of `notes` (MIDI) at 48 kHz, each with three overtones, as a sustained guitar chord sounds. */
function steadyChord(notes: number[], length: number) {
  const out = new Float32Array(length);
  for (let index = 0; index < length; index++)
    for (const note of notes)
      for (let overtone = 1; overtone <= 4; overtone++) out[index]! += (0.05 / overtone) * Math.sin((2 * Math.PI * 440 * 2 ** ((note - 69) / 12) * overtone * index) / sampleRate);
  return out;
}

/** A hiss of random samples up to `level`, the same every run. */
function hiss(length: number, level: number) {
  let seed = 1;
  return Float32Array.from({ length }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * level);
}

describe("chordTemplate", () => {
  it("weighs each sounding string's note and its partials, the lowest string's by 1.3, and leaves the muted string out", () => {
    // C is x32010: C3 (the lowest), E3, G3, C4, E4. Each note gives 1 + 0.5 + 0.25 to its own pitch class, 0.35 to its
    // fifth and 0.2 to its third: C = 1.3·1.75 + 1.75, E = 2·1.75 + 1.3·0.2 + 0.2, G = 1.75 + 1.3·0.35 + 0.35,
    // B = 2·0.35 + 0.2, D = 0.35, G# = 2·0.2. The muted low E would have sounded D#.
    expect(chordTemplate("C").map((weight) => Math.round(weight * 1000) / 1000)).toEqual([4.025, 0, 0.35, 0, 3.96, 0, 0, 2.555, 0.4, 0, 0, 0.9]);
  });

  it("holds the template of a chord with every string sounding", () => {
    // G is 320003: G2 (the lowest), B2, D3, G3, B3, G4. G = 1.3·1.75 + 2·1.75, B = 2·1.75 + 1.3·0.2 + 2·0.2,
    // D = 1.75 + 1.3·0.35 + 2·0.35, F# = 2·0.35 + 0.2, A = 0.35, D# = 2·0.2.
    expect(chordTemplate("G").map((weight) => Math.round(weight * 1000) / 1000)).toEqual([0, 0, 2.905, 0.4, 0, 0, 0.9, 5.775, 0, 0.35, 0, 4.16]);
  });
});

describe("chordChangeCounter", () => {
  it("counts the 18 changes of the C↔G recording", () => {
    const { changes } = hearAll(chordChangeCounter(["G", "C"]), gcChanges);
    expect(changes).toBeGreaterThanOrEqual(17);
    expect(changes).toBeLessThanOrEqual(19);
  });

  it("counts the same whatever the size of the recorder's buffers", () => {
    for (const bufferLength of [1000, 8192]) expect(hearAll(chordChangeCounter(["C", "G"]), seconds(0, 4.45), bufferLength)).toEqual({ heard: "G", changes: 3 });
  });

  it("hears the chord being played: C first, then G", () => {
    const counter = chordChangeCounter(["G", "C"]);
    expect(hearAll(counter, seconds(0, 1.45))).toEqual({ heard: "C", changes: 0 });
    expect(hearAll(counter, seconds(1.45, 2.45))).toEqual({ heard: "G", changes: 1 });
    expect(hearAll(counter, seconds(2.45, 3.45))).toEqual({ heard: "C", changes: 2 });
  });

  it("hears nothing and counts nothing in silence", () => {
    expect(hearAll(chordChangeCounter(["G", "C"]), new Float32Array(sampleRate * 5))).toEqual({ heard: null, changes: 0 });
  });

  it("hears nothing once the guitar goes quiet, and keeps the count", () => {
    const counter = chordChangeCounter(["G", "C"]);
    hearAll(counter, seconds(0, 2.45));
    expect(hearAll(counter, new Float32Array(sampleRate * 2))).toEqual({ heard: null, changes: 1 });
  });

  it("never counts the strums of one chord held", () => {
    const strumOfC = seconds(0.45, 1.45);
    const heldC = new Float32Array(strumOfC.length * 4);
    for (let strum = 0; strum < 4; strum++) heldC.set(strumOfC, strum * strumOfC.length);
    expect(hearAll(chordChangeCounter(["G", "C"]), heldC)).toEqual({ heard: "C", changes: 0 });
  });

  it("hears a chord once it has won three analyses in a row, the first when 16384 samples are in", () => {
    // Analyses at 16384, 18432 and 20480 samples: a hop of 2048 each.
    const steadyG = steadyChord([43, 47, 50, 55, 59, 67], 20480);
    expect(chordChangeCounter(["C", "G"]).hear(steadyG.subarray(0, 20479), sampleRate)).toEqual({ heard: null, changes: 0 });
    expect(chordChangeCounter(["C", "G"]).hear(steadyG, sampleRate)).toEqual({ heard: "G", changes: 0 });
  });

  it("hears neither in a chord that is neither of the two", () => {
    expect(hearAll(chordChangeCounter(["C", "G"]), steadyChord([42, 49, 54, 58, 61, 66], sampleRate))).toEqual({ heard: null, changes: 0 });
  });

  it("hears nothing in a hiss too faint to be the guitar, and keeps the count", () => {
    const counter = chordChangeCounter(["G", "C"]);
    hearAll(counter, seconds(0, 2.45));
    expect(hearAll(counter, hiss(sampleRate * 2, 0.009))).toEqual({ heard: null, changes: 1 });
  });

  it("counts the 18 changes through a hiss", () => {
    const noise = hiss(gcChanges.length, 0.1);
    const { changes } = hearAll(chordChangeCounter(["G", "C"]), gcChanges.map((sample, index) => sample + noise[index]!));
    expect(changes).toBeGreaterThanOrEqual(17);
    expect(changes).toBeLessThanOrEqual(19);
  });

  it("counts nothing before it is sure of the first chord", () => {
    expect(hearAll(chordChangeCounter(["G", "C"]), seconds(0, 0.4))).toEqual({ heard: null, changes: 0 });
  });
});

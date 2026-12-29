import { testSound } from "../../../test-sound";
import { chordChangeCounter } from "./chord-change-counter";

/** C and G strummed in turn, one strum a second from 0.5 s: 19 strums and so 18 changes, at 48 kHz. */
const { samples: gcChanges, sampleRate, seconds } = testSound("g-c-changes.wav");

/** Feeds `samples` to the counter in buffers of `bufferLength`, as the recorder does, and returns what it heard last. */
function hearAll(counter: ReturnType<typeof chordChangeCounter>, samples: Float32Array, bufferLength = 4096) {
  let hearing = { heard: null as string | null, changes: 0 };
  for (let start = 0; start < samples.length; start += bufferLength) hearing = counter.hear(samples.subarray(start, start + bufferLength), sampleRate);
  return hearing;
}

describe("chordChangeCounter", () => {
  it("counts the 18 changes of the C↔G recording", () => {
    const { changes } = hearAll(chordChangeCounter(["G", "C"]), gcChanges);
    expect(changes).toBeGreaterThanOrEqual(17);
    expect(changes).toBeLessThanOrEqual(19);
  });

  it("counts the same whatever the size of the recorder's buffers", () => {
    for (const bufferLength of [1000, 2048, 8192]) {
      const { changes } = hearAll(chordChangeCounter(["C", "G"]), gcChanges, bufferLength);
      expect(changes).toBeGreaterThanOrEqual(17);
      expect(changes).toBeLessThanOrEqual(19);
    }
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
    const heldC = new Float32Array(strumOfC.length * 8);
    for (let strum = 0; strum < 8; strum++) heldC.set(strumOfC, strum * strumOfC.length);
    expect(hearAll(chordChangeCounter(["G", "C"]), heldC)).toEqual({ heard: "C", changes: 0 });
  });

  it("counts nothing before it is sure of the first chord", () => {
    expect(hearAll(chordChangeCounter(["G", "C"]), seconds(0, 0.4))).toEqual({ heard: null, changes: 0 });
  });
});

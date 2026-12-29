/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { silence, tone } from "../../../fake-audio-engine";
import { isInScale, listenForNotes, noteOf } from "./notes-heard";

const sampleRate = 48000;

describe("noteOf", () => {
  it("names the note of a clear tone: A4 at 440 Hz, C5 at 523.25 Hz, A#4 at 466.16 Hz", () => {
    expect(noteOf(tone(440), sampleRate)).toBe("A");
    expect(noteOf(tone(523.25), sampleRate)).toBe("C");
    expect(noteOf(tone(466.16), sampleRate)).toBe("A#");
  });

  it("names the note in any octave: A2, A3 and A5", () => {
    expect(noteOf(tone(110), sampleRate)).toBe("A");
    expect(noteOf(tone(220), sampleRate)).toBe("A");
    expect(noteOf(tone(880), sampleRate)).toBe("A");
  });

  it("names the low E string (82.41 Hz) and the high e's 12th fret (659.26 Hz)", () => {
    expect(noteOf(tone(82.41), sampleRate)).toBe("E");
    expect(noteOf(tone(659.26), sampleRate)).toBe("E");
  });

  it("hears no note below the guitar's range (60 Hz) or far above it (1500 Hz)", () => {
    expect(noteOf(tone(60), sampleRate)).toBeNull();
    expect(noteOf(tone(1500), sampleRate)).toBeNull();
    expect(noteOf(tone(1318.51), sampleRate)).toBe("E");
  });

  it("takes the nearest note: 20 cents sharp of A is A, 60 cents sharp is A#", () => {
    expect(noteOf(tone(440 * 2 ** (20 / 1200)), sampleRate)).toBe("A");
    expect(noteOf(tone(440 * 2 ** (60 / 1200)), sampleRate)).toBe("A#");
  });

  it("hears no note in silence", () => {
    expect(noteOf(silence(), sampleRate)).toBeNull();
  });

  it("hears no note when the tone is too quiet", () => {
    expect(noteOf(tone(440, 0.005), sampleRate)).toBeNull();
    expect(noteOf(tone(440, 0.03), sampleRate)).toBe("A");
  });

  it("hears no note in noise, which has no clear pitch", () => {
    let seed = 1;
    const noise = silence().map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6);
    expect(noteOf(noise, sampleRate)).toBeNull();
  });
});

describe("isInScale", () => {
  it("knows the notes of A minor pentatonic: A C D E G, not A#", () => {
    for (const note of ["A", "C", "D", "E", "G"] as const) expect(isInScale(note, "A", "minorPentatonic")).toBe(true);
    for (const note of ["A#", "B", "C#", "D#", "F", "F#", "G#"] as const) expect(isInScale(note, "A", "minorPentatonic")).toBe(false);
  });

  it("knows the notes of C major: the white keys", () => {
    for (const note of ["C", "D", "E", "F", "G", "A", "B"] as const) expect(isInScale(note, "C", "major")).toBe(true);
    for (const note of ["C#", "D#", "F#", "G#", "A#"] as const) expect(isInScale(note, "C", "major")).toBe(false);
  });

  it("knows the notes of E natural minor: E F# G A B C D", () => {
    for (const note of ["E", "F#", "G", "A", "B", "C", "D"] as const) expect(isInScale(note, "E", "naturalMinor")).toBe(true);
    expect(isInScale("F", "E", "naturalMinor")).toBe(false);
    expect(isInScale("D#", "E", "naturalMinor")).toBe(false);
  });

  it("knows the notes of G major pentatonic: G A B D E", () => {
    for (const note of ["G", "A", "B", "D", "E"] as const) expect(isInScale(note, "G", "majorPentatonic")).toBe(true);
    expect(isInScale("C", "G", "majorPentatonic")).toBe(false);
    expect(isInScale("F#", "G", "majorPentatonic")).toBe(false);
  });

  it("knows the notes of A blues: A C D D# E G, its blue note D# (Eb) in", () => {
    for (const note of ["A", "C", "D", "D#", "E", "G"] as const) expect(isInScale(note, "A", "blues")).toBe(true);
    expect(isInScale("F", "A", "blues")).toBe(false);
    expect(isInScale("C#", "A", "blues")).toBe(false);
  });

  it("takes a flat as its sharp: Bb (A#) is in F major, Eb (D#) in C natural minor", () => {
    expect(isInScale("A#", "F", "major")).toBe(true);
    expect(isInScale("B", "F", "major")).toBe(false);
    expect(isInScale("D#", "C", "naturalMinor")).toBe(true);
    expect(isInScale("E", "C", "naturalMinor")).toBe(false);
  });

  it("wraps round the octave: F major's E, below its root, is in it", () => {
    expect(isInScale("E", "F", "major")).toBe(true);
    expect(isInScale("C#", "B", "major")).toBe(true);
  });
});

describe("listenForNotes", () => {
  const listen = () => {
    const heard: string[] = [];
    const hear = listenForNotes((note) => heard.push(note));
    return { heard, hear: (samples: Float32Array) => hear(samples, sampleRate) };
  };

  it("hears a note once it holds for two buffers", () => {
    const { heard, hear } = listen();
    hear(tone(440));
    expect(heard).toEqual([]);
    hear(tone(440));
    expect(heard).toEqual(["A"]);
  });

  it("hears a held note once, however long it rings", () => {
    const { heard, hear } = listen();
    for (let buffer = 0; buffer < 10; buffer++) hear(tone(440));
    expect(heard).toEqual(["A"]);
  });

  it("hears each note of a scale played one after another", () => {
    const { heard, hear } = listen();
    for (const hz of [440, 523.25, 587.33, 659.26, 783.99, 466.16]) {
      hear(tone(hz));
      hear(tone(hz));
      hear(tone(hz));
    }
    expect(heard).toEqual(["A", "C", "D", "E", "G", "A#"]);
  });

  it("hears the same note again after a gap", () => {
    const { heard, hear } = listen();
    hear(tone(440));
    hear(tone(440));
    hear(silence());
    hear(tone(440));
    hear(tone(440));
    expect(heard).toEqual(["A", "A"]);
  });

  it("ignores one stray buffer between two of the same note", () => {
    const { heard, hear } = listen();
    hear(tone(440));
    hear(tone(523.25));
    hear(tone(440));
    expect(heard).toEqual([]);
  });
});

describe("listenForNotes on the tester's sound file", () => {
  it("hears A C D E G, then A#, in test-sounds/a-minor-pentatonic.wav", () => {
    // A 16-bit mono wav at 48 kHz, its samples after the 44-byte header, read in the mic's 4096-sample buffers.
    const file = readFileSync(join(__dirname, "../../../test-sounds/a-minor-pentatonic.wav"));
    expect(file.readUInt32LE(24)).toBe(48000);
    const samples = Float32Array.from({ length: (file.length - 44) / 2 }, (_, index) => file.readInt16LE(44 + index * 2) / 32768);
    const heard: string[] = [];
    const hear = listenForNotes((note) => heard.push(note));
    for (let at = 0; at + 4096 <= samples.length; at += 4096) hear(samples.subarray(at, at + 4096), 48000);
    expect(heard).toEqual(["A", "C", "D", "E", "G", "A#"]);
  });
});

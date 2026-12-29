/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { silence, tone } from "../../../fake-audio-engine";
import { listenForReadings, readingOf } from "./tuning";

const sampleRate = 48000;

describe("readingOf", () => {
  it("finds each open string of standard tuning in tune: E2 A2 D3 G3 B3 E4", () => {
    expect(readingOf(82.41)).toEqual({ string: 0, note: "E", octave: 2, cents: 0, hz: 82.41, isInTune: true });
    expect(readingOf(110)).toEqual({ string: 1, note: "A", octave: 2, cents: 0, hz: 110, isInTune: true });
    expect(readingOf(146.83)).toEqual({ string: 2, note: "D", octave: 3, cents: 0, hz: 146.83, isInTune: true });
    expect(readingOf(196)).toEqual({ string: 3, note: "G", octave: 3, cents: 0, hz: 196, isInTune: true });
    expect(readingOf(246.94)).toEqual({ string: 4, note: "B", octave: 3, cents: 0, hz: 246.94, isInTune: true });
    expect(readingOf(329.63)).toEqual({ string: 5, note: "E", octave: 4, cents: 0, hz: 329.63, isInTune: true });
  });

  it("tells the A string 12 cents flat at 109.24 Hz", () => {
    expect(readingOf(109.24)).toMatchObject({ string: 1, note: "A", octave: 2, cents: -12, isInTune: false });
  });

  it("counts ±5 cents as in tune, and ±6 as not", () => {
    expect(readingOf(110.318)).toMatchObject({ cents: 5, isInTune: true });
    expect(readingOf(109.683)).toMatchObject({ cents: -5, isInTune: true });
    expect(readingOf(110.382)).toMatchObject({ cents: 6, isInTune: false });
    expect(readingOf(109.62)).toMatchObject({ cents: -6, isInTune: false });
  });

  it("still finds the string at ±50 cents", () => {
    expect(readingOf(113.22)).toMatchObject({ string: 1, note: "A", cents: 50 });
    expect(readingOf(106.87)).toMatchObject({ string: 1, note: "A", cents: -50 });
  });

  it("finds the low E at 80 Hz, 51 cents flat", () => {
    expect(readingOf(80)).toMatchObject({ string: 0, note: "E", octave: 2, cents: -51, isInTune: false });
  });

  it("takes the nearer string between two: 215 Hz is G3 sharp, 230 Hz is B3 flat", () => {
    expect(readingOf(215)).toMatchObject({ string: 3, note: "G", octave: 3, cents: 160 });
    expect(readingOf(230)).toMatchObject({ string: 4, note: "B", octave: 3, cents: -123 });
  });

  it("tells the high e of the test sounds: 20 cents flat at 325.88 Hz", () => {
    expect(readingOf(325.88)).toMatchObject({ string: 5, note: "E", octave: 4, cents: -20, isInTune: false });
  });
});

describe("listenForReadings", () => {
  it("reads each clear buffer the mic hears", () => {
    const onReading = jest.fn();
    const hear = listenForReadings(onReading);
    hear(tone(109.24), sampleRate);
    expect(onReading).toHaveBeenLastCalledWith(expect.objectContaining({ string: 1, cents: -12 }));
    hear(tone(329.63), sampleRate);
    expect(onReading).toHaveBeenLastCalledWith(expect.objectContaining({ string: 5, cents: 0, isInTune: true }));
    expect(onReading).toHaveBeenCalledTimes(2);
  });

  it("keeps the last reading through two unclear buffers, and has none after the third", () => {
    const onReading = jest.fn();
    const hear = listenForReadings(onReading);
    hear(tone(110), sampleRate);
    hear(silence(), sampleRate);
    hear(silence(), sampleRate);
    expect(onReading).toHaveBeenCalledTimes(1);
    hear(silence(), sampleRate);
    expect(onReading).toHaveBeenCalledTimes(2);
    expect(onReading).toHaveBeenLastCalledWith(null);
    hear(silence(), sampleRate);
    expect(onReading).toHaveBeenCalledTimes(2);
  });

  it("counts the unclear buffers again after a clear one", () => {
    const onReading = jest.fn();
    const hear = listenForReadings(onReading);
    hear(tone(110), sampleRate);
    hear(silence(), sampleRate);
    hear(silence(), sampleRate);
    hear(tone(110), sampleRate);
    hear(silence(), sampleRate);
    hear(silence(), sampleRate);
    expect(onReading).not.toHaveBeenCalledWith(null);
  });

  it("ignores a buffer too quiet to read", () => {
    const onReading = jest.fn();
    const hear = listenForReadings(onReading);
    hear(tone(110, 0.005), sampleRate);
    expect(onReading).not.toHaveBeenCalled();
  });

  it("ignores a buffer without a clear pitch", () => {
    const onReading = jest.fn();
    const hear = listenForReadings(onReading);
    const noise = new Float32Array(4096);
    let seed = 1;
    for (let i = 0; i < noise.length; i++) noise[i] = (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1) * 0.3;
    hear(noise, sampleRate);
    expect(onReading).not.toHaveBeenCalled();
  });
});

describe("the test sounds", () => {
  /** The readings of a 16-bit mono wav at 48 kHz in test-sounds, read in the mic's 4096-sample buffers. */
  function readingsOf(name: string) {
    const file = readFileSync(join(__dirname, "../../../test-sounds", name));
    expect(file.readUInt32LE(24)).toBe(48000);
    const samples = Float32Array.from({ length: (file.length - 44) / 2 }, (_, index) => file.readInt16LE(44 + index * 2) / 32768);
    const readings: (ReturnType<typeof readingOf> | null)[] = [];
    const hear = listenForReadings((reading) => readings.push(reading));
    for (let at = 0; at + 4096 <= samples.length; at += 4096) hear(samples.slice(at, at + 4096), 48000);
    return readings;
  }

  it("hears the high e in tune in e4-in-tune.wav", () => {
    const readings = readingsOf("e4-in-tune.wav");
    expect(readings.length).toBeGreaterThan(50);
    expect(readings.every((reading) => reading?.string === 5 && reading.cents === 0 && reading.isInTune)).toBe(true);
  });

  it("hears the high e 20 cents flat in e4-20-cents-flat.wav", () => {
    const readings = readingsOf("e4-20-cents-flat.wav");
    expect(readings.length).toBeGreaterThan(50);
    expect(readings.every((reading) => reading?.string === 5 && reading.cents === -20 && !reading.isInTune)).toBe(true);
  });
});

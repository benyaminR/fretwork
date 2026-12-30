// The committed test sounds, read for the tests: 16-bit mono WAV files in test-sounds/.
/// <reference types="node" />
import { readFileSync } from "fs";
import { join } from "path";

/** The samples of `file` and its sample rate, and `seconds(from, to)` to cut a stretch of it. */
export function testSound(file: string) {
  const bytes = readFileSync(join(__dirname, "test-sounds", file));
  const sampleRate = bytes.readUInt32LE(24);
  const dataStart = 44;
  const samples = new Float32Array((bytes.length - dataStart) / 2);
  for (let index = 0; index < samples.length; index++) samples[index] = bytes.readInt16LE(dataStart + index * 2) / 32768;
  const seconds = (from: number, to: number) => samples.subarray(Math.round(from * sampleRate), Math.round(to * sampleRate));
  return { samples, sampleRate, seconds };
}

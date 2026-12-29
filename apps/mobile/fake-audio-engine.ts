// A fake audio engine for the screen tests, in place of the device's: its clock is Jest's fake clock (in seconds from
// when it was put in place), it keeps every click and backing track it was asked to play, and its mic hears the buffers a test
// gives it.
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { replaceAudioEngine, type AudioEngine } from "./src/features/run/audio-engine";

export interface FakeBackingTrack {
  asset: number;
  at: number;
  speed: number;
  from: number;
  isStopped: boolean;
}

export interface FakeClick {
  time: number;
  isAccent: boolean;
  isCancelled: boolean;
}

/**
 * Puts a fake engine in place of the device's, its mic allowed or not. With `isMicAnswered: false` the mic's question
 * stays open, as behind the system's alert, until the test calls `answerMic`. Call `jest.useFakeTimers()` first.
 */
export function installFakeAudioEngine({ isMicAllowed = true, isMicAnswered = true } = {}) {
  const startedAt = Date.now();
  const now = () => (Date.now() - startedAt) / 1000;
  const clicks: FakeClick[] = [];
  const backingTracks: FakeBackingTrack[] = [];
  let isBackingTrackBroken = false;
  const listeners = new Set<(samples: Float32Array, sampleRate: number) => void>();
  let micAskedCount = 0;
  let answer: (isAllowed: boolean) => void = () => undefined;
  const engine: AudioEngine = {
    now,
    scheduleClick(time, isAccent) {
      const click = { time, isAccent, isCancelled: false };
      clicks.push(click);
      return { cancel: () => void (click.isCancelled = true) };
    },
    async startBackingTrack(asset, options) {
      if (isBackingTrackBroken) throw new Error("cannot decode the backing track");
      const playing = { asset, ...options, isStopped: false };
      backingTracks.push(playing);
      return { stop: () => void (playing.isStopped = true) };
    },
    listen(onBuffer) {
      // Each listening is its own, even with the same function: stopping one leaves the others.
      const listener = (samples: Float32Array, sampleRate: number) => onBuffer(samples, sampleRate);
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    askMic: async () => {
      micAskedCount++;
      if (isMicAnswered) return isMicAllowed;
      return new Promise<boolean>((resolve) => (answer = resolve));
    },
  };
  replaceAudioEngine(engine);
  return {
    now,
    /** The clicks that sounded by now: neither cancelled nor still to come. */
    heardClicks: () => clicks.filter((click) => !click.isCancelled && click.time <= now()),
    /** Every backing track started, in order, stopped or not. */
    backingTracks,
    /** Every backing track from now on fails to start, as one that cannot be decoded would. */
    breakBackingTracks: () => void (isBackingTrackBroken = true),
    /** Answers the mic's open question: allowed or refused. */
    answerMic: (isAllowed: boolean) => answer(isAllowed),
    /** How many times the mic was asked for. */
    micAskedCount: () => micAskedCount,
    /** Whether anything listens to the mic now. */
    isListening: () => listeners.size > 0,
    /** The mic hears these buffers, one after another, at 48 kHz. */
    hear: (...buffers: Float32Array[]) => buffers.forEach((samples) => listeners.forEach((listener) => listener(samples, 48000))),
    /** Hands `samples` to whatever listens to the mic now, in the recorder's buffers of 4096. */
    hearSound(samples: Float32Array, sampleRate: number) {
      for (let start = 0; start < samples.length; start += 4096) listeners.forEach((listener) => listener(samples.subarray(start, start + 4096), sampleRate));
    },
  };
}

/** One buffer of the mic (4096 samples at 48 kHz) hearing a plucked string at `hz`: its tone and two overtones. */
export function tone(hz: number, loudness = 0.3, sampleRate = 48000) {
  const samples = new Float32Array(4096);
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    samples[i] = (loudness * (Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.sin(4 * Math.PI * hz * t) + 0.25 * Math.sin(6 * Math.PI * hz * t))) / 1.75;
  }
  return samples;
}

/** One buffer of the mic hearing nothing. */
export const silence = () => new Float32Array(4096);

/** The mic's buffers (4096 samples) hearing a 16-bit mono wav at 48 kHz in test-sounds, its samples after the 44-byte header. */
export function soundFileBuffers(name: string) {
  const file = readFileSync(join(__dirname, "test-sounds", name));
  if (file.readUInt32LE(24) !== 48000) throw new Error(`${name} is not at 48 kHz`);
  const samples = Float32Array.from({ length: (file.length - 44) / 2 }, (_, index) => file.readInt16LE(44 + index * 2) / 32768);
  const buffers: Float32Array[] = [];
  for (let at = 0; at + 4096 <= samples.length; at += 4096) buffers.push(samples.slice(at, at + 4096));
  return buffers;
}

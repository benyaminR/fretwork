// The one small face of the app's audio: what runs, detection and the tuner ask of it. On the device it is
// react-native-audio-api (device-audio-engine.ts); screen tests put a fake with its own clock in its place.
import { deviceAudioEngine } from "./device-audio-engine";

/** A sound scheduled on the clock, which can still be taken back. */
export interface ScheduledSound {
  cancel(): void;
}

export interface PlayingBackingTrack {
  stop(): void;
}

export interface AudioEngine {
  /** Seconds on the audio clock that every sound is scheduled on. */
  now(): number;
  /** A metronome click at `time` on the clock; beat 1 is accented. */
  scheduleClick(time: number, isAccent: boolean): ScheduledSound;
  /**
   * Plays a bundled backing track (the number `require` gives its asset) from `from` seconds into it, sounding at `at` on the
   * clock, at `speed` (1 is the song's own tempo) with its pitch kept.
   */
  startBackingTrack(asset: number, options: { at: number; speed: number; from: number }): Promise<PlayingBackingTrack>;
  /** Hands each buffer the mic hears (float PCM, first channel) to `onBuffer`; returns how to stop listening. */
  listen(onBuffer: (samples: Float32Array, sampleRate: number) => void): () => void;
  /** Asks for the mic the first time; whether it may be used. */
  askMic(): Promise<boolean>;
}

let engine: AudioEngine | undefined;

/** The app's one engine, made the first time it is needed. */
export const audioEngine = () => (engine ??= deviceAudioEngine());

/** Puts another engine in place of the device's: a fake one in screen tests. */
export function replaceAudioEngine(replacement: AudioEngine) {
  engine = replacement;
}

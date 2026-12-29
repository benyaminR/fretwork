// A fake audio engine for the screen tests, in place of the device's: its clock is Jest's fake clock (in seconds from
// when it was put in place), it keeps every click it was asked to play, and the test hands it what the mic hears.
import { replaceAudioEngine, type AudioEngine } from "./src/features/run/audio-engine";

export interface FakeClick {
  time: number;
  isAccent: boolean;
  isCancelled: boolean;
}

type Listener = (samples: Float32Array, sampleRate: number) => void;

/** Puts a fake engine in place of the device's. Call `jest.useFakeTimers()` first. */
export function fakeAudioEngine({ isMicAllowed = true } = {}) {
  const startedAt = Date.now();
  const now = () => (Date.now() - startedAt) / 1000;
  const clicks: FakeClick[] = [];
  const listeners = new Set<Listener>();
  let micAsked = 0;
  const engine: AudioEngine = {
    now,
    scheduleClick(time, isAccent) {
      const click = { time, isAccent, isCancelled: false };
      clicks.push(click);
      return { cancel: () => void (click.isCancelled = true) };
    },
    startTrack: async () => ({ stop: () => undefined }),
    listen(onBuffer) {
      const listener: Listener = (samples, sampleRate) => onBuffer(samples, sampleRate);
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async askMic() {
      micAsked++;
      return isMicAllowed;
    },
  };
  replaceAudioEngine(engine);
  return {
    now,
    /** The clicks that sounded by now: neither cancelled nor still to come. */
    heardClicks: () => clicks.filter((click) => !click.isCancelled && click.time <= now()),
    /** Whether anything listens to the mic now. */
    isListening: () => listeners.size > 0,
    /** How many times the mic was asked for. */
    micAsked: () => micAsked,
    /** Hands `samples` to whatever listens to the mic now, in the recorder's buffers of 4096. */
    hear(samples: Float32Array, sampleRate: number) {
      for (let start = 0; start < samples.length; start += 4096) listeners.forEach((listener) => listener(samples.subarray(start, start + 4096), sampleRate));
    },
  };
}

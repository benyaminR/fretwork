// A fake audio engine for the screen tests, in place of the device's: its clock is Jest's fake clock (in seconds from
// when it was put in place), and it keeps every click and track it was asked to play.
import { replaceAudioEngine, type AudioEngine } from "./src/features/run/audio-engine";

export interface FakeTrack {
  track: number;
  at: number;
  rate: number;
  from: number;
  isStopped: boolean;
}

export interface FakeClick {
  time: number;
  isAccent: boolean;
  isCancelled: boolean;
}

/** Puts a fake engine in place of the device's. Call `jest.useFakeTimers()` first. */
export function fakeAudioEngine() {
  const startedAt = Date.now();
  const now = () => (Date.now() - startedAt) / 1000;
  const clicks: FakeClick[] = [];
  const tracks: FakeTrack[] = [];
  let isTrackBroken = false;
  const engine: AudioEngine = {
    now,
    scheduleClick(time, isAccent) {
      const click = { time, isAccent, isCancelled: false };
      clicks.push(click);
      return { cancel: () => void (click.isCancelled = true) };
    },
    async startTrack(track, options) {
      if (isTrackBroken) throw new Error("cannot decode the track");
      const playing = { track, ...options, isStopped: false };
      tracks.push(playing);
      return { stop: () => void (playing.isStopped = true) };
    },
    listen: () => () => undefined,
    askMic: async () => true,
  };
  replaceAudioEngine(engine);
  return {
    now,
    /** The clicks that sounded by now: neither cancelled nor still to come. */
    heardClicks: () => clicks.filter((click) => !click.isCancelled && click.time <= now()),
    /** Every track started, in order, stopped or not. */
    tracks,
    /** Every track from now on fails to start, as one that cannot be decoded would. */
    breakTracks: () => void (isTrackBroken = true),
  };
}

// The metronome's clicks, scheduled ahead on the audio clock: 4/4, beat 1 accented. Each beat's time is worked out
// from the start of its stretch, never added up from the one before, so that it doesn't drift.
import { countInBeats, type Stretch } from "./run-clock";

/** The click's tones in Hz: above the 2 kHz the chord matching listens to, beat 1 higher. */
export const clickTones = { accent: 3000, beat: 2200 };

/** How far ahead of the clock clicks are scheduled, in seconds. */
export const lookaheadSeconds = 0.1;

export interface Click {
  time: number;
  isAccent: boolean;
}

interface Settings {
  bpm: number;
  durationSeconds: number;
  isClickOn: boolean;
}

const beatTime = (stretch: Stretch, bpm: number, beat: number) => stretch.startsAt + (beat * 60) / bpm;

/**
 * The clicks of a stretch from beat `fromBeat` (0 is the count-in's first) that are due before `until`, and the beat
 * to go on from. The count-in's clicks always sound; after it, only with the click on and before the time is up.
 */
export function clicksBefore(stretch: Stretch, { bpm, durationSeconds, isClickOn }: Settings, fromBeat: number, until: number): { clicks: Click[]; nextBeat: number } {
  const clicks: Click[] = [];
  let beat = fromBeat;
  for (; beatTime(stretch, bpm, beat) < until; beat++) {
    const playedAtBeat = stretch.playedBefore + ((beat - countInBeats) * 60) / bpm;
    if (beat < countInBeats || (isClickOn && playedAtBeat < durationSeconds)) clicks.push({ time: beatTime(stretch, bpm, beat), isAccent: beat % 4 === 0 });
  }
  return { clicks, nextBeat: beat };
}

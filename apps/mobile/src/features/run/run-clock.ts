// Where a run is at a time on the audio clock: in its count-in or playing, the beat of the bar and the seconds of
// the exercise played. A run plays in stretches, each starting with a one-bar count-in: one from the start, and a
// new one after each resume and restart.

/** The clicks of the count-in: one bar of 4/4. */
export const countInBeats = 4;

/** One stretch of a run: when its count-in starts on the clock, and the seconds of the exercise played before it. */
export interface Stretch {
  startsAt: number;
  playedBefore: number;
}

export interface RunPosition {
  isCountIn: boolean;
  /** The click of the count-in, 1 to 4; 4 once it is over. */
  countIn: number;
  /** The beat of the bar, 0 to 3; 0 is beat 1. */
  beat: number;
  /** Seconds of the exercise played, which the count-in doesn't count. */
  elapsed: number;
}

export function positionAt({ startsAt, playedBefore }: Stretch, bpm: number, now: number): RunPosition {
  const sinceStart = Math.max(0, now - startsAt);
  const beats = Math.floor((sinceStart * bpm) / 60);
  const countInSeconds = (countInBeats * 60) / bpm;
  const isCountIn = sinceStart < countInSeconds;
  return {
    isCountIn,
    countIn: Math.min(countInBeats, beats + 1),
    beat: beats % 4,
    elapsed: isCountIn ? playedBefore : playedBefore + sinceStart - countInSeconds,
  };
}

/** The countdown: whole seconds left, rounded up, never below 0. */
export const secondsLeft = (durationSeconds: number, elapsed: number) => Math.max(0, Math.ceil(durationSeconds - elapsed));

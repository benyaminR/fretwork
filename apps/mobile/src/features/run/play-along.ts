// Where a play-along is in its song. The track plays at the speed, so a second of the run is speed % of a second of
// the song; its bars start at its first beat (after one empty bar), one every 4 beats.
import type { Bar, ChordName, Song } from "@fretwork/shared";

type SongTiming = Pick<Song, "bpm" | "firstBeatSeconds" | "bars">;

/** How many bars the strip shows, from the one it is on. */
const stripBars = 8;

export interface PlayAlongPosition {
  /** The bar it is on, 0 for the first; the first also during the track's empty bar, the last after the song. */
  bar: number;
  barCount: number;
  chord: ChordName;
  /** The chord after this one: the bar's second, or the next bar's first; null in the last bar. */
  nextChord: ChordName | null;
  /** The bar it is on and the ones after it, 8 at most. */
  upcoming: Bar[];
}

const barSeconds = (song: Pick<Song, "bpm">) => (4 * 60) / song.bpm;

/** A millionth of a bar: a time that is a bar's start once rounding has taken it just under still counts as in it. */
const rounding = 1e-6;

/** The bar `songSeconds` into the song falls in. */
const barAt = (song: SongTiming, songSeconds: number) =>
  Math.min(song.bars.length - 1, Math.max(0, Math.floor((songSeconds - song.firstBeatSeconds) / barSeconds(song) + rounding)));

export function playAlongAt(song: SongTiming, songSeconds: number): PlayAlongPosition {
  const bar = barAt(song, songSeconds);
  const chords = song.bars[bar]!;
  const isSecondHalf = songSeconds - song.firstBeatSeconds - bar * barSeconds(song) >= barSeconds(song) / 2;
  const isOnSecondChord = chords.length === 2 && isSecondHalf;
  const nextChord = chords.length === 2 && !isOnSecondChord ? chords[1] : (song.bars[bar + 1]?.[0] ?? null);
  return { bar, barCount: song.bars.length, chord: isOnSecondChord ? chords[1]! : chords[0], nextChord, upcoming: song.bars.slice(bar, bar + stripBars) };
}

/** The click of a play-along: the song's BPM at the speed, unrounded, so that it stays on the track's beats. */
export const playAlongClickBpm = (song: Pick<Song, "bpm">, speedPercent: number) => (song.bpm * speedPercent) / 100;

/** Seconds into the song after `elapsed` seconds of the run. */
export const songSecondsAt = (speedPercent: number, elapsed: number) => (elapsed * speedPercent) / 100;

/** Where the run goes on after a pause: beat 1 of the bar it was in (the start before the first beat), on the run's clock. */
export function resumePoint(song: SongTiming, speedPercent: number, elapsed: number): number {
  const songSeconds = songSecondsAt(speedPercent, elapsed);
  if (songSeconds < song.firstBeatSeconds) return 0;
  const barStart = song.firstBeatSeconds + Math.floor((songSeconds - song.firstBeatSeconds) / barSeconds(song)) * barSeconds(song);
  return (barStart * 100) / speedPercent;
}

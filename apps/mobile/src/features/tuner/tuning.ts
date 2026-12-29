// The tuner's calculation: the pitch heard, as the nearest open string of standard tuning (A = 440) and how many cents
// it is off; within ±5 cents it is in tune.
import type { NoteName } from "@fretwork/shared";
import { pitchOf } from "../detection/notes-heard";

/** Standard tuning, low E (string 6) to high e (string 1), each at its equal-tempered pitch from A4 = 440 Hz. */
export const openStrings = [
  { note: "E", octave: 2, hz: 440 * 2 ** (-29 / 12) },
  { note: "A", octave: 2, hz: 110 },
  { note: "D", octave: 3, hz: 440 * 2 ** (-19 / 12) },
  { note: "G", octave: 3, hz: 440 * 2 ** (-14 / 12) },
  { note: "B", octave: 3, hz: 440 * 2 ** (-10 / 12) },
  { note: "E", octave: 4, hz: 440 * 2 ** (-5 / 12) },
] as const;

/** Within this many cents counts as in tune. */
export const inTuneCents = 5;
/** The most cents a reading tells either side of the open string; further off it holds there. */
export const maxCents = 50;
/** Unclear buffers in a row (about a quarter of a second) after which nothing is heard any more. */
const unclearBuffers = 3;

export interface TunerReading {
  /** The open string heard: 0 is the low E (string 6), 5 the high e (string 1). */
  string: number;
  note: NoteName;
  octave: number;
  /** Whole cents off the open string, −50 to +50: below 0 is flat, above 0 sharp. */
  cents: number;
  hz: number;
  isInTune: boolean;
}

const centsBetween = (hz: number, from: number) => 1200 * Math.log2(hz / from);

/** The nearest open string to `hz` and how far off it is. */
export function readingOf(hz: number): TunerReading {
  let string = 0;
  openStrings.forEach((open, index) => {
    if (Math.abs(centsBetween(hz, open.hz)) < Math.abs(centsBetween(hz, openStrings[string]!.hz))) string = index;
  });
  const { note, octave, hz: openHz } = openStrings[string]!;
  // + 0 turns a rounded -0 into 0.
  const cents = Math.max(-maxCents, Math.min(maxCents, Math.round(centsBetween(hz, openHz)))) + 0;
  return { string, note, octave, cents, hz, isInTune: Math.abs(cents) <= inTuneCents };
}

/**
 * Reads a stream of the mic's buffers: `onReading` gets the reading of each clear buffer, and null once three buffers
 * in a row had no clear pitch (or were too quiet).
 */
export function listenForReadings(onReading: (reading: TunerReading | null) => void) {
  let unclear = 0;
  return (samples: Float32Array, sampleRate: number) => {
    const hz = pitchOf(samples, sampleRate);
    if (hz !== null) {
      unclear = 0;
      return onReading(readingOf(hz));
    }
    unclear++;
    if (unclear === unclearBuffers) onReading(null);
  };
}

// The notes of a scale run and the tuner's pitch, heard on the mic's buffers: pitchy's MPM names the note of each buffer when it is clear
// (clarity 0.9 or more) and loud enough, and a note counts once it holds for two buffers.
import { noteNames, scaleNotes, type NoteName, type ScaleType } from "@fretwork/shared";
import { PitchDetector } from "pitchy";

/** How clear the pitch has to be, from 0 to 1, for its note to be kept. */
const minClarity = 0.9;
/** How loud the buffer has to be (its RMS) for its note to be kept. */
const minLoudness = 0.01;
/** The guitar's range, from below its low E (82 Hz) to well above its highest fret. */
const lowestHz = 70;
const highestHz = 1400;
/** Buffers in a row a note has to hold for before it counts. */
const holdBuffers = 2;

const detectors = new Map<number, PitchDetector<Float32Array>>();

const loudness = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);

/** The pitch heard in one buffer, in Hz; null when it is too quiet, has no clear pitch or is out of the guitar's range. */
export function pitchOf(samples: Float32Array, sampleRate: number): number | null {
  if (loudness(samples) < minLoudness) return null;
  let detector = detectors.get(samples.length);
  if (!detector) detectors.set(samples.length, (detector = PitchDetector.forFloat32Array(samples.length)));
  const [hz, clarity] = detector.findPitch(samples, sampleRate);
  if (clarity < minClarity || hz < lowestHz || hz > highestHz) return null;
  return hz;
}

/** The note heard in one buffer, in any octave; null when it is too quiet or has no clear pitch. */
export function noteOf(samples: Float32Array, sampleRate: number): NoteName | null {
  const hz = pitchOf(samples, sampleRate);
  if (hz === null) return null;
  const fromA4 = Math.round(12 * Math.log2(hz / 440));
  return noteNames[(((fromA4 + 9) % 12) + 12) % 12]!;
}

/** Whether `note` is one of the scale's notes: a flat counts as its sharp (Bb is A#). */
export const isInScale = (note: NoteName, root: NoteName, scaleType: ScaleType) => scaleNotes(root, scaleType).includes(note);

/**
 * Hears the notes in a stream of buffers: `onNote` gets each note once it holds for two buffers. A note held longer
 * counts once; the same note again counts after a buffer without it.
 */
export function listenForNotes(onNote: (note: NoteName) => void) {
  let candidate: NoteName | null = null;
  let held = 0;
  return (samples: Float32Array, sampleRate: number) => {
    const note = noteOf(samples, sampleRate);
    held = note !== null && note === candidate ? held + 1 : 1;
    candidate = note;
    if (note !== null && held === holdBuffers) onNote(note);
  };
}

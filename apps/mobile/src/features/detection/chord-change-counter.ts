// Counts the changes between an exercise's two chords from the mic's buffers. Every 2048 samples it takes a 12-bin
// chroma of the last 16384 (an FFT, partials from 75 Hz to 2 kHz only, so the metronome's clicks above it don't count)
// and matches it by cosine similarity against the two chords' templates only. A change counts when the other chord
// wins for a few analyses in a row; a strum of the same chord is never one.
import { chordShapes, type ChordName } from "@fretwork/shared";
import { magnitudes } from "./fft";

const fftSize = 16384;
/** How often it analyses, in samples: about 43 ms at 48 kHz. */
const hop = 2048;
/** Below this loudness (RMS of the last hop) it hears silence. */
const minLoudness = 0.01;
/** How many analyses in a row a chord must win before it is the one heard. */
const holdAnalyses = 3;
/** A chord matching less than this, or within this margin of the other, is neither. */
const leastSimilarity = 0.6;
const leastMargin = 0.03;
const lowestHz = 75;
const highestHz = 2000;

/** The open strings, low E to high E, as MIDI notes. */
const openStrings = [40, 45, 50, 55, 59, 64];
/** What a string sounds besides its note: the octave, the fifth above it, two octaves and the third above those. */
const partials = [
  [0, 1],
  [0, 0.5],
  [7, 0.35],
  [0, 0.25],
  [4, 0.2],
] as const;

/** The chroma a strum of the chord's shape makes: each string's note and its partials, the lowest string strongest. */
export function chordTemplate(chord: ChordName): number[] {
  const template = new Array<number>(12).fill(0);
  const notes = chordShapes[chord].frets.flatMap((fret, string) => (fret < 0 ? [] : [openStrings[string]! + fret]));
  const lowest = Math.min(...notes);
  for (const note of notes)
    for (const [interval, weight] of partials) template[(note + interval) % 12]! += (note === lowest ? 1.3 : 1) * weight;
  return template;
}

const cosine = (template: number[], chroma: number[]) => {
  let dot = 0;
  for (let bin = 0; bin < 12; bin++) dot += template[bin]! * chroma[bin]!;
  return dot / (Math.hypot(...template) * (Math.hypot(...chroma) || 1));
};

/** The chroma of a magnitude spectrum: only its strong local peaks (partials, not noise), in their pitch class. */
function chromaOf(spectrum: Float64Array, sampleRate: number): number[] {
  const binHz = sampleRate / fftSize;
  const low = Math.ceil(lowestHz / binHz);
  const high = Math.floor(highestHz / binHz);
  let top = 0;
  for (let bin = low; bin <= high; bin++) top = Math.max(top, spectrum[bin]!);
  const chroma = new Array<number>(12).fill(0);
  for (let bin = low; bin <= high; bin++) {
    const magnitude = spectrum[bin]!;
    if (magnitude < top * 0.08 || magnitude <= spectrum[bin - 1]! || magnitude < spectrum[bin + 1]!) continue;
    const midi = Math.round(69 + 12 * Math.log2((bin * binHz) / 440));
    chroma[((midi % 12) + 12) % 12]! += Math.sqrt(magnitude);
  }
  return chroma;
}

export interface ChordHearing {
  /** The chord it hears now, or null in silence and before it is sure. */
  heard: ChordName | null;
  /** The changes heard so far. */
  changes: number;
}

/** A counter of the changes between `chords`; a new one starts from 0. */
export function chordChangeCounter(chords: readonly [ChordName, ChordName]) {
  const templates = chords.map(chordTemplate);
  const ring = new Float32Array(fftSize);
  let written = 0;
  let sinceAnalysis = 0;
  let heardChord: ChordName | null = null;
  let candidate: ChordName | null = null;
  let candidateWins = 0;
  let isQuiet = true;
  let changes = 0;

  const analyse = (sampleRate: number) => {
    let energy = 0;
    for (let index = written - hop; index < written; index++) energy += ring[index % fftSize]! ** 2;
    isQuiet = Math.sqrt(energy / hop) < minLoudness;
    if (isQuiet) {
      candidate = null;
      candidateWins = 0;
      return;
    }
    const chroma = chromaOf(magnitudes(ring, written % fftSize, Math.floor(highestHz / (sampleRate / fftSize)) + 2), sampleRate);
    const [similarityA, similarityB] = templates.map((template) => cosine(template, chroma)) as [number, number];
    if (Math.max(similarityA, similarityB) < leastSimilarity || Math.abs(similarityA - similarityB) < leastMargin) return;
    const winner = similarityA > similarityB ? chords[0] : chords[1];
    candidateWins = winner === candidate ? candidateWins + 1 : 1;
    candidate = winner;
    if (candidateWins < holdAnalyses || winner === heardChord) return;
    if (heardChord !== null) changes++;
    heardChord = winner;
  };

  return {
    /** Hears one buffer of the mic (float PCM); what it hears after it. */
    hear(samples: Float32Array, sampleRate: number): ChordHearing {
      for (const sample of samples) {
        ring[written % fftSize] = sample;
        written++;
        sinceAnalysis++;
        if (sinceAnalysis === hop) {
          sinceAnalysis = 0;
          if (written >= fftSize) analyse(sampleRate);
        }
      }
      return { heard: isQuiet ? null : heardChord, changes };
    },
  };
}

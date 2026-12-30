// The built-in music data, as plain data: the chord shapes, the scales and their fretboard box, and the three songs.

export const chordNames = ["C", "G", "D", "A", "E", "F", "Am", "Em", "Dm", "F#m", "Em7", "Cadd9", "Dsus4", "A7sus4"] as const;
export type ChordName = (typeof chordNames)[number];

/** Frets from low E to high e; -1 is a muted string, 0 an open one. */
export interface ChordShape {
  name: ChordName;
  frets: readonly number[];
  /** The fret a barre lies on, if any. */
  barre?: number;
}

export const chordShapes: Record<ChordName, ChordShape> = {
  C: { name: "C", frets: [-1, 3, 2, 0, 1, 0] },
  G: { name: "G", frets: [3, 2, 0, 0, 0, 3] },
  D: { name: "D", frets: [-1, -1, 0, 2, 3, 2] },
  A: { name: "A", frets: [-1, 0, 2, 2, 2, 0] },
  E: { name: "E", frets: [0, 2, 2, 1, 0, 0] },
  F: { name: "F", frets: [1, 3, 3, 2, 1, 1], barre: 1 },
  Am: { name: "Am", frets: [-1, 0, 2, 2, 1, 0] },
  Em: { name: "Em", frets: [0, 2, 2, 0, 0, 0] },
  Dm: { name: "Dm", frets: [-1, -1, 0, 2, 3, 1] },
  "F#m": { name: "F#m", frets: [2, 4, 4, 2, 2, 2], barre: 2 },
  Em7: { name: "Em7", frets: [0, 2, 2, 0, 3, 3] },
  Cadd9: { name: "Cadd9", frets: [-1, 3, 2, 0, 3, 3] },
  Dsus4: { name: "Dsus4", frets: [-1, -1, 0, 2, 3, 3] },
  A7sus4: { name: "A7sus4", frets: [-1, 0, 2, 0, 3, 3] },
};

export const noteNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
export type NoteName = (typeof noteNames)[number];

export const scaleTypes = ["major", "naturalMinor", "majorPentatonic", "minorPentatonic", "blues"] as const;
export type ScaleType = (typeof scaleTypes)[number];

/** Each scale type's name and its steps in semitones from the root. */
export const scaleTypeShapes: Record<ScaleType, { name: string; steps: readonly number[] }> = {
  major: { name: "Major", steps: [0, 2, 4, 5, 7, 9, 11] },
  naturalMinor: { name: "Natural minor", steps: [0, 2, 3, 5, 7, 8, 10] },
  majorPentatonic: { name: "Major pentatonic", steps: [0, 2, 4, 7, 9] },
  minorPentatonic: { name: "Minor pentatonic", steps: [0, 3, 5, 7, 10] },
  blues: { name: "Blues", steps: [0, 3, 5, 6, 7, 10] },
};

/** "G ↔ C": the name of chord changes between two chords. */
export const chordChangesName = (chordA: ChordName, chordB: ChordName) => `${chordA} ↔ ${chordB}`;

/** "A minor pentatonic". */
export const scaleName = (root: NoteName, type: ScaleType) => `${root} ${scaleTypeShapes[type].name.toLowerCase()}`;

export function scaleNotes(root: NoteName, type: ScaleType): NoteName[] {
  const start = noteNames.indexOf(root);
  return scaleTypeShapes[type].steps.map((step) => noteNames[(start + step) % 12]!);
}

/** The open strings, low E to high e, as the index of their note. */
const openStrings = [4, 9, 2, 7, 11, 4];

/** Where `note` is on each string, low E to high e, from fret `from` to fret `to`. */
export function notePlaces(note: NoteName, from: number, to: number): { string: number; fret: number }[] {
  return openStrings.flatMap((open, string) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index)
      .filter((fret) => noteNames[(open + fret) % 12] === note)
      .map((fret) => ({ string, fret })),
  );
}

export interface ScaleDot {
  /** 0 is the low E string. */
  string: number;
  fret: number;
  note: NoteName;
  isRoot: boolean;
}

/** One five-fret box of the scale, from the root on the low E string (the open strings for E). */
export function scaleBox(root: NoteName, type: ScaleType): { from: number; to: number; dots: ScaleDot[] } {
  const from = (noteNames.indexOf(root) - 4 + 12) % 12;
  const to = from + 4;
  const inScale = new Set(scaleNotes(root, type));
  const dots: ScaleDot[] = [];
  openStrings.forEach((open, string) => {
    for (let fret = from; fret <= to; fret++) {
      const note = noteNames[(open + fret) % 12]!;
      if (inScale.has(note)) dots.push({ string, fret, note, isRoot: note === root });
    }
  });
  return { from, to, dots };
}

/** A bar of a song: one chord, or two (beats 1–2 and 3–4). */
export type Bar = readonly [ChordName] | readonly [ChordName, ChordName];

export const songIds = ["wonderwall", "knockin", "standByMe"] as const;
export type SongId = (typeof songIds)[number];

export interface Song {
  id: SongId;
  title: string;
  artist: string;
  bpm: number;
  capo: number;
  /** Seconds to beat 1 of the first full bar: each backing track starts with one empty bar. */
  firstBeatSeconds: number;
  lengthSeconds: number;
  bars: readonly Bar[];
}

const repeat = <T>(items: readonly T[], times: number): T[] => Array.from({ length: times }, () => items).flat();

const wonderwallVerse: Bar[] = [["Em7"], ["G"], ["Dsus4"], ["A7sus4"]];
const wonderwallPreChorus: Bar[] = [["Cadd9"], ["Dsus4"], ["Em7"], ["Em7"], ["Cadd9"], ["Dsus4"], ["Em7"], ["Em7"], ["Cadd9"], ["Dsus4"], ["G", "Dsus4"], ["Em7"], ["A7sus4"], ["A7sus4"]];
const wonderwallChorus: Bar[] = [["Cadd9", "Em7"], ["G", "Em7"]];
const wonderwallChorusEnd: Bar[] = [...wonderwallChorus, ["A7sus4"], ["A7sus4"]];

/**
 * The three bundled songs, read-only: copies of the entries tools/songs/render.sh writes with each backing track
 * (apps/mobile/assets/songs/<id>.m4a).
 */
export const songs: Record<SongId, Song> = {
  wonderwall: {
    id: "wonderwall",
    title: "Wonderwall",
    artist: "Oasis",
    bpm: 87,
    capo: 2,
    firstBeatSeconds: 2.759,
    lengthSeconds: 235.3,
    bars: [
      ...repeat(wonderwallVerse, 7),
      ...wonderwallPreChorus,
      ...repeat(wonderwallChorus, 3),
      ...wonderwallChorusEnd,
      ...repeat(wonderwallVerse, 2),
      ...wonderwallPreChorus,
      ...repeat(wonderwallChorus, 2),
      ...wonderwallChorusEnd,
    ],
  },
  knockin: {
    id: "knockin",
    title: "Knockin' on Heaven's Door",
    artist: "Bob Dylan",
    bpm: 69,
    capo: 0,
    firstBeatSeconds: 3.478,
    lengthSeconds: 148.95,
    bars: repeat<Bar>([["G"], ["D"], ["Am"], ["Am"], ["G"], ["D"], ["C"], ["C"]], 5),
  },
  standByMe: {
    id: "standByMe",
    title: "Stand By Me",
    artist: "Ben E. King",
    bpm: 118,
    capo: 0,
    firstBeatSeconds: 2.034,
    lengthSeconds: 171.08,
    bars: repeat<Bar>([["A"], ["A"], ["F#m"], ["F#m"], ["D"], ["E"], ["A"], ["A"]], 10),
  },
};

/** A song's chords, once each, in the order they first come. */
export const songChords = (song: Pick<Song, "bars">): ChordName[] => [...new Set(song.bars.flat())];

/** A play-along's click: the song's BPM at the speed, in whole BPM. */
export const playAlongBpm = (song: Pick<Song, "bpm">, speedPercent: number) => Math.round((song.bpm * speedPercent) / 100);

/** A play-along's length: the song's length at the speed, in whole seconds. */
export const playAlongSeconds = (song: Pick<Song, "lengthSeconds">, speedPercent: number) => Math.round((song.lengthSeconds * 100) / speedPercent);

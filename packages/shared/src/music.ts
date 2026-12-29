// The built-in music data, as plain data: the chord shapes every chord diagram and chord-change exercise uses.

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

import { describe, expect, it } from "vitest";
import { chordNames, chordShapes } from "./music";

describe("chordShapes", () => {
  it("holds the 14 built-in chords, in order", () => {
    expect(chordNames).toEqual(["C", "G", "D", "A", "E", "F", "Am", "Em", "Dm", "F#m", "Em7", "Cadd9", "Dsus4", "A7sus4"]);
    expect(Object.keys(chordShapes)).toEqual(chordNames);
  });

  it("gives frets from low E to high e, -1 muted and 0 open", () => {
    expect(chordShapes.G).toEqual({ name: "G", frets: [3, 2, 0, 0, 0, 3] });
    expect(chordShapes.C).toEqual({ name: "C", frets: [-1, 3, 2, 0, 1, 0] });
    expect(chordShapes.D).toEqual({ name: "D", frets: [-1, -1, 0, 2, 3, 2] });
  });

  it("names the barre of F and F#m", () => {
    expect(chordShapes.F).toEqual({ name: "F", frets: [1, 3, 3, 2, 1, 1], barre: 1 });
    expect(chordShapes["F#m"]).toEqual({ name: "F#m", frets: [2, 4, 4, 2, 2, 2], barre: 2 });
  });

  it("holds every shape as in the design's music data", () => {
    expect(Object.values(chordShapes).map(({ name, frets, barre }) => [name, frets.join(" "), barre])).toEqual([
      ["C", "-1 3 2 0 1 0", undefined],
      ["G", "3 2 0 0 0 3", undefined],
      ["D", "-1 -1 0 2 3 2", undefined],
      ["A", "-1 0 2 2 2 0", undefined],
      ["E", "0 2 2 1 0 0", undefined],
      ["F", "1 3 3 2 1 1", 1],
      ["Am", "-1 0 2 2 1 0", undefined],
      ["Em", "0 2 2 0 0 0", undefined],
      ["Dm", "-1 -1 0 2 3 1", undefined],
      ["F#m", "2 4 4 2 2 2", 2],
      ["Em7", "0 2 2 0 3 3", undefined],
      ["Cadd9", "-1 3 2 0 3 3", undefined],
      ["Dsus4", "-1 -1 0 2 3 3", undefined],
      ["A7sus4", "-1 0 2 0 3 3", undefined],
    ]);
  });
});

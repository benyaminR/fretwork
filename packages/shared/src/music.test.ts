import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { chordChangesName, chordNames, chordShapes, notePlaces, noteNames, playAlongBpm, playAlongSeconds, scaleBox, scaleName, scaleNotes, scaleTypeShapes, scaleTypes, songChords, songIds, songs } from "./music";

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

describe("notes and scale types", () => {
  it("holds the 12 notes from C, with sharps", () => {
    expect(noteNames).toEqual(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]);
  });

  it("holds the five scale types with their names and steps", () => {
    expect(scaleTypes).toEqual(["major", "naturalMinor", "majorPentatonic", "minorPentatonic", "blues"]);
    expect(scaleTypeShapes).toEqual({
      major: { name: "Major", steps: [0, 2, 4, 5, 7, 9, 11] },
      naturalMinor: { name: "Natural minor", steps: [0, 2, 3, 5, 7, 8, 10] },
      majorPentatonic: { name: "Major pentatonic", steps: [0, 2, 4, 7, 9] },
      minorPentatonic: { name: "Minor pentatonic", steps: [0, 3, 5, 7, 10] },
      blues: { name: "Blues", steps: [0, 3, 5, 6, 7, 10] },
    });
  });

  it("names a scale by its root and type", () => {
    expect(chordChangesName("Am", "F#m")).toBe("Am ↔ F#m");
    expect(scaleName("A", "minorPentatonic")).toBe("A minor pentatonic");
    expect(scaleName("C", "major")).toBe("C major");
  });

  it("gives a scale's notes, wrapping past B", () => {
    expect(scaleNotes("A", "minorPentatonic")).toEqual(["A", "C", "D", "E", "G"]);
    expect(scaleNotes("B", "major")).toEqual(["B", "C#", "D#", "E", "F#", "G#", "A#"]);
    expect(scaleNotes("C", "blues")).toEqual(["C", "D#", "F", "F#", "G", "A#"]);
  });
});

describe("notePlaces", () => {
  it("finds the note on every string where it falls between the two frets", () => {
    expect(notePlaces("A#", 5, 9)).toEqual([
      { string: 0, fret: 6 },
      { string: 2, fret: 8 },
      { string: 5, fret: 6 },
    ]);
  });

  it("counts both ends, the open string too", () => {
    expect(notePlaces("E", 0, 4)).toEqual([
      { string: 0, fret: 0 },
      { string: 2, fret: 2 },
      { string: 5, fret: 0 },
    ]);
    expect(notePlaces("G#", 0, 4)).toEqual([
      { string: 0, fret: 4 },
      { string: 3, fret: 1 },
      { string: 5, fret: 4 },
    ]);
  });

  it("wraps past the twelfth fret", () => {
    expect(notePlaces("D#", 11, 15)).toContainEqual({ string: 0, fret: 11 });
    expect(notePlaces("D#", 11, 15)).toContainEqual({ string: 2, fret: 13 });
  });
});

describe("scaleBox", () => {
  const dotsOf = (box: ReturnType<typeof scaleBox>) => box.dots.map(({ string, fret, note, isRoot }) => `${string}:${fret}:${note}${isRoot ? "*" : ""}`);

  it("starts at the root on the low E string and spans five frets", () => {
    const box = scaleBox("A", "minorPentatonic");
    expect([box.from, box.to]).toEqual([5, 9]);
    expect(dotsOf(box)).toEqual(["0:5:A*", "0:8:C", "1:5:D", "1:7:E", "2:5:G", "2:7:A*", "3:5:C", "3:7:D", "3:9:E", "4:5:E", "4:8:G", "5:5:A*", "5:8:C"]);
  });

  it("starts at the open strings for E", () => {
    const box = scaleBox("E", "minorPentatonic");
    expect([box.from, box.to]).toEqual([0, 4]);
    expect(dotsOf(box)).toEqual(["0:0:E*", "0:3:G", "1:0:A", "1:2:B", "2:0:D", "2:2:E*", "3:0:G", "3:2:A", "3:4:B", "4:0:B", "4:3:D", "5:0:E*", "5:3:G"]);
  });

  it("starts at fret 1 for F and fret 11 for D#", () => {
    expect([scaleBox("F", "major").from, scaleBox("F", "major").to]).toEqual([1, 5]);
    expect([scaleBox("D#", "major").from, scaleBox("D#", "major").to]).toEqual([11, 15]);
  });

  it("keeps every dot in the scale and inside the box", () => {
    const box = scaleBox("G", "major");
    expect(box.dots.every(({ note, fret }) => scaleNotes("G", "major").includes(note) && fret >= box.from && fret <= box.to)).toBe(true);
    expect(box.dots.filter((dot) => dot.isRoot).map((dot) => dot.note)).toEqual(["G", "G", "G"]);
  });
});

describe("songs", () => {
  it("holds the three bundled songs", () => {
    expect(songIds).toEqual(["wonderwall", "knockin", "standByMe"]);
    expect(songIds.map((id) => [songs[id].id, songs[id].title, songs[id].artist, songs[id].bpm, songs[id].capo])).toEqual([
      ["wonderwall", "Wonderwall", "Oasis", 87, 2],
      ["knockin", "Knockin' on Heaven's Door", "Bob Dylan", 69, 0],
      ["standByMe", "Stand By Me", "Ben E. King", 118, 0],
    ]);
  });

  it("gives each song a first beat, a length and a bar grid", () => {
    for (const id of songIds) {
      expect(songs[id].firstBeatSeconds).toBeGreaterThan(0);
      expect(songs[id].lengthSeconds).toBeGreaterThan(60);
      expect(songs[id].bars.length).toBeGreaterThan(8);
    }
    expect(songs.wonderwall.bars.slice(0, 4)).toEqual([["Em7"], ["G"], ["Dsus4"], ["A7sus4"]]);
  });

  it("matches the entries the render script wrote with each song's backing track", () => {
    for (const id of songIds) expect(songs[id]).toEqual(renderedEntry(id));
  });

  it("starts each backing track with one empty bar, so that beat 1 comes one bar in", () => {
    expect(songs.wonderwall.firstBeatSeconds).toBe(2.759);
    expect(songs.knockin.firstBeatSeconds).toBe(3.478);
    expect(songs.standByMe.firstBeatSeconds).toBe(2.034);
  });

  it("uses only built-in chords, one or two per bar", () => {
    for (const id of songIds) {
      for (const bar of songs[id].bars) {
        expect(bar.length === 1 || bar.length === 2).toBe(true);
        for (const chord of bar) expect(chordNames).toContain(chord);
      }
    }
  });

  it("lists a song's chords once each, in the order they come", () => {
    expect(songChords(songs.wonderwall)).toEqual(["Em7", "G", "Dsus4", "A7sus4", "Cadd9"]);
    expect(songChords(songs.standByMe)).toEqual(["A", "F#m", "D", "E"]);
  });
});

describe("play-along speed", () => {
  it("plays the song as it is at 100 %", () => {
    expect(playAlongBpm(songs.wonderwall, 100)).toBe(87);
    expect(playAlongSeconds(songs.wonderwall, 100)).toBe(235);
  });

  it("halves the tempo and doubles the length at 50 %", () => {
    expect(playAlongBpm(songs.standByMe, 50)).toBe(59);
    expect(playAlongSeconds(songs.standByMe, 50)).toBe(342);
    expect(playAlongSeconds(songs.wonderwall, 50)).toBe(471);
  });

  it("rounds to whole BPM and seconds", () => {
    expect(playAlongBpm(songs.wonderwall, 85)).toBe(74);
    expect(playAlongSeconds({ lengthSeconds: 100 }, 75)).toBe(133);
  });
});

/** tools/songs/entries/<id>.song.json, found from wherever the tests run (Stryker copies the package elsewhere). */
function renderedEntry(id: string): unknown {
  let directory = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(directory, "tools/songs/entries"))) {
    if (dirname(directory) === directory) throw new Error("tools/songs/entries is in no folder above the tests");
    directory = dirname(directory);
  }
  return JSON.parse(readFileSync(join(directory, "tools/songs/entries", `${id}.song.json`), "utf8"));
}

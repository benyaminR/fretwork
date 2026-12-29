import { songs, type Bar } from "@fretwork/shared";
import { playAlongAt, playAlongClickBpm, resumePoint, songSecondsAt } from "./play-along";

/** 60 BPM: a bar is 4 s, and beat 1 of the first bar comes after the empty bar, at 4 s. */
const song = { bpm: 60, firstBeatSeconds: 4, bars: [["G"], ["C", "D"], ["Em"]] as Bar[] };

describe("playAlongAt", () => {
  it("shows the first bar during the backing track's empty bar, and from its beat 1", () => {
    expect(playAlongAt(song, 0)).toEqual({ bar: 0, barCount: 3, chord: "G", nextChord: "C", upcoming: [["G"], ["C", "D"], ["Em"]] });
    expect(playAlongAt(song, 4)).toMatchObject({ bar: 0, chord: "G", nextChord: "C" });
    expect(playAlongAt(song, 7.99)).toMatchObject({ bar: 0, chord: "G" });
  });

  it("moves to the next bar on its beat 1", () => {
    expect(playAlongAt(song, 8)).toMatchObject({ bar: 1, chord: "C", upcoming: [["C", "D"], ["Em"]] });
  });

  it("plays a two-chord bar's second chord from beat 3, and shows it as next before that", () => {
    expect(playAlongAt(song, 9.99)).toMatchObject({ bar: 1, chord: "C", nextChord: "D" });
    expect(playAlongAt(song, 10)).toMatchObject({ bar: 1, chord: "D", nextChord: "Em" });
  });

  it("has nothing next in the last bar, and stays on it after the song", () => {
    expect(playAlongAt(song, 12)).toEqual({ bar: 2, barCount: 3, chord: "Em", nextChord: null, upcoming: [["Em"]] });
    expect(playAlongAt(song, 30)).toMatchObject({ bar: 2, chord: "Em", nextChord: null });
  });

  it("shows the bar and the next 8 bars from it, the first being the bar it is on", () => {
    // Bar 20 of Wonderwall starts 19 bars of 240/87 s after beat 1 at 2.759 s.
    const at = playAlongAt(songs.wonderwall, 2.759 + (19 * 240) / 87 + 0.01);
    expect(at).toMatchObject({ bar: 19, barCount: 82, chord: "A7sus4", nextChord: "Em7" });
    expect(at.upcoming).toEqual([["A7sus4"], ["Em7"], ["G"], ["Dsus4"], ["A7sus4"], ["Em7"], ["G"], ["Dsus4"]]);
  });
});

describe("play-along at a speed", () => {
  it("clicks at the song's BPM times the speed, unrounded, so that it stays on the backing track's beats", () => {
    expect(playAlongClickBpm(songs.wonderwall, 100)).toBe(87);
    expect(playAlongClickBpm(songs.wonderwall, 50)).toBe(43.5);
    expect(playAlongClickBpm(songs.wonderwall, 80)).toBeCloseTo(69.6, 10);
  });

  it("plays the song at the speed: 10 s of the run is 10 s of the song at 100 %, 5 s at 50 %", () => {
    expect(songSecondsAt(100, 10)).toBe(10);
    expect(songSecondsAt(50, 10)).toBe(5);
    expect(songSecondsAt(50, 0)).toBe(0);
  });

  it("goes on after a pause from beat 1 of the bar it was in, on the run's clock", () => {
    // 60 BPM: bars start every 4 s of the song from its start; at 50 % every 8 s of the run.
    expect(resumePoint(song, 100, 0)).toBe(0);
    expect(resumePoint(song, 100, 7.99)).toBe(4);
    expect(resumePoint(song, 100, 8)).toBe(8);
    expect(resumePoint(song, 50, 15.9)).toBe(8);
    expect(resumePoint(song, 50, 16)).toBe(16);
  });

  it("is in the bar it goes on from, however the seconds round", () => {
    // Bar 20 of Wonderwall starts at 55.17 s of the song: 68.97 s of the run at 80 %.
    expect(playAlongAt(songs.wonderwall, songSecondsAt(80, resumePoint(songs.wonderwall, 80, 70))).bar).toBe(19);
    expect(playAlongAt(songs.wonderwall, songSecondsAt(80, resumePoint(songs.wonderwall, 80, 68.97))).bar).toBe(19);
    for (const speedPercent of [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100])
      for (let bar = 0; bar < 82; bar++) {
        const barStartsAt = ((2.759 + (bar * 240) / 87) * 100) / speedPercent;
        expect(playAlongAt(songs.wonderwall, songSecondsAt(speedPercent, resumePoint(songs.wonderwall, speedPercent, barStartsAt + 0.5))).bar).toBe(bar);
      }
  });
});

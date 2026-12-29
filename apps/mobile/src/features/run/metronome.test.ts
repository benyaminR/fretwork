import { clickTones, clicksBefore } from "./metronome";

const sixty = { bpm: 60, durationSeconds: 60, isClickOn: true };

describe("clicksBefore", () => {
  it("gives the clicks from a beat up to a time, beat 1 of each bar accented", () => {
    expect(clicksBefore({ startsAt: 10, playedBefore: 0 }, sixty, 0, 16)).toEqual({
      clicks: [
        { time: 10, isAccent: true },
        { time: 11, isAccent: false },
        { time: 12, isAccent: false },
        { time: 13, isAccent: false },
        { time: 14, isAccent: true },
        { time: 15, isAccent: false },
      ],
      nextBeat: 6,
    });
  });

  it("goes on from the beat it is given, and gives nothing before that beat is due", () => {
    expect(clicksBefore({ startsAt: 10, playedBefore: 0 }, sixty, 6, 16)).toEqual({ clicks: [], nextBeat: 6 });
    expect(clicksBefore({ startsAt: 10, playedBefore: 0 }, sixty, 6, 16.001)).toEqual({ clicks: [{ time: 16, isAccent: false }], nextBeat: 7 });
    expect(clicksBefore({ startsAt: 10, playedBefore: 0 }, sixty, 7, 18.5)).toEqual({
      clicks: [
        { time: 17, isAccent: false },
        { time: 18, isAccent: true },
      ],
      nextBeat: 9,
    });
  });

  it("keeps the beat without drift at 30 BPM", () => {
    const { clicks, nextBeat } = clicksBefore({ startsAt: 5, playedBefore: 0 }, { bpm: 30, durationSeconds: 3600, isClickOn: true }, 0, 5 + 2 * 1000 + 1);
    expect(nextBeat).toBe(1001);
    expect(clicks[1]).toEqual({ time: 7, isAccent: false });
    expect(clicks[1000]).toEqual({ time: 2005, isAccent: true });
  });

  it("keeps the beat without drift at 250 BPM", () => {
    const { clicks, nextBeat } = clicksBefore({ startsAt: 0, playedBefore: 0 }, { bpm: 250, durationSeconds: 3600, isClickOn: true }, 0, 240.1);
    expect(nextBeat).toBe(1001);
    expect(clicks[1]).toEqual({ time: 0.24, isAccent: false });
    expect(clicks[999]).toEqual({ time: 239.76, isAccent: false });
    expect(clicks[1000]).toEqual({ time: 240, isAccent: true });
  });

  it("always sounds the four clicks of the count-in, and no more with the click off", () => {
    const off = { ...sixty, isClickOn: false };
    expect(clicksBefore({ startsAt: 0, playedBefore: 0 }, off, 0, 8)).toEqual({
      clicks: [
        { time: 0, isAccent: true },
        { time: 1, isAccent: false },
        { time: 2, isAccent: false },
        { time: 3, isAccent: false },
      ],
      nextBeat: 8,
    });
  });

  it("stops clicking when the time is up, counting what was played before the count-in", () => {
    const twoSeconds = { ...sixty, durationSeconds: 2 };
    expect(clicksBefore({ startsAt: 0, playedBefore: 0 }, twoSeconds, 4, 10).clicks).toEqual([
      { time: 4, isAccent: true },
      { time: 5, isAccent: false },
    ]);
    expect(clicksBefore({ startsAt: 0, playedBefore: 1 }, twoSeconds, 4, 10)).toEqual({ clicks: [{ time: 4, isAccent: true }], nextBeat: 10 });
  });
});

describe("the click", () => {
  it("is above the 2 kHz the chord matching listens to, beat 1 higher", () => {
    expect(clickTones.beat).toBeGreaterThan(2000);
    expect(clickTones.accent).toBeGreaterThan(clickTones.beat);
  });
});

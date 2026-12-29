import { positionAt, secondsLeft } from "./run-clock";

describe("positionAt", () => {
  const fromStart = { startsAt: 100, playedBefore: 0 };

  it("counts in for one bar of four beats, the timer still", () => {
    expect(positionAt(fromStart, 60, 100)).toEqual({ isCountIn: true, countIn: 1, beat: 0, elapsed: 0 });
    expect(positionAt(fromStart, 60, 100.99)).toEqual({ isCountIn: true, countIn: 1, beat: 0, elapsed: 0 });
    expect(positionAt(fromStart, 60, 101)).toEqual({ isCountIn: true, countIn: 2, beat: 1, elapsed: 0 });
    expect(positionAt(fromStart, 60, 103.99)).toEqual({ isCountIn: true, countIn: 4, beat: 3, elapsed: 0 });
  });

  it("starts the timer on the beat after the count-in, the beats going on round the bar", () => {
    expect(positionAt(fromStart, 60, 104)).toEqual({ isCountIn: false, countIn: 4, beat: 0, elapsed: 0 });
    expect(positionAt(fromStart, 60, 105.5)).toEqual({ isCountIn: false, countIn: 4, beat: 1, elapsed: 1.5 });
    expect(positionAt(fromStart, 60, 111)).toEqual({ isCountIn: false, countIn: 4, beat: 3, elapsed: 7 });
  });

  it("is at the first count-in beat before its stretch starts", () => {
    expect(positionAt(fromStart, 60, 99.5)).toEqual({ isCountIn: true, countIn: 1, beat: 0, elapsed: 0 });
  });

  it("goes on from the time played before, after its own count-in (resume)", () => {
    const resumed = { startsAt: 200, playedBefore: 19 };
    expect(positionAt(resumed, 60, 202)).toEqual({ isCountIn: true, countIn: 3, beat: 2, elapsed: 19 });
    expect(positionAt(resumed, 60, 206)).toEqual({ isCountIn: false, countIn: 4, beat: 2, elapsed: 21 });
  });

  it("takes the count-in at the tempo: one second at 240 BPM, eight at 30", () => {
    expect(positionAt(fromStart, 240, 100.99).isCountIn).toBe(true);
    expect(positionAt(fromStart, 240, 101)).toEqual({ isCountIn: false, countIn: 4, beat: 0, elapsed: 0 });
    expect(positionAt(fromStart, 30, 107.99)).toEqual({ isCountIn: true, countIn: 4, beat: 3, elapsed: 0 });
    expect(positionAt(fromStart, 30, 110)).toEqual({ isCountIn: false, countIn: 4, beat: 1, elapsed: 2 });
  });
});

describe("secondsLeft", () => {
  it("counts down in whole seconds, rounding up, to 0 and no further", () => {
    expect(secondsLeft(60, 0)).toBe(60);
    expect(secondsLeft(60, 0.2)).toBe(60);
    expect(secondsLeft(60, 1)).toBe(59);
    expect(secondsLeft(60, 59.9)).toBe(1);
    expect(secondsLeft(60, 60)).toBe(0);
    expect(secondsLeft(60, 61)).toBe(0);
  });
});

import { asksCount, resultLabel, targetLine } from "./run-text";
import { aMinorPentatonic, chordMemory, chromaticWarmUp, gc, wonderwall } from "../../../fake-backend";

describe("targetLine", () => {
  it("says how far short of the target a count is, or that it is hit when it reaches it", () => {
    expect(targetLine(0, 10)).toBe("10 short of · target 10");
    expect(targetLine(9, 10)).toBe("1 short of · target 10");
    expect(targetLine(10, 10)).toBe("Target hit");
    expect(targetLine(11, 10)).toBe("Target hit");
  });
});

describe("resultLabel", () => {
  const entry = { status: "finished", result: 28, target: 30, unit: "changes" } as const;

  it("is the count against the target in its unit", () => {
    expect(resultLabel(entry)).toBe("28 / 30 changes");
  });

  it("is the count in its unit without a target", () => {
    expect(resultLabel({ ...entry, target: null })).toBe("28 changes");
  });

  it("is Done, Stopped or Skipped", () => {
    expect(resultLabel({ ...entry, result: "done", target: null, unit: null })).toBe("Done");
    expect(resultLabel({ ...entry, status: "stopped", result: null })).toBe("Stopped");
    expect(resultLabel({ ...entry, status: "skipped", result: null })).toBe("Skipped");
  });
});

describe("asksCount", () => {
  it("is true for chord changes, and custom exercises with a target", () => {
    expect(asksCount(gc)).toBe(true);
    expect(asksCount({ ...gc, target: null })).toBe(true);
    expect(asksCount(chordMemory)).toBe(true);
    expect(asksCount(chromaticWarmUp)).toBe(false);
    expect(asksCount(aMinorPentatonic)).toBe(false);
    expect(asksCount(wonderwall)).toBe(false);
  });
});

import { asksCount, targetLine } from "./run-text";
import { aMinorPentatonic, chordMemory, chromaticWarmUp, gc, wonderwall } from "../../../fake-backend";

describe("targetLine", () => {
  it("says how far short of the target a count is, or that it is hit when it reaches it", () => {
    expect(targetLine(0, 10)).toBe("10 short of · target 10");
    expect(targetLine(9, 10)).toBe("1 short of · target 10");
    expect(targetLine(10, 10)).toBe("Target hit");
    expect(targetLine(11, 10)).toBe("Target hit");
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

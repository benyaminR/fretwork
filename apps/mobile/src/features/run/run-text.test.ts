import { hasEndStep, targetProgressLine } from "./run-text";
import { aMinorPentatonic, chordMemory, chromaticWarmUp, gc, wonderwall } from "../../../fake-backend";

describe("targetProgressLine", () => {
  it("says how far short of the target a count is, or that it is hit when it reaches it", () => {
    expect(targetProgressLine(0, 10)).toBe("10 short of · target 10");
    expect(targetProgressLine(9, 10)).toBe("1 short of · target 10");
    expect(targetProgressLine(10, 10)).toBe("Target hit");
    expect(targetProgressLine(11, 10)).toBe("Target hit");
  });
});

describe("hasEndStep", () => {
  it("is true for chord changes, and custom exercises with a target", () => {
    expect(hasEndStep(gc)).toBe(true);
    expect(hasEndStep({ ...gc, target: null })).toBe(true);
    expect(hasEndStep(chordMemory)).toBe(true);
    expect(hasEndStep(chromaticWarmUp)).toBe(false);
    expect(hasEndStep(aMinorPentatonic)).toBe(false);
    expect(hasEndStep(wonderwall)).toBe(false);
  });
});

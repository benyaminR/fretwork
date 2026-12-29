import { aMinorPentatonic, chromaticWarmUp, gc, wonderwall } from "../../../fake-backend";
import { programLine, programSeconds } from "./program-time";

describe("programSeconds", () => {
  it("is nothing for an empty program", () => {
    expect(programSeconds([])).toBe(0);
  });

  it("adds up each exercise's duration, the same exercise each time it comes", () => {
    expect(programSeconds([chromaticWarmUp])).toBe(120);
    expect(programSeconds([gc, gc, chromaticWarmUp])).toBe(240);
  });

  it("counts a play-along as its song's length divided by its speed", () => {
    // Wonderwall is 235.3 seconds long.
    expect(programSeconds([wonderwall])).toBe(235);
    expect(programSeconds([{ ...wonderwall, speedPercent: 50 }])).toBe(471);
    // Knockin' on Heaven's Door is 148.95 seconds, Stand By Me 171.08.
    expect(programSeconds([{ ...wonderwall, songId: "knockin", speedPercent: 50 }])).toBe(298);
    expect(programSeconds([{ ...wonderwall, songId: "standByMe", speedPercent: 75 }])).toBe(228);
    expect(programSeconds([chromaticWarmUp, gc, aMinorPentatonic, wonderwall])).toBe(535);
  });
});

describe("programLine", () => {
  it("says how many exercises and how long, one exercise in the singular", () => {
    expect(programLine([chromaticWarmUp, gc, aMinorPentatonic, wonderwall])).toBe("4 exercises · 8:55");
    expect(programLine([gc])).toBe("1 exercise · 1:00");
    expect(programLine([])).toBe("0 exercises · 0:00");
  });
});

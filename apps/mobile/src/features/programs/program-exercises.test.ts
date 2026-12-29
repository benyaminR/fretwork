import { aMinorPentatonic, chromaticWarmUp, gc } from "../../../fake-backend";
import { exercisesOf } from "./program-exercises";

describe("exercisesOf", () => {
  const library = [chromaticWarmUp, gc, aMinorPentatonic];

  it("is nothing for an empty program", () => {
    expect(exercisesOf({ exerciseIds: [] }, library)).toEqual([]);
  });

  it("finds each exercise in the library in the program's order, the same one each time it comes", () => {
    expect(exercisesOf({ exerciseIds: [aMinorPentatonic.id, chromaticWarmUp.id, aMinorPentatonic.id] }, library)).toEqual([aMinorPentatonic, chromaticWarmUp, aMinorPentatonic]);
  });

  it("leaves out an exercise that is no longer in the library", () => {
    expect(exercisesOf({ exerciseIds: [gc.id, 999, chromaticWarmUp.id] }, library)).toEqual([gc, chromaticWarmUp]);
    expect(exercisesOf({ exerciseIds: [gc.id] }, [])).toEqual([]);
  });
});

// A program's exercises as its screens show them: found in the library, in the program's order.
import type { Exercise, Program } from "@fretwork/shared";

/** The exercises of a program, in order, from the library; one no longer in it is left out. */
export const exercisesOf = (program: Pick<Program, "exerciseIds">, library: readonly Exercise[]) =>
  program.exerciseIds.map((id) => library.find((exercise) => exercise.id === id)).filter((exercise): exercise is Exercise => exercise !== undefined);

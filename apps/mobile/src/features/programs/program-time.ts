// How long a program plays, and the line that says so on its row and its screen.
import { runTiming, type Exercise } from "@fretwork/shared";
import { clock } from "../../lib/clock";

/** Every exercise's length, each time it comes: a play-along's is its song's length divided by its speed. */
export const programSeconds = (exercises: readonly Exercise[]) => exercises.reduce((sum, exercise) => sum + runTiming(exercise).durationSeconds, 0);

/** "4 exercises · 9:18", or "1 exercise · 1:00". */
export const programLine = (exercises: readonly Exercise[]) => `${exercises.length} ${exercises.length === 1 ? "exercise" : "exercises"} · ${clock(programSeconds(exercises))}`;

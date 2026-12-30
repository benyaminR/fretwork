// The words of a run's end step.
import type { Exercise } from "@fretwork/shared";

/** Whether the end step asks for a count when the time is up: chord changes, and custom exercises with a target (no other kind has one). */
export const hasEndStep = (exercise: Exercise) => exercise.kind === "chordChanges" || exercise.target !== null;

/** "2 short of · target 10", or "Target hit" once the count reaches the target. */
export const targetProgressLine = (count: number, target: number) => (count >= target ? "Target hit" : `${target - count} short of · target ${target}`);

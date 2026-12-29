// The words of a run's end step and summary.
import type { Exercise, HistoryEntry } from "@fretwork/shared";

/** Whether the end step asks for a count when the time is up: chord changes, and custom exercises with a target. */
export const asksCount = (exercise: Exercise) => exercise.kind === "chordChanges" || (exercise.kind === "custom" && exercise.target !== null);

/** "2 short of · target 10", or "Target hit" once the count reaches the target. */
export const targetLine = (count: number, target: number) => (count >= target ? "Target hit" : `${target - count} short of · target ${target}`);

/** "28 / 30 changes", "28 changes" without a target, or Done, Stopped or Skipped. */
export function resultLabel({ status, result, target, unit }: Pick<HistoryEntry, "status" | "result" | "target" | "unit">): string {
  if (status === "stopped") return "Stopped";
  if (status === "skipped") return "Skipped";
  if (result === "done") return "Done";
  return target === null ? `${result} ${unit}` : `${result} / ${target} ${unit}`;
}

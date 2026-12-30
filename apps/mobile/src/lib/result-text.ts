// The words of a saved result, on the summary, in History and in an exercise's past results.
import type { HistoryEntry } from "@fretwork/shared";

/** "28 / 30 changes", "28 changes" without a target, or Done, Stopped or Skipped. */
export function resultLabel({ status, result, target, unit }: Pick<HistoryEntry, "status" | "result" | "target" | "unit">): string {
  if (status === "stopped") return "Stopped";
  if (status === "skipped") return "Skipped";
  if (result === "done") return "Done";
  return target === null ? `${result} ${unit}` : `${result} / ${target} ${unit}`;
}

/** The program it was played in, or "On its own". */
export const programLabel = ({ programName }: Pick<HistoryEntry, "programName">) => programName ?? "On its own";

import { z } from "zod";
import { exerciseKinds } from "./exercises";

export const entryStatuses = ["finished", "skipped", "stopped"] as const;
export type EntryStatus = (typeof entryStatuses)[number];

const wholeResult = "The result is a whole number from 0.";

const status = z.enum(entryStatuses, { error: "The status is finished, skipped or stopped." });
/** A count, or "done" for an exercise without one; null when it wasn't finished. */
const result = z.union([z.int({ error: wholeResult }).min(0, { error: wholeResult }), z.literal("done")], { error: wholeResult }).nullable();

// POST /history: one exercise of a run, finished, skipped or stopped. The backend copies the rest from the exercise.
export const historyEntryRequest = z
  .object({
    exerciseId: z.int({ error: "Say which exercise it was." }),
    /** The program it was played in; null when it ran on its own. */
    programName: z.string().trim().min(1).max(200).nullable(),
    status,
    result,
  })
  .check((context) => {
    const { status, result } = context.value;
    if (status === "finished" && result === null) context.issues.push({ code: "custom", message: "A finished exercise has a result.", input: result, path: ["result"] });
    if (status !== "finished" && result !== null) context.issues.push({ code: "custom", message: "A stopped or skipped exercise has no result.", input: result, path: ["result"] });
  });
export type HistoryEntryRequest = z.infer<typeof historyEntryRequest>;

// The answer to POST /history: an entry of the practice history, which is never changed.
export const historyEntry = z.object({
  id: z.int(),
  playedAt: z.string(),
  /** Null once the exercise is deleted; its name and kind stay. */
  exerciseId: z.int().nullable(),
  exerciseName: z.string(),
  kind: z.enum(exerciseKinds),
  programName: z.string().nullable(),
  status,
  result,
  target: z.int().nullable(),
  unit: z.string().nullable(),
  /** Whether the result reached the target; null without a target or a count. */
  hit: z.boolean().nullable(),
  bpm: z.int(),
  speedPercent: z.int().nullable(),
});
export type HistoryEntry = z.infer<typeof historyEntry>;

// The answer to GET /history: entries, newest first.
export const historyList = z.array(historyEntry);

// GET /history: the whole practice history, newest first, or only one exercise's entries.
export const historyQuery = z.object({
  exerciseId: z
    .string()
    .regex(/^\d+$/, { error: "The exercise id is a whole number." })
    .transform(Number)
    .optional(),
});
export type HistoryQuery = z.infer<typeof historyQuery>;

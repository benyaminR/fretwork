import { describe, expect, it } from "vitest";
import { historyEntry, historyEntryRequest, historyList, historyQuery } from "./history";

const messagesOf = (body: unknown) => historyEntryRequest.safeParse(body).error?.issues.map((issue) => issue.message);

describe("historyEntryRequest", () => {
  it("takes a finished exercise with a count or done, and a stopped or skipped one without a result", () => {
    const counted = { exerciseId: 5, programName: null, status: "finished", result: 8 };
    expect(historyEntryRequest.parse(counted)).toEqual(counted);
    expect(historyEntryRequest.parse({ ...counted, result: 0 })).toEqual({ ...counted, result: 0 });
    expect(historyEntryRequest.parse({ ...counted, result: "done" })).toEqual({ ...counted, result: "done" });
    expect(historyEntryRequest.parse({ ...counted, status: "stopped", result: null })).toEqual({ ...counted, status: "stopped", result: null });
    expect(historyEntryRequest.parse({ ...counted, status: "skipped", result: null, programName: "Morning warm-up" })).toEqual({
      ...counted,
      status: "skipped",
      result: null,
      programName: "Morning warm-up",
    });
  });

  it("refuses a finished exercise without a result, and a stopped or skipped one with one", () => {
    expect(messagesOf({ exerciseId: 5, programName: null, status: "finished", result: null })).toEqual(["A finished exercise has a result."]);
    expect(messagesOf({ exerciseId: 5, programName: null, status: "stopped", result: 3 })).toEqual(["A stopped or skipped exercise has no result."]);
    expect(messagesOf({ exerciseId: 5, programName: null, status: "skipped", result: "done" })).toEqual(["A stopped or skipped exercise has no result."]);
  });

  it("trims the program's name, and refuses an empty or very long one", () => {
    const skipped = { exerciseId: 5, status: "skipped", result: null };
    expect(historyEntryRequest.parse({ ...skipped, programName: "  Morning warm-up " }).programName).toBe("Morning warm-up");
    expect(historyEntryRequest.safeParse({ ...skipped, programName: "  " }).success).toBe(false);
    expect(historyEntryRequest.safeParse({ ...skipped, programName: "x".repeat(200) }).success).toBe(true);
    expect(historyEntryRequest.safeParse({ ...skipped, programName: "x".repeat(201) }).success).toBe(false);
  });

  it("refuses a result that isn't a whole number from 0, an unknown status and a missing exercise", () => {
    expect(messagesOf({ exerciseId: 5, programName: null, status: "finished", result: -1 })).toEqual(["The result is a whole number from 0."]);
    expect(messagesOf({ exerciseId: 5, programName: null, status: "finished", result: 2.5 })).toEqual(["The result is a whole number from 0."]);
    expect(messagesOf({ exerciseId: 5, programName: null, status: "paused", result: null })).toEqual(["The status is finished, skipped or stopped."]);
    expect(messagesOf({ programName: null, status: "stopped", result: null })).toEqual(["Say which exercise it was."]);
  });
});

describe("historyEntry", () => {
  it("is a saved entry with the exercise's name, kind, target and unit copied", () => {
    const entry = {
      id: 1,
      playedAt: "2026-12-29T08:05:00.000Z",
      exerciseId: 5,
      exerciseName: "Chord memory",
      kind: "custom",
      programName: null,
      status: "finished",
      result: 8,
      target: 10,
      unit: "chords",
      hit: false,
      bpm: 60,
      speedPercent: null,
    };
    expect(historyEntry.parse(entry)).toEqual(entry);
    expect(historyEntry.parse({ ...entry, exerciseId: null, result: "done", target: null, unit: null, hit: null })).toEqual({ ...entry, exerciseId: null, result: "done", target: null, unit: null, hit: null });
    expect(historyList.parse([entry, { ...entry, id: 2 }])).toEqual([entry, { ...entry, id: 2 }]);
    expect(historyList.safeParse([{ ...entry, status: "deleted" }]).success).toBe(false);
  });
});

describe("historyQuery", () => {
  it("takes no exercise, or one exercise's id as a number", () => {
    expect(historyQuery.parse({})).toEqual({});
    expect(historyQuery.parse({ exerciseId: "16" })).toEqual({ exerciseId: 16 });
    expect(historyQuery.parse({ exerciseId: "0" })).toEqual({ exerciseId: 0 });
  });

  it("refuses an id that isn't a whole number", () => {
    for (const exerciseId of ["one", "", "1.5", "-1", "2x", "x2"]) {
      expect(historyQuery.safeParse({ exerciseId }).error?.issues.map((issue) => issue.message)).toEqual(["The exercise id is a whole number."]);
    }
  });
});

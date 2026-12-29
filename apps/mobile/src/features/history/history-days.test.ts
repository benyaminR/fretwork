import type { HistoryEntry } from "@fretwork/shared";
import { groupByDay } from "./history-days";

// Every time is on the phone's own clock: local dates, whatever zone the tests run in.
const at = (year: number, month: number, day: number, hours = 0, minutes = 0, seconds = 0, milliseconds = 0) =>
  new Date(year, month - 1, day, hours, minutes, seconds, milliseconds).toISOString();

const now = new Date(2026, 11, 29, 15, 35);

describe("groupByDay", () => {
  const entry = (id: number, playedAt: string) => ({ id, playedAt }) as HistoryEntry;

  it("keeps the entries in their order under one heading per day", () => {
    const entries = [
      entry(9, at(2026, 12, 29, 8, 11)),
      entry(8, at(2026, 12, 29, 0, 0)),
      entry(7, at(2026, 12, 28, 23, 59, 59, 999)),
      entry(6, at(2026, 12, 28, 19, 40)),
      entry(5, at(2026, 12, 26, 8, 3)),
    ];
    expect(groupByDay(entries, now)).toEqual([
      { title: "Today", data: [entries[0], entries[1]] },
      { title: "Yesterday", data: [entries[2], entries[3]] },
      { title: "Sat 26 Dec", data: [entries[4]] },
    ]);
  });

  it("gives nothing for no entries", () => {
    expect(groupByDay([], now)).toEqual([]);
  });
});

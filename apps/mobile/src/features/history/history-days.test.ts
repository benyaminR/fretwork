import type { HistoryEntry } from "@fretwork/shared";
import { byDay, dayLabel, timeLabel } from "./history-days";

// Every time is on the phone's own clock: local dates, whatever zone the tests run in.
const at = (year: number, month: number, day: number, hours = 0, minutes = 0, seconds = 0, milliseconds = 0) =>
  new Date(year, month - 1, day, hours, minutes, seconds, milliseconds).toISOString();

const now = new Date(2026, 11, 29, 15, 35);

describe("dayLabel", () => {
  it("says Today from midnight to the last moment of today", () => {
    expect(dayLabel(at(2026, 12, 29, 0, 0), now)).toBe("Today");
    expect(dayLabel(at(2026, 12, 29, 8, 11), now)).toBe("Today");
    expect(dayLabel(at(2026, 12, 29, 23, 59, 59, 999), now)).toBe("Today");
  });

  it("says Yesterday from yesterday's midnight to the moment before today's", () => {
    expect(dayLabel(at(2026, 12, 28, 23, 59, 59, 999), now)).toBe("Yesterday");
    expect(dayLabel(at(2026, 12, 28, 0, 0), now)).toBe("Yesterday");
  });

  it("names the weekday, day and month before yesterday", () => {
    expect(dayLabel(at(2026, 12, 27, 23, 59, 59, 999), now)).toBe("Sun 27 Dec");
    expect(dayLabel(at(2026, 12, 26, 8, 3), now)).toBe("Sat 26 Dec");
    expect(dayLabel(at(2026, 12, 22, 19, 40), now)).toBe("Tue 22 Dec");
    expect(dayLabel(at(2026, 1, 1, 9, 0), now)).toBe("Thu 1 Jan");
    expect(dayLabel(at(2026, 6, 15, 9, 0), now)).toBe("Mon 15 Jun");
  });

  it("adds the year to a day of another year", () => {
    expect(dayLabel(at(2025, 12, 31, 23, 59), now)).toBe("Wed 31 Dec 2025");
  });

  it("tells today and yesterday apart from the same date in another month or year", () => {
    expect(dayLabel(at(2026, 11, 29, 8, 0), now)).toBe("Sun 29 Nov");
    expect(dayLabel(at(2025, 12, 29, 8, 0), now)).toBe("Mon 29 Dec 2025");
    expect(dayLabel(at(2026, 11, 28, 8, 0), now)).toBe("Sat 28 Nov");
    expect(dayLabel(at(2025, 12, 28, 8, 0), now)).toBe("Sun 28 Dec 2025");
  });

  it("knows yesterday across the start of a month and of a year", () => {
    const newYear = new Date(2027, 0, 1, 0, 0);
    expect(dayLabel(at(2027, 1, 1, 0, 0), newYear)).toBe("Today");
    expect(dayLabel(at(2026, 12, 31, 23, 59, 59, 999), newYear)).toBe("Yesterday");
    expect(dayLabel(at(2026, 12, 30, 23, 59), newYear)).toBe("Wed 30 Dec 2026");
    const firstOfMarch = new Date(2026, 2, 1, 12, 0);
    expect(dayLabel(at(2026, 2, 28, 7, 0), firstOfMarch)).toBe("Yesterday");
    expect(dayLabel(at(2026, 2, 27, 7, 0), firstOfMarch)).toBe("Fri 27 Feb");
  });

  it("says Today and Yesterday by the date, not 24 hours, right after midnight", () => {
    const justAfterMidnight = new Date(2026, 11, 29, 0, 0, 30);
    expect(dayLabel(at(2026, 12, 28, 23, 59), justAfterMidnight)).toBe("Yesterday");
    expect(dayLabel(at(2026, 12, 27, 23, 59), justAfterMidnight)).toBe("Sun 27 Dec");
    const justBeforeMidnight = new Date(2026, 11, 29, 23, 59, 59);
    expect(dayLabel(at(2026, 12, 28, 0, 0, 1), justBeforeMidnight)).toBe("Yesterday");
  });
});

describe("timeLabel", () => {
  it("writes the hour and minutes on the 24-hour clock, two digits each", () => {
    expect(timeLabel(at(2026, 12, 29, 0, 0))).toBe("00:00");
    expect(timeLabel(at(2026, 12, 29, 8, 5, 59))).toBe("08:05");
    expect(timeLabel(at(2026, 12, 29, 19, 50))).toBe("19:50");
    expect(timeLabel(at(2026, 12, 29, 23, 59, 59, 999))).toBe("23:59");
  });
});

describe("byDay", () => {
  const entry = (id: number, playedAt: string) => ({ id, playedAt }) as HistoryEntry;

  it("keeps the entries in their order under one heading per day", () => {
    const entries = [
      entry(9, at(2026, 12, 29, 8, 11)),
      entry(8, at(2026, 12, 29, 0, 0)),
      entry(7, at(2026, 12, 28, 23, 59, 59, 999)),
      entry(6, at(2026, 12, 28, 19, 40)),
      entry(5, at(2026, 12, 26, 8, 3)),
    ];
    expect(byDay(entries, now)).toEqual([
      { title: "Today", data: [entries[0], entries[1]] },
      { title: "Yesterday", data: [entries[2], entries[3]] },
      { title: "Sat 26 Dec", data: [entries[4]] },
    ]);
  });

  it("gives nothing for no entries", () => {
    expect(byDay([], now)).toEqual([]);
  });
});

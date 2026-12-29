// The practice history by day, on the phone's own clock: Today, Yesterday, then "Sat 26 Dec".
import type { HistoryEntry } from "@fretwork/shared";
import { dayLabel } from "../../lib/played-at";

/** The entries, in their order, under one heading per day, as a SectionList takes them. */
export function groupByDay(entries: readonly HistoryEntry[], now: Date): { title: string; data: HistoryEntry[] }[] {
  const days: { title: string; data: HistoryEntry[] }[] = [];
  for (const entry of entries) {
    const title = dayLabel(entry.playedAt, now);
    const last = days.at(-1);
    if (last?.title === title) last.data.push(entry);
    else days.push({ title, data: [entry] });
  }
  return days;
}

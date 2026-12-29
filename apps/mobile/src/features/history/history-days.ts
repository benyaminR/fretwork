// The practice history by day, on the phone's own clock: Today, Yesterday, then "Sat 26 Dec".
import type { HistoryEntry } from "@fretwork/shared";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const isSameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "Today", "Yesterday", "Sat 26 Dec", or "Wed 31 Dec 2025" in another year than `now`'s. */
export function dayLabel(playedAt: string, now: Date): string {
  const day = new Date(playedAt);
  if (isSameDay(day, now)) return "Today";
  if (isSameDay(day, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return "Yesterday";
  const label = `${weekdays[day.getDay()]} ${day.getDate()} ${months[day.getMonth()]}`;
  return day.getFullYear() === now.getFullYear() ? label : `${label} ${day.getFullYear()}`;
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** "08:05", on the 24-hour clock. */
export function timeLabel(playedAt: string): string {
  const time = new Date(playedAt);
  return `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`;
}

/** The entries, in their order, under one heading per day, as a SectionList takes them. */
export function byDay(entries: readonly HistoryEntry[], now: Date): { title: string; data: HistoryEntry[] }[] {
  const days: { title: string; data: HistoryEntry[] }[] = [];
  for (const entry of entries) {
    const title = dayLabel(entry.playedAt, now);
    const last = days.at(-1);
    if (last?.title === title) last.data.push(entry);
    else days.push({ title, data: [entry] });
  }
  return days;
}

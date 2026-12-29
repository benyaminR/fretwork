// The time left or the length of a run, as a clock shows it.

/** "1:00": minutes and two-digit seconds. */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

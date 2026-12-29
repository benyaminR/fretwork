// The words and numbers an exercise is shown with, on its tile and its screen.
import { chordChangesName, playAlongBpm, playAlongSeconds, scaleName, songs, type Exercise, type ExerciseKind } from "@fretwork/shared";

/** "1:00": minutes and two-digit seconds. */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** "1:00 · 60 BPM", or "4:18 · 100% · 87 BPM" for a play-along. */
export function settingsLine(exercise: Exercise): string {
  if (exercise.kind !== "playAlong") return `${clock(exercise.durationSeconds)} · ${exercise.bpm} BPM`;
  const song = songs[exercise.songId];
  return `${clock(playAlongSeconds(song, exercise.speedPercent))} · ${exercise.speedPercent}% · ${playAlongBpm(song, exercise.speedPercent)} BPM`;
}

/** "≥ 30 changes", or nothing without a target. */
export const targetLine = (exercise: Exercise) => (exercise.target === null ? undefined : `≥ ${exercise.target} ${exercise.unit}`);

/** The grid of settings on the exercise screen, as label and value. */
export function exerciseFacts(exercise: Exercise): [string, string][] {
  const facts: [string, string][] = [];
  if (exercise.kind === "playAlong") {
    const song = songs[exercise.songId];
    facts.push(["Time", `${clock(playAlongSeconds(song, exercise.speedPercent))} (song)`], ["Tempo", `${playAlongBpm(song, exercise.speedPercent)} BPM · ${exercise.speedPercent}%`]);
  } else {
    facts.push(["Time", clock(exercise.durationSeconds)], ["Tempo", `${exercise.bpm} BPM`]);
  }
  facts.push(["Click", exercise.metronomeOn ? "On at start" : "Off at start"]);
  if (exercise.kind === "chordChanges") facts.push(["Mic", exercise.detectionOn ? "Counts changes" : "Off"]);
  if (exercise.kind === "scale") facts.push(["Mic", exercise.detectionOn ? "Checks notes" : "Off"]);
  facts.push(["Target", targetLine(exercise) ?? "None · done"]);
  return facts;
}

/** Chord changes and scales show their name on the tile only when it says more than the chords or the scale. */
export function hasOwnName(exercise: Exercise): boolean {
  if (exercise.kind === "chordChanges") return exercise.name !== chordChangesName(exercise.chordA, exercise.chordB);
  if (exercise.kind === "scale") return exercise.name.toLowerCase() !== scaleName(exercise.root, exercise.scaleType).toLowerCase();
  return false;
}

/** The title of the editor for a new exercise of a kind, and of the buttons that open it. */
export const newExerciseTitles: Record<ExerciseKind, string> = {
  chordChanges: "New chord changes",
  scale: "New scale",
  playAlong: "New play-along",
  custom: "New custom exercise",
};

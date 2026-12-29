// The editor's draft: every field of every kind, so that the kind of a new exercise can change, and the request it
// sends, with only the fields of its kind.
import { chordChangesName, exerciseLimits, scaleName, songs, type ChordName, type Exercise, type ExerciseKind, type ExerciseRequest, type NoteName, type ScaleType, type SongId } from "@fretwork/shared";

export interface ExerciseDraft {
  kind: ExerciseKind;
  name: string;
  durationSeconds: number;
  bpm: number;
  metronomeOn: boolean;
  detectionOn: boolean;
  target: number | null;
  /** A custom target's unit; chord changes always count changes. */
  unit: string;
  chordA: ChordName;
  chordB: ChordName;
  root: NoteName;
  scaleType: ScaleType;
  songId: SongId;
  speedPercent: number;
  note: string;
}

const base: Omit<ExerciseDraft, "kind"> = {
  name: "",
  durationSeconds: 60,
  bpm: 60,
  metronomeOn: true,
  detectionOn: true,
  target: null,
  unit: "",
  chordA: "G",
  chordB: "C",
  root: "A",
  scaleType: "minorPentatonic",
  songId: "wonderwall",
  speedPercent: 100,
  note: "",
};

/** The target a chord-change or custom exercise starts with when its Target switch is turned on. */
export const startingTarget = (kind: ExerciseKind) => (kind === "chordChanges" ? 30 : 10);

const kindDefaults: Record<ExerciseKind, Partial<ExerciseDraft>> = {
  chordChanges: { target: startingTarget("chordChanges"), unit: "changes" },
  scale: { durationSeconds: 120 },
  playAlong: { metronomeOn: false },
  custom: { durationSeconds: 120 },
};

export const newDraft = (kind: ExerciseKind): ExerciseDraft => ({ ...base, ...kindDefaults[kind], kind });

/** A saved exercise as a draft: its own fields over the defaults of its kind. */
export const draftOf = (exercise: Exercise): ExerciseDraft => ({ ...newDraft(exercise.kind), ...exercise, unit: exercise.unit ?? "" });

/** The name an exercise gets when none is typed: its chords, its scale or its song. */
export function autoName(draft: ExerciseDraft): string {
  if (draft.kind === "chordChanges") return chordChangesName(draft.chordA, draft.chordB);
  if (draft.kind === "scale") return scaleName(draft.root, draft.scaleType);
  if (draft.kind === "playAlong") return songs[draft.songId].title;
  return "";
}

export function requestOf(draft: ExerciseDraft): ExerciseRequest {
  const name = draft.name.trim() || autoName(draft);
  const { durationSeconds, bpm, metronomeOn, detectionOn, target } = draft;
  switch (draft.kind) {
    case "chordChanges":
      return { kind: "chordChanges", name, durationSeconds, bpm, metronomeOn, detectionOn, target, chordA: draft.chordA, chordB: draft.chordB };
    case "scale":
      return { kind: "scale", name, durationSeconds, bpm, metronomeOn, detectionOn, root: draft.root, scaleType: draft.scaleType };
    case "playAlong":
      return { kind: "playAlong", name, metronomeOn, songId: draft.songId, speedPercent: draft.speedPercent };
    case "custom":
      return { kind: "custom", name, durationSeconds, bpm, metronomeOn, target, unit: target === null ? null : draft.unit.trim(), note: draft.note };
  }
}

type Limit = (typeof exerciseLimits)[keyof typeof exerciseLimits];

/** One step up (1) or down (-1), kept inside the limit. */
export const stepped = (value: number, direction: 1 | -1, { min, max, step }: Limit) => Math.min(max, Math.max(min, value + direction * step));

import { z } from "zod";
import { chordNames, noteNames, playAlongBpm, playAlongSeconds, scaleTypes, songIds, songs } from "./music";

export const exerciseKinds = ["chordChanges", "scale", "playAlong", "custom"] as const;
export type ExerciseKind = (typeof exerciseKinds)[number];

export const exerciseKindNames: Record<ExerciseKind, string> = { chordChanges: "Chord changes", scale: "Scales", playAlong: "Play-along", custom: "Custom" };

/** The limits of a duration, a tempo and a play-along's speed, and the step the editor takes between them. */
export const exerciseLimits = {
  bpm: { min: 30, max: 250, step: 1 },
  durationSeconds: { min: 15, max: 3600, step: 15 },
  speedPercent: { min: 50, max: 100, step: 5 },
};

const giveName = "Give the exercise a name.";
const tempoRange = "Tempo is 30 to 250 BPM.";
const durationRange = "Duration is 0:15 to 60:00.";
const speedRange = "Speed is 50 to 100 % in steps of 5.";
const wholeTarget = "The target is a whole number above 0.";

const name = z.string({ error: giveName }).trim().min(1, { error: giveName }).max(200, { error: "Keep the name to 200 characters." });
const durationSeconds = z.int({ error: durationRange }).min(exerciseLimits.durationSeconds.min, { error: durationRange }).max(exerciseLimits.durationSeconds.max, { error: durationRange });
const bpm = z.int({ error: tempoRange }).min(exerciseLimits.bpm.min, { error: tempoRange }).max(exerciseLimits.bpm.max, { error: tempoRange });
const metronomeOn = z.boolean();
const detectionOn = z.boolean();
const target = z.int({ error: wholeTarget }).min(1, { error: wholeTarget }).nullable();
const noTarget = z.null({ error: "Scales and play-along have no target." }).optional();
const chord = z.enum(chordNames, { error: "Pick a built-in chord." });
const root = z.enum(noteNames, { error: "Pick a root note." });
const scaleType = z.enum(scaleTypes, { error: "Pick a scale type." });
const songId = z.enum(songIds, { error: "Pick one of the songs." });
const speedPercent = z.int({ error: speedRange }).min(exerciseLimits.speedPercent.min, { error: speedRange }).max(exerciseLimits.speedPercent.max, { error: speedRange }).multipleOf(exerciseLimits.speedPercent.step, { error: speedRange });
const unit = z.string().trim().max(40, { error: "Keep the unit to 40 characters." }).nullable();
const note = z.string().max(2000, { error: "Keep the note to 2000 characters." });

const chordChangesShape = { kind: z.literal("chordChanges"), name, durationSeconds, bpm, metronomeOn, detectionOn, target, chordA: chord, chordB: chord };
const scaleShape = { kind: z.literal("scale"), name, durationSeconds, bpm, metronomeOn, detectionOn, root, scaleType };
const playAlongShape = { kind: z.literal("playAlong"), name, metronomeOn, songId, speedPercent };
const customShape = { kind: z.literal("custom"), name, durationSeconds, bpm, metronomeOn, target, unit, note };

// POST /exercises and PUT /exercises/:id. Play-along takes its length and tempo from its song and speed.
export const exerciseRequest = z.discriminatedUnion(
  "kind",
  [
    z
      .object({ ...chordChangesShape, unit: z.literal("changes", { error: "Chord changes count in changes." }).optional() })
      .refine((body) => body.chordA !== body.chordB, { error: "Pick two different chords.", path: ["chordB"] }),
    z.object({ ...scaleShape, target: noTarget }),
    z.object({ ...playAlongShape, target: noTarget }),
    z.object(customShape).refine((body) => body.target === null || !!body.unit, { error: "Say what the target counts, such as reps.", path: ["unit"] }),
  ],
  { error: "Pick what kind of exercise it is." },
);
export type ExerciseRequest = z.infer<typeof exerciseRequest>;

const id = z.int();

// GET /exercises/:id, and the answer to POST and PUT: every field of its kind, with `target` and `unit` on each.
export const exercise = z.discriminatedUnion("kind", [
  z.object({ id, ...chordChangesShape, unit: z.literal("changes") }),
  z.object({ id, ...scaleShape, target: z.null(), unit: z.null() }),
  z.object({ id, ...playAlongShape, target: z.null(), unit: z.null() }),
  z.object({ id, ...customShape }),
]);
export type Exercise = z.infer<typeof exercise>;

// GET /exercises: the library, oldest first.
export const exerciseList = z.array(exercise);

/** The tempo and length of a run: a play-along's come from its song at its speed. */
export function runTiming(exercise: Exercise): { bpm: number; durationSeconds: number } {
  if (exercise.kind !== "playAlong") return { bpm: exercise.bpm, durationSeconds: exercise.durationSeconds };
  const song = songs[exercise.songId];
  return { bpm: playAlongBpm(song, exercise.speedPercent), durationSeconds: playAlongSeconds(song, exercise.speedPercent) };
}

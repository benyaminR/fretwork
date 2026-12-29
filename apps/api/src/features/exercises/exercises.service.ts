import { chordChangesName, exercise, type Exercise, type ExerciseRequest } from "@fretwork/shared";
import { exercisesRepository, type ExerciseRow, type NewExerciseRow } from "./exercises.repository";

/** The database the repository opens on: the layer rules keep the service from importing it. */
type Database = Parameters<typeof exercisesRepository>[0];

type ExerciseValues = Omit<NewExerciseRow, "id" | "accountId">;

/** The 16 exercises every new account gets as its own copies; after that they are ordinary exercises. */
export const readyMadeExercises: ExerciseRequest[] = [
  ...(
    [
      ["G", "C"],
      ["G", "D"],
      ["C", "D"],
      ["Em", "G"],
      ["Am", "C"],
    ] as const
  ).map(([chordA, chordB]): ExerciseRequest => ({ kind: "chordChanges", name: chordChangesName(chordA, chordB), durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, chordA, chordB })),
  ...(
    [
      ["A minor pentatonic", "A", "minorPentatonic"],
      ["E minor pentatonic", "E", "minorPentatonic"],
      ["A blues", "A", "blues"],
      ["G major", "G", "major"],
      ["C major", "C", "major"],
    ] as const
  ).map(([name, root, scaleType]): ExerciseRequest => ({ kind: "scale", name, durationSeconds: 120, bpm: 60, metronomeOn: true, detectionOn: true, root, scaleType })),
  { kind: "playAlong", name: "Wonderwall", metronomeOn: false, songId: "wonderwall", speedPercent: 100 },
  { kind: "playAlong", name: "Knockin' on Heaven's Door", metronomeOn: false, songId: "knockin", speedPercent: 100 },
  { kind: "playAlong", name: "Stand By Me", metronomeOn: false, songId: "standByMe", speedPercent: 100 },
  { kind: "custom", name: "Chromatic warm-up", durationSeconds: 120, bpm: 60, metronomeOn: true, target: null, unit: null, note: "Frets 1-2-3-4 on every string, up and back down. One note per click." },
  { kind: "custom", name: "Strumming D-DU-UDU", durationSeconds: 120, bpm: 80, metronomeOn: true, target: null, unit: null, note: "Hold a G chord and keep the pattern D-DU-UDU going without stopping." },
  { kind: "custom", name: "Chord memory", durationSeconds: 120, bpm: 60, metronomeOn: true, target: 10, unit: "chords", note: "Name a chord out loud, then play it without looking. Count the clean ones." },
];

const none = { durationSeconds: null, bpm: null, detectionOn: null, target: null, unit: null, chordA: null, chordB: null, root: null, scaleType: null, songId: null, speedPercent: null, note: null };

/** The columns of an exercise: those of its kind, and null for the others. */
function valuesOf(body: ExerciseRequest): ExerciseValues {
  switch (body.kind) {
    case "chordChanges":
      return { ...none, ...body, unit: "changes" };
    case "scale":
    case "playAlong":
      return { ...none, ...body, target: null };
    case "custom":
      return { ...none, ...body, unit: body.target === null ? null : body.unit };
  }
}

/** The shared schema keeps the fields of the row's kind and drops the rest. */
const exerciseOf = (row: ExerciseRow): Exercise => exercise.parse(row);

/** The library: every exercise belongs to one account and is only ever seen through it. */
export function exercisesService(database: Database) {
  const repository = exercisesRepository(database);
  return {
    list: (accountId: number) => repository.listOfAccount(accountId).map(exerciseOf),

    find(accountId: number, id: number): Exercise | undefined {
      const row = repository.findOfAccount(accountId, id);
      return row && exerciseOf(row);
    },

    create: (accountId: number, body: ExerciseRequest) => exerciseOf(repository.insert([{ ...valuesOf(body), accountId }])[0]!),

    update(accountId: number, id: number, body: ExerciseRequest): Exercise | undefined {
      const row = repository.updateOfAccount(accountId, id, valuesOf(body));
      return row && exerciseOf(row);
    },

    /** Whether there was such an exercise to delete. */
    remove: (accountId: number, id: number) => repository.deleteOfAccount(accountId, id),

    addReadyMade(accountId: number) {
      repository.insert(readyMadeExercises.map((body) => ({ ...valuesOf(body), accountId })));
    },
  };
}

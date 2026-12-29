import { historyEntry, playAlongBpm, songs, type Exercise, type HistoryEntry, type HistoryEntryRequest } from "@fretwork/shared";
import { exercisesService } from "../exercises/exercises.service";
import { historyRepository, type HistoryEntryRow } from "./history.repository";

/** The database the repository opens on: the layer rules keep the service from importing it. */
type Database = Parameters<typeof historyRepository>[0];

/** A count hits the target when it is at least the target; without a target or a count there is no hit. */
const isHit = (result: HistoryEntryRequest["result"], target: number | null) => (typeof result === "number" && target !== null ? result >= target : null);

/** The clicks per minute of a run: a play-along's come from its song and speed. */
const tempoOf = (exercise: Exercise) => (exercise.kind === "playAlong" ? playAlongBpm(songs[exercise.songId], exercise.speedPercent) : exercise.bpm);

/** A finished entry without a count is "done"; the shared schema drops the account. */
const entryOf = (row: HistoryEntryRow): HistoryEntry => historyEntry.parse({ ...row, result: row.status === "finished" && row.result === null ? "done" : row.result });

/** The practice history: each entry belongs to one account and copies what it needs from its exercise. */
export function historyService(database: Database) {
  const repository = historyRepository(database);
  const exercises = exercisesService(database);
  return {
    /** The saved entry, or undefined when the exercise isn't in the account's library. */
    add(accountId: number, body: HistoryEntryRequest): HistoryEntry | undefined {
      const exercise = exercises.find(accountId, body.exerciseId);
      if (!exercise) return undefined;
      return entryOf(
        repository.insert({
          accountId,
          playedAt: new Date().toISOString(),
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          kind: exercise.kind,
          programName: body.programName,
          status: body.status,
          result: body.result === "done" ? null : body.result,
          target: exercise.target,
          unit: exercise.unit,
          hit: isHit(body.result, exercise.target),
          bpm: tempoOf(exercise),
          speedPercent: exercise.kind === "playAlong" ? exercise.speedPercent : null,
        }),
      );
    },
  };
}

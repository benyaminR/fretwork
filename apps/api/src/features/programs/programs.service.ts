import type { Program, ProgramRequest } from "@fretwork/shared";
import { exercisesService } from "../exercises/exercises.service";
import { programsRepository } from "./programs.repository";

/** The database the repository opens on: the layer rules keep the service from importing it. */
type Database = Parameters<typeof programsRepository>[0];

/** What a program can't be saved with: an exercise that isn't in the account's library. */
export const notInLibrary = "notInLibrary";

/** The programs: each belongs to one account and lists exercises of its library only. */
export function programsService(database: Database) {
  const repository = programsRepository(database);
  const exercises = exercisesService(database);
  const isInLibrary = (accountId: number, exerciseIds: number[]) => {
    const library = new Set(exercises.list(accountId).map((exercise) => exercise.id));
    return exerciseIds.every((id) => library.has(id));
  };
  return {
    list: (accountId: number): Program[] => repository.listOfAccount(accountId),
    find: (accountId: number, id: number): Program | undefined => repository.findOfAccount(accountId, id),
    create(accountId: number, body: ProgramRequest): Program | typeof notInLibrary {
      if (!isInLibrary(accountId, body.exerciseIds)) return notInLibrary;
      return repository.insert(accountId, body.name, body.exerciseIds);
    },
    /** The saved program, or undefined when the account has no such program. */
    update(accountId: number, id: number, body: ProgramRequest): Program | undefined | typeof notInLibrary {
      if (!isInLibrary(accountId, body.exerciseIds)) return notInLibrary;
      return repository.updateOfAccount(accountId, id, body.name, body.exerciseIds);
    },
    /** Whether there was such a program to delete. Its exercises stay in the library. */
    remove: (accountId: number, id: number) => repository.deleteOfAccount(accountId, id),
  };
}

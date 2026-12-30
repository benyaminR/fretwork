import { and, asc, eq, inArray } from "drizzle-orm";
import type { Database } from "../../database/database";
import { programItems, programs } from "../../database/schema";

/** A program with the ids of its exercises in order. */
export interface ProgramRow {
  id: number;
  name: string;
  exerciseIds: number[];
}

/** Every query of the programs, each scoped to one account. */
export function programsRepository(database: Database) {
  const ofAccount = (accountId: number, id: number) => and(eq(programs.accountId, accountId), eq(programs.id, id));

  const withItems = (rows: { id: number; name: string }[]): ProgramRow[] => {
    const items = rows.length
      ? database
          .select()
          .from(programItems)
          .where(
            inArray(
              programItems.programId,
              rows.map((row) => row.id),
            ),
          )
          .orderBy(asc(programItems.position), asc(programItems.id))
          .all()
      : [];
    return rows.map(({ id, name }) => ({ id, name, exerciseIds: items.filter((item) => item.programId === id).map((item) => item.exerciseId) }));
  };

  const insertItems = (programId: number, exerciseIds: number[]) => {
    if (exerciseIds.length) database.insert(programItems).values(exerciseIds.map((exerciseId, position) => ({ programId, exerciseId, position }))).run();
  };

  const columns = { id: programs.id, name: programs.name };

  return {
    listOfAccount: (accountId: number) => withItems(database.select(columns).from(programs).where(eq(programs.accountId, accountId)).orderBy(asc(programs.id)).all()),
    findOfAccount(accountId: number, id: number): ProgramRow | undefined {
      const row = database.select(columns).from(programs).where(ofAccount(accountId, id)).get();
      return row && withItems([row])[0];
    },
    insert: (accountId: number, name: string, exerciseIds: number[]): ProgramRow =>
      database.transaction(() => {
        const row = database.insert(programs).values({ accountId, name }).returning(columns).get();
        insertItems(row.id, exerciseIds);
        return { ...row, exerciseIds };
      }),
    /** Renames the program and replaces its items; undefined when the account has no such program. */
    updateOfAccount: (accountId: number, id: number, name: string, exerciseIds: number[]): ProgramRow | undefined =>
      database.transaction(() => {
        const row = database.update(programs).set({ name }).where(ofAccount(accountId, id)).returning(columns).get();
        if (!row) return undefined;
        database.delete(programItems).where(eq(programItems.programId, id)).run();
        insertItems(id, exerciseIds);
        return { ...row, exerciseIds };
      }),
    deleteOfAccount: (accountId: number, id: number): boolean => database.delete(programs).where(ofAccount(accountId, id)).run().changes > 0,
  };
}

import { and, asc, eq } from "drizzle-orm";
import type { Database } from "../../database/database";
import { exercises } from "../../database/schema";

export type ExerciseRow = typeof exercises.$inferSelect;
export type NewExerciseRow = typeof exercises.$inferInsert;

/** Every query of the exercises, each scoped to one account. */
export function exercisesRepository(database: Database) {
  const ofAccount = (accountId: number, id: number) => and(eq(exercises.accountId, accountId), eq(exercises.id, id));
  return {
    listOfAccount: (accountId: number): ExerciseRow[] => database.select().from(exercises).where(eq(exercises.accountId, accountId)).orderBy(asc(exercises.id)).all(),
    findOfAccount: (accountId: number, id: number): ExerciseRow | undefined => database.select().from(exercises).where(ofAccount(accountId, id)).get(),
    insert: (rows: NewExerciseRow[]): ExerciseRow[] => database.insert(exercises).values(rows).returning().all(),
    updateOfAccount: (accountId: number, id: number, row: Omit<NewExerciseRow, "id" | "accountId">): ExerciseRow | undefined =>
      database.update(exercises).set(row).where(ofAccount(accountId, id)).returning().get(),
    deleteOfAccount: (accountId: number, id: number): boolean => database.delete(exercises).where(ofAccount(accountId, id)).run().changes > 0,
  };
}

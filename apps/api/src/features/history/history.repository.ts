import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../../database/database";
import { historyEntries } from "../../database/schema";

export type HistoryEntryRow = typeof historyEntries.$inferSelect;
export type NewHistoryEntryRow = typeof historyEntries.$inferInsert;

/** Every query of the practice history. Entries are only ever added. */
export function historyRepository(database: Database) {
  return {
    /** Newest first; only one exercise's entries when it is given. */
    listOfAccount: (accountId: number, exerciseId?: number): HistoryEntryRow[] =>
      database
        .select()
        .from(historyEntries)
        .where(and(eq(historyEntries.accountId, accountId), exerciseId === undefined ? undefined : eq(historyEntries.exerciseId, exerciseId)))
        .orderBy(desc(historyEntries.playedAt), desc(historyEntries.id))
        .all(),
    insert: (row: NewHistoryEntryRow): HistoryEntryRow => database.insert(historyEntries).values(row).returning().get(),
  };
}

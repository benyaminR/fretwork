import type { Database } from "../../database/database";
import { historyEntries } from "../../database/schema";

export type HistoryEntryRow = typeof historyEntries.$inferSelect;
export type NewHistoryEntryRow = typeof historyEntries.$inferInsert;

/** Every query of the practice history. Entries are only ever added. */
export function historyRepository(database: Database) {
  return {
    insert: (row: NewHistoryEntryRow): HistoryEntryRow => database.insert(historyEntries).values(row).returning().get(),
  };
}

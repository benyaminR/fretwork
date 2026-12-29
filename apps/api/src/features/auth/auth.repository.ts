import { eq } from "drizzle-orm";
import type { Database } from "../../database/database";
import { accounts, sessions } from "../../database/schema";

export type AccountRow = typeof accounts.$inferSelect;
export type NewAccountRow = typeof accounts.$inferInsert;

/** Every query of accounts and sessions. */
export function authRepository(database: Database) {
  return {
    findAccountByEmail: (email: string): AccountRow | undefined => database.select().from(accounts).where(eq(accounts.email, email)).get(),
    insertAccount: (account: NewAccountRow): AccountRow => database.insert(accounts).values(account).returning().get(),
    insertSession: (tokenHash: string, accountId: number) => {
      database.insert(sessions).values({ tokenHash, accountId }).run();
    },
    findAccountOfSession: (tokenHash: string): AccountRow | undefined =>
      database.select({ account: accounts }).from(sessions).innerJoin(accounts, eq(sessions.accountId, accounts.id)).where(eq(sessions.tokenHash, tokenHash)).get()?.account,
    deleteSession: (tokenHash: string) => {
      database.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
    },
  };
}

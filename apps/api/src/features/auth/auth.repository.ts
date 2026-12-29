import { eq } from "drizzle-orm";
import type { Database } from "../../database/database";
import { sessions, users } from "../../database/schema";

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

/** Every query of accounts and sessions. */
export function authRepository(database: Database) {
  return {
    findUserByEmail: (email: string): User | undefined => database.select().from(users).where(eq(users.email, email)).get(),
    insertUser: (user: NewUser): User => database.insert(users).values(user).returning().get(),
    insertSession: (token: string, userId: number) => {
      database.insert(sessions).values({ token, userId }).run();
    },
    findUserOfSession: (token: string): User | undefined =>
      database.select({ user: users }).from(sessions).innerJoin(users, eq(sessions.userId, users.id)).where(eq(sessions.token, token)).get()?.user,
    deleteSession: (token: string) => {
      database.delete(sessions).where(eq(sessions.token, token)).run();
    },
  };
}

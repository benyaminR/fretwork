// The tables, in Drizzle's words. After each change: `npm run migration -w apps/api`, and commit the migration.
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** One account: its email, lower-cased, and its password as a salted scrypt hash. */
export const accounts = sqliteTable("accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  passwordSalt: text("password_salt").notNull(),
  passwordHash: text("password_hash").notNull(),
});

/** A signed-in device, kept as the SHA-256 of its token: it lasts until Sign out deletes it. */
export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
});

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

/**
 * One exercise of an account's library. Fields of another kind are null: play-along has no duration or tempo of its
 * own, only chord changes and scales have detection, and scales and play-along have no target or unit.
 */
export const exercises = sqliteTable("exercises", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["chordChanges", "scale", "playAlong", "custom"] }).notNull(),
  name: text("name").notNull(),
  durationSeconds: integer("duration_seconds"),
  bpm: integer("bpm"),
  metronomeOn: integer("metronome_on", { mode: "boolean" }).notNull(),
  detectionOn: integer("detection_on", { mode: "boolean" }),
  target: integer("target"),
  unit: text("unit"),
  chordA: text("chord_a"),
  chordB: text("chord_b"),
  root: text("root"),
  scaleType: text("scale_type"),
  songId: text("song_id"),
  speedPercent: integer("speed_percent"),
  note: text("note"),
});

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

/**
 * One entry of an account's practice history: never changed. The exercise's name, kind, target and unit are copied,
 * so that the entry stays when the exercise is deleted (its id then turns null). A finished entry without a result
 * is "done".
 */
export const historyEntries = sqliteTable("history_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  playedAt: text("played_at").notNull(),
  exerciseId: integer("exercise_id").references(() => exercises.id, { onDelete: "set null" }),
  exerciseName: text("exercise_name").notNull(),
  kind: text("kind", { enum: ["chordChanges", "scale", "playAlong", "custom"] }).notNull(),
  programName: text("program_name"),
  status: text("status", { enum: ["finished", "skipped", "stopped"] }).notNull(),
  result: integer("result"),
  target: integer("target"),
  unit: text("unit"),
  hit: integer("hit", { mode: "boolean" }),
  bpm: integer("bpm").notNull(),
  speedPercent: integer("speed_percent"),
});

/** A named, ordered list of exercises of one account's library. */
export const programs = sqliteTable("programs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});

/** One exercise of a program at its place; the same exercise may come more than once. Deleting the exercise deletes its items. */
export const programItems = sqliteTable("program_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  programId: integer("program_id")
    .notNull()
    .references(() => programs.id, { onDelete: "cascade" }),
  exerciseId: integer("exercise_id")
    .notNull()
    .references(() => exercises.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
});

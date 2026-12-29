import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";

const countAppliedMigrations = (database: ReturnType<typeof openDatabase>) =>
  (database.$client.prepare("SELECT count(*) AS count FROM __drizzle_migrations").get() as { count: number }).count;

describe("openDatabase", () => {
  const folders: string[] = [];
  afterEach(() => folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true })));

  it("runs the migrations in an in-memory database", () => {
    const database = openDatabase(":memory:");
    expect(countAppliedMigrations(database)).toBeGreaterThan(0);
    database.$client.close();
  });

  it("runs only the missing migrations when a file is opened again", () => {
    const folder = mkdtempSync(join(tmpdir(), "fretwork-"));
    folders.push(folder);
    const file = join(folder, "test.db");
    const first = openDatabase(file);
    const count = countAppliedMigrations(first);
    first.$client.close();
    const second = openDatabase(file);
    expect(countAppliedMigrations(second)).toBe(count);
    second.$client.close();
  });
});

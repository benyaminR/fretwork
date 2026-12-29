import { describe, expect, it } from "vitest";
import { readEnvironment } from "./environment";

describe("readEnvironment", () => {
  it("takes PORT and DATABASE_FILE", () => {
    expect(readEnvironment({ PORT: "4321", DATABASE_FILE: "other.db" })).toEqual({ port: 4321, databaseFile: "other.db" });
  });

  it("falls back to port 3000 and fretwork.db when they are missing", () => {
    expect(readEnvironment({})).toEqual({ port: 3000, databaseFile: "fretwork.db" });
  });

  it("treats an empty value, as a copied .env.example leaves it, as missing", () => {
    expect(readEnvironment({ PORT: "", DATABASE_FILE: "" })).toEqual({ port: 3000, databaseFile: "fretwork.db" });
  });
});

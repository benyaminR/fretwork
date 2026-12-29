import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app";
import { openDatabase } from "../../database/database";

// The ready-made exercises of the first account: 1 is G ↔ C (target 30 changes), 11 Wonderwall, 14 Chromatic warm-up
// (no target) and 16 Chord memory (target 10 chords).
describe("history routes", () => {
  let app: FastifyInstance;
  beforeEach(() => {
    app = buildApp({ database: openDatabase(":memory:") });
  });
  afterEach(async () => {
    vi.useRealTimers();
    await app.close();
  });

  const signUp = async (email = "ana@example.com") => (await app.inject({ method: "POST", url: "/auth/sign-up", payload: { email, password: "fretwork123" } })).json().token as string;
  const send = (token: string | undefined, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: object) =>
    app.inject({ method, url, payload, headers: token === undefined ? {} : { authorization: `Bearer ${token}` } });
  const save = (token: string, payload: object) => send(token, "POST", "/history", payload);

  it("saves a finished exercise with its name, kind, target, unit and tempo copied, and when it was played", async () => {
    const token = await signUp();
    const response = await save(token, { exerciseId: 16, programName: null, status: "finished", result: 8 });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: 1,
      playedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      exerciseId: 16,
      exerciseName: "Chord memory",
      kind: "custom",
      programName: null,
      status: "finished",
      result: 8,
      target: 10,
      unit: "chords",
      hit: false,
      bpm: 60,
      speedPercent: null,
    });
  });

  it("counts the target as hit when the result reaches it, and above it", async () => {
    const token = await signUp();
    expect((await save(token, { exerciseId: 16, programName: null, status: "finished", result: 9 })).json().hit).toBe(false);
    expect((await save(token, { exerciseId: 16, programName: null, status: "finished", result: 10 })).json().hit).toBe(true);
    expect((await save(token, { exerciseId: 16, programName: null, status: "finished", result: 11 })).json().hit).toBe(true);
  });

  it("saves done, without a hit, for an exercise without a target", async () => {
    const token = await signUp();
    const entry = (await save(token, { exerciseId: 14, programName: null, status: "finished", result: "done" })).json();
    expect(entry).toMatchObject({ exerciseName: "Chromatic warm-up", result: "done", target: null, unit: null, hit: null });
  });

  it("saves a count without a hit when the exercise has no target", async () => {
    const token = await signUp();
    await send(token, "PUT", "/exercises/1", { kind: "chordChanges", name: "G ↔ C", durationSeconds: 60, bpm: 72, metronomeOn: true, detectionOn: true, target: null, chordA: "G", chordB: "C" });
    const entry = (await save(token, { exerciseId: 1, programName: null, status: "finished", result: 24 })).json();
    expect(entry).toMatchObject({ kind: "chordChanges", result: 24, target: null, unit: "changes", hit: null, bpm: 72 });
  });

  it("saves a stopped exercise with no result and no hit, keeping its target", async () => {
    const token = await signUp();
    const entry = (await save(token, { exerciseId: 1, programName: null, status: "stopped", result: null })).json();
    expect(entry).toMatchObject({ exerciseId: 1, exerciseName: "G ↔ C", kind: "chordChanges", status: "stopped", result: null, target: 30, unit: "changes", hit: null, bpm: 60 });
  });

  it("keeps the program's name, and a play-along's tempo and speed from its song", async () => {
    const token = await signUp();
    await send(token, "PUT", "/exercises/11", { kind: "playAlong", name: "Wonderwall", metronomeOn: false, songId: "wonderwall", speedPercent: 80 });
    const entry = (await save(token, { exerciseId: 11, programName: "Morning warm-up", status: "finished", result: "done" })).json();
    expect(entry).toMatchObject({ kind: "playAlong", programName: "Morning warm-up", bpm: 70, speedPercent: 80, target: null, hit: null });
  });

  it("saves each entry for its own account only", async () => {
    const ana = await signUp("ana@example.com");
    const bo = await signUp("bo@example.com");
    expect((await save(bo, { exerciseId: 16, programName: null, status: "finished", result: 3 })).statusCode).toBe(404);
    expect((await save(bo, { exerciseId: 16, programName: null, status: "finished", result: 3 })).json()).toEqual({ message: "That exercise isn't in your library." });
    const entry = (await save(bo, { exerciseId: 32, programName: null, status: "finished", result: 3 })).json();
    expect(entry).toMatchObject({ exerciseId: 32, exerciseName: "Chord memory" });
    expect((await save(ana, { exerciseId: 16, programName: null, status: "finished", result: 3 })).statusCode).toBe(201);
  });

  it("refuses a body that doesn't fit, with the words to show", async () => {
    const token = await signUp();
    const response = await save(token, { exerciseId: 16, programName: null, status: "stopped", result: 4 });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ message: "A stopped or skipped exercise has no result." });
    expect((await send(token, "POST", "/history")).json()).toEqual({ message: "Say which exercise it was." });
  });

  describe("GET /history", () => {
    const list = (token: string | undefined, url = "/history") => send(token, "GET", url);

    it("lists the account's entries, newest first", async () => {
      const token = await signUp();
      await save(token, { exerciseId: 1, programName: "Morning warm-up", status: "finished", result: 34 });
      await save(token, { exerciseId: 14, programName: null, status: "finished", result: "done" });
      await save(token, { exerciseId: 16, programName: null, status: "skipped", result: null });
      const response = await list(token);
      expect(response.statusCode).toBe(200);
      const entries = response.json() as { id: number; exerciseName: string; programName: string | null; result: unknown }[];
      expect(entries.map(({ id, exerciseName, programName, result }) => ({ id, exerciseName, programName, result }))).toEqual([
        { id: 3, exerciseName: "Chord memory", programName: null, result: null },
        { id: 2, exerciseName: "Chromatic warm-up", programName: null, result: "done" },
        { id: 1, exerciseName: "G ↔ C", programName: "Morning warm-up", result: 34 },
      ]);
      expect(entries[2]).toEqual({
        id: 1,
        playedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        exerciseId: 1,
        exerciseName: "G ↔ C",
        kind: "chordChanges",
        programName: "Morning warm-up",
        status: "finished",
        result: 34,
        target: 30,
        unit: "changes",
        hit: true,
        bpm: 60,
        speedPercent: null,
      });
    });

    it("orders the entries by when they were played", async () => {
      const token = await signUp();
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-29T10:00:00.000Z") });
      await save(token, { exerciseId: 1, programName: null, status: "finished", result: 34 });
      vi.setSystemTime(new Date("2026-12-28T19:00:00.000Z"));
      await save(token, { exerciseId: 16, programName: null, status: "finished", result: 9 });
      const entries = (await list(token)).json() as { id: number; playedAt: string }[];
      expect(entries).toEqual([expect.objectContaining({ id: 1, playedAt: "2026-12-29T10:00:00.000Z" }), expect.objectContaining({ id: 2, playedAt: "2026-12-28T19:00:00.000Z" })]);
    });

    it("lists only one exercise's entries when asked", async () => {
      const token = await signUp();
      await save(token, { exerciseId: 1, programName: null, status: "finished", result: 28 });
      await save(token, { exerciseId: 16, programName: null, status: "finished", result: 9 });
      await save(token, { exerciseId: 1, programName: null, status: "stopped", result: null });
      const entries = (await list(token, "/history?exerciseId=1")).json() as { id: number; exerciseId: number }[];
      expect(entries.map(({ id, exerciseId }) => ({ id, exerciseId }))).toEqual([
        { id: 3, exerciseId: 1 },
        { id: 1, exerciseId: 1 },
      ]);
      expect((await list(token, "/history?exerciseId=2")).json()).toEqual([]);
    });

    it("refuses an exercise id that isn't a whole number", async () => {
      const token = await signUp();
      const response = await list(token, "/history?exerciseId=one");
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ message: "The exercise id is a whole number." });
    });

    it("shows each account only its own entries", async () => {
      const ana = await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      await save(ana, { exerciseId: 16, programName: null, status: "finished", result: 3 });
      expect((await list(bo)).json()).toEqual([]);
      expect((await list(bo, "/history?exerciseId=16")).json()).toEqual([]);
      expect((await list(ana)).json()).toHaveLength(1);
    });

    it("keeps the saved name of a deleted exercise's entries", async () => {
      const token = await signUp();
      await save(token, { exerciseId: 16, programName: "Morning warm-up", status: "finished", result: 7 });
      expect((await send(token, "DELETE", "/exercises/16")).statusCode).toBe(204);
      expect((await list(token)).json()).toEqual([
        expect.objectContaining({ exerciseId: null, exerciseName: "Chord memory", kind: "custom", programName: "Morning warm-up", result: 7, target: 10, hit: false }),
      ]);
    });

    it("needs a session", async () => {
      expect((await list(undefined)).statusCode).toBe(401);
    });
  });

  it("needs a session", async () => {
    const response = await send(undefined, "POST", "/history", { exerciseId: 16, programName: null, status: "stopped", result: null });
    expect(response.statusCode).toBe(401);
  });
});

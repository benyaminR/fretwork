import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
  afterEach(() => app.close());

  const signUp = async (email = "ana@example.com") => (await app.inject({ method: "POST", url: "/auth/sign-up", payload: { email, password: "fretwork123" } })).json().token as string;
  const send = (token: string | undefined, method: "POST" | "PUT", url: string, payload?: object) =>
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

  it("needs a session", async () => {
    const response = await send(undefined, "POST", "/history", { exerciseId: 16, programName: null, status: "stopped", result: null });
    expect(response.statusCode).toBe(401);
  });
});

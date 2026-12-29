import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app";
import { openDatabase } from "../../database/database";

// The ready-made exercises of the first account: 1 is G ↔ C, 6 A minor pentatonic, 11 Wonderwall and 14 Chromatic
// warm-up; the second account's start at 17.
describe("program routes", () => {
  let app: FastifyInstance;
  beforeEach(() => {
    app = buildApp({ database: openDatabase(":memory:") });
  });
  afterEach(() => app.close());

  const signUp = async (email = "ana@example.com") => (await app.inject({ method: "POST", url: "/auth/sign-up", payload: { email, password: "fretwork123" } })).json().token as string;
  const send = (token: string | undefined, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: object) =>
    app.inject({ method, url, payload, headers: token === undefined ? {} : { authorization: `Bearer ${token}` } });
  const morningWarmUp = { name: "Morning warm-up", exerciseIds: [14, 1, 6, 11] };
  const notFound = { message: "That program isn't one of yours." };

  it("has no programs in a new account", async () => {
    const token = await signUp();
    const response = await send(token, "GET", "/programs");
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  describe("POST /programs", () => {
    it("saves a program with its exercises in order, the same one more than once", async () => {
      const token = await signUp();
      const response = await send(token, "POST", "/programs", { name: " Chord drills ", exerciseIds: [1, 2, 1] });
      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({ id: 1, name: "Chord drills", exerciseIds: [1, 2, 1] });
      expect((await send(token, "GET", "/programs/1")).json()).toEqual({ id: 1, name: "Chord drills", exerciseIds: [1, 2, 1] });
    });

    it("saves an empty program", async () => {
      const token = await signUp();
      expect((await send(token, "POST", "/programs", { name: "New program", exerciseIds: [] })).json()).toEqual({ id: 1, name: "New program", exerciseIds: [] });
    });

    it("lists the programs oldest first", async () => {
      const token = await signUp();
      await send(token, "POST", "/programs", morningWarmUp);
      await send(token, "POST", "/programs", { name: "Sunday jam", exerciseIds: [12, 8] });
      expect((await send(token, "GET", "/programs")).json()).toEqual([
        { id: 1, ...morningWarmUp },
        { id: 2, name: "Sunday jam", exerciseIds: [12, 8] },
      ]);
    });

    it("refuses what the shared schema refuses, with its words", async () => {
      const token = await signUp();
      const empty = await send(token, "POST", "/programs", { name: "", exerciseIds: [] });
      expect(empty.statusCode).toBe(400);
      expect(empty.json()).toEqual({ message: "Give the program a name." });
      expect((await send(token, "POST", "/programs")).json()).toEqual({ message: "Give the program a name." });
      expect((await send(token, "GET", "/programs")).json()).toEqual([]);
    });

    it("refuses an exercise that isn't in the account's library", async () => {
      await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      for (const exerciseIds of [[17, 1], [17, 999]]) {
        const response = await send(bo, "POST", "/programs", { name: "Jam", exerciseIds });
        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ message: "Add exercises from your library." });
      }
      expect((await send(bo, "GET", "/programs")).json()).toEqual([]);
    });
  });

  describe("PUT /programs/:id", () => {
    it("renames the program and replaces its exercises in their new order", async () => {
      const token = await signUp();
      await send(token, "POST", "/programs", morningWarmUp);
      const response = await send(token, "PUT", "/programs/1", { name: "Evening", exerciseIds: [11, 14, 14] });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ id: 1, name: "Evening", exerciseIds: [11, 14, 14] });
      expect((await send(token, "GET", "/programs/1")).json()).toEqual({ id: 1, name: "Evening", exerciseIds: [11, 14, 14] });
    });

    it("leaves the other programs as they are", async () => {
      const token = await signUp();
      await send(token, "POST", "/programs", morningWarmUp);
      await send(token, "POST", "/programs", { name: "Sunday jam", exerciseIds: [12] });
      await send(token, "PUT", "/programs/2", { name: "Sunday jam", exerciseIds: [] });
      expect((await send(token, "GET", "/programs/1")).json()).toEqual({ id: 1, ...morningWarmUp });
    });

    it("refuses a body the schema refuses, or an exercise from elsewhere, and changes nothing", async () => {
      const token = await signUp();
      await send(token, "POST", "/programs", morningWarmUp);
      const unnamed = await send(token, "PUT", "/programs/1", { name: " ", exerciseIds: [] });
      expect(unnamed.statusCode).toBe(400);
      expect(unnamed.json()).toEqual({ message: "Give the program a name." });
      const elsewhere = await send(token, "PUT", "/programs/1", { name: "Evening", exerciseIds: [1, 999] });
      expect(elsewhere.statusCode).toBe(400);
      expect(elsewhere.json()).toEqual({ message: "Add exercises from your library." });
      expect((await send(token, "GET", "/programs/1")).json()).toEqual({ id: 1, ...morningWarmUp });
    });

    it("never changes another account's program", async () => {
      const ana = await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      await send(ana, "POST", "/programs", morningWarmUp);
      const response = await send(bo, "PUT", "/programs/1", { name: "Mine", exerciseIds: [17] });
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual(notFound);
      expect((await send(ana, "GET", "/programs/1")).json()).toEqual({ id: 1, ...morningWarmUp });
    });
  });

  describe("GET /programs/:id", () => {
    it("finds no program of another account, and none that doesn't exist", async () => {
      const ana = await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      await send(ana, "POST", "/programs", morningWarmUp);
      expect((await send(bo, "GET", "/programs")).json()).toEqual([]);
      for (const url of ["/programs/1", "/programs/2", "/programs/abc", "/programs/1x", "/programs/x1"]) {
        const response = await send(bo, "GET", url);
        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual(notFound);
      }
    });
  });

  describe("DELETE /programs/:id", () => {
    it("deletes the program and leaves its exercises in the library", async () => {
      const token = await signUp();
      await send(token, "POST", "/programs", morningWarmUp);
      await send(token, "POST", "/programs", { name: "Sunday jam", exerciseIds: [12] });
      expect((await send(token, "DELETE", "/programs/1")).statusCode).toBe(204);
      expect((await send(token, "GET", "/programs/1")).statusCode).toBe(404);
      expect((await send(token, "GET", "/programs")).json()).toEqual([{ id: 2, name: "Sunday jam", exerciseIds: [12] }]);
      expect((await send(token, "GET", "/exercises")).json()).toHaveLength(16);
    });

    it("never deletes another account's program", async () => {
      const ana = await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      await send(ana, "POST", "/programs", morningWarmUp);
      for (const url of ["/programs/1", "/programs/abc"]) {
        const response = await send(bo, "DELETE", url);
        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual(notFound);
      }
      expect((await send(ana, "GET", "/programs/1")).statusCode).toBe(200);
    });
  });

  it("finds nothing to change at a path that isn't an id", async () => {
    const token = await signUp();
    await send(token, "POST", "/programs", morningWarmUp);
    expect((await send(token, "PUT", "/programs/1x", morningWarmUp)).json()).toEqual(notFound);
  });

  it("loses an exercise from every program, each time it comes, when it is deleted, while its history stays", async () => {
    const token = await signUp();
    await send(token, "POST", "/programs", { name: "Chord drills", exerciseIds: [1, 2, 1] });
    await send(token, "POST", "/programs", { name: "Mixed", exerciseIds: [14, 1] });
    await send(token, "POST", "/history", { exerciseId: 1, programName: "Chord drills", status: "finished", result: 31 });
    expect((await send(token, "DELETE", "/exercises/1")).statusCode).toBe(204);
    expect((await send(token, "GET", "/programs")).json()).toEqual([
      { id: 1, name: "Chord drills", exerciseIds: [2] },
      { id: 2, name: "Mixed", exerciseIds: [14] },
    ]);
    const { $client } = app.database;
    expect($client.prepare("select exercise_id, exercise_name, program_name, result from history_entries").all()).toEqual([
      { exercise_id: null, exercise_name: "G ↔ C", program_name: "Chord drills", result: 31 },
    ]);
  });

  it("needs a session for every route", async () => {
    const requests = [
      ["GET", "/programs"],
      ["POST", "/programs"],
      ["GET", "/programs/1"],
      ["PUT", "/programs/1"],
      ["DELETE", "/programs/1"],
    ] as const;
    for (const [method, url] of requests) {
      const response = await send(undefined, method, url, method === "POST" || method === "PUT" ? morningWarmUp : undefined);
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ message: "Sign in first." });
    }
  });
});

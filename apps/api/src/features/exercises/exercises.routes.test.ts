import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app";
import { openDatabase } from "../../database/database";

const chordChanges = { kind: "chordChanges", name: "D ↔ A", durationSeconds: 90, bpm: 72, metronomeOn: false, detectionOn: true, target: 40, chordA: "D", chordB: "A" };
const scale = { kind: "scale", name: "B blues", durationSeconds: 180, bpm: 100, metronomeOn: true, detectionOn: false, root: "B", scaleType: "blues" };
const playAlong = { kind: "playAlong", name: "Slow Wonderwall", metronomeOn: true, songId: "wonderwall", speedPercent: 75 };
const custom = { kind: "custom", name: "Spider walk", durationSeconds: 300, bpm: 90, metronomeOn: true, target: 12, unit: "clean runs", note: "1-2-3-4 across all strings." };

describe("exercise routes", () => {
  let app: FastifyInstance;
  beforeEach(() => {
    app = buildApp({ database: openDatabase(":memory:") });
  });
  afterEach(() => app.close());

  const signUp = async (email = "ana@example.com") => (await app.inject({ method: "POST", url: "/auth/sign-up", payload: { email, password: "fretwork123" } })).json().token as string;
  const send = (token: string | undefined, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: object) =>
    app.inject({ method, url, payload, headers: token === undefined ? {} : { authorization: `Bearer ${token}` } });

  describe("the ready-made exercises", () => {
    it("are in every new account: all 16, with their settings", async () => {
      const token = await signUp();
      const library = (await send(token, "GET", "/exercises")).json();
      const chords = (id: number, a: string, b: string) => ({ id, kind: "chordChanges", name: `${a} ↔ ${b}`, durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, unit: "changes", chordA: a, chordB: b });
      const scaleOf = (id: number, name: string, root: string, scaleType: string) => ({ id, kind: "scale", name, durationSeconds: 120, bpm: 60, metronomeOn: true, detectionOn: true, target: null, unit: null, root, scaleType });
      const song = (id: number, name: string, songId: string) => ({ id, kind: "playAlong", name, metronomeOn: false, songId, speedPercent: 100, target: null, unit: null });
      expect(library).toEqual([
        chords(1, "G", "C"),
        chords(2, "G", "D"),
        chords(3, "C", "D"),
        chords(4, "Em", "G"),
        chords(5, "Am", "C"),
        scaleOf(6, "A minor pentatonic", "A", "minorPentatonic"),
        scaleOf(7, "E minor pentatonic", "E", "minorPentatonic"),
        scaleOf(8, "A blues", "A", "blues"),
        scaleOf(9, "G major", "G", "major"),
        scaleOf(10, "C major", "C", "major"),
        song(11, "Wonderwall", "wonderwall"),
        song(12, "Knockin' on Heaven's Door", "knockin"),
        song(13, "Stand By Me", "standByMe"),
        { id: 14, kind: "custom", name: "Chromatic warm-up", durationSeconds: 120, bpm: 60, metronomeOn: true, target: null, unit: null, note: expect.any(String) },
        { id: 15, kind: "custom", name: "Strumming D-DU-UDU", durationSeconds: 120, bpm: 80, metronomeOn: true, target: null, unit: null, note: expect.any(String) },
        { id: 16, kind: "custom", name: "Chord memory", durationSeconds: 120, bpm: 60, metronomeOn: true, target: 10, unit: "chords", note: expect.any(String) },
      ]);
      expect(library.slice(13).every((exercise: { note: string }) => exercise.note.length > 0)).toBe(true);
    });

    it("are each account's own copies", async () => {
      const ana = await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      expect((await send(bo, "GET", "/exercises")).json()).toHaveLength(16);
      expect((await send(bo, "GET", "/exercises")).json()[0].id).toBe(17);
      expect((await send(ana, "DELETE", "/exercises/1")).statusCode).toBe(204);
      expect((await send(bo, "GET", "/exercises")).json()).toHaveLength(16);
    });

    it("are edited like any other exercise", async () => {
      const token = await signUp();
      const response = await send(token, "PUT", "/exercises/1", { ...chordChanges, name: "My G ↔ C", chordA: "G", chordB: "C" });
      expect(response.statusCode).toBe(200);
      expect((await send(token, "GET", "/exercises/1")).json()).toMatchObject({ id: 1, name: "My G ↔ C", bpm: 72 });
    });
  });

  describe("POST /exercises", () => {
    it("creates an exercise of each kind and puts it at the end of the library", async () => {
      const token = await signUp();
      const answers = [];
      for (const body of [chordChanges, scale, playAlong, custom]) answers.push(await send(token, "POST", "/exercises", body));
      expect(answers.map((response) => response.statusCode)).toEqual([201, 201, 201, 201]);
      expect(answers.map((response) => response.json())).toEqual([
        { id: 17, ...chordChanges, unit: "changes" },
        { id: 18, ...scale, target: null, unit: null },
        { id: 19, ...playAlong, target: null, unit: null },
        { id: 20, ...custom },
      ]);
      expect((await send(token, "GET", "/exercises")).json().slice(16)).toEqual(answers.map((response) => response.json()));
    });

    it("keeps no unit on a custom exercise without a target", async () => {
      const token = await signUp();
      const response = await send(token, "POST", "/exercises", { ...custom, target: null, unit: "reps" });
      expect(response.json()).toMatchObject({ target: null, unit: null });
    });

    it("keeps the unit changes on chord changes without a target", async () => {
      const token = await signUp();
      const response = await send(token, "POST", "/exercises", { ...chordChanges, target: null });
      expect(response.json()).toMatchObject({ target: null, unit: "changes" });
    });

    it("refuses what the shared schema refuses, with its words", async () => {
      const token = await signUp();
      const refusals = [
        [{ ...chordChanges, chordB: "D" }, "Pick two different chords."],
        [{ ...chordChanges, bpm: 251 }, "Tempo is 30 to 250 BPM."],
        [{ ...playAlong, speedPercent: 52 }, "Speed is 50 to 100 % in steps of 5."],
        [{ ...scale, target: 10 }, "Scales and play-along have no target."],
        [{ ...chordChanges, unit: "strums" }, "Chord changes count in changes."],
      ] as const;
      for (const [body, message] of refusals) {
        const response = await send(token, "POST", "/exercises", body);
        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ message });
      }
      const empty = await send(token, "POST", "/exercises");
      expect(empty.statusCode).toBe(400);
      expect(empty.json()).toEqual({ message: "Pick what kind of exercise it is." });
      expect((await send(token, "GET", "/exercises")).json()).toHaveLength(16);
    });
  });

  describe("GET /exercises/:id", () => {
    it("gives the exercise", async () => {
      const token = await signUp();
      const response = await send(token, "GET", "/exercises/11");
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ id: 11, name: "Wonderwall" });
    });

    it("finds no exercise of another account, and none that doesn't exist", async () => {
      await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      for (const url of ["/exercises/1", "/exercises/999", "/exercises/abc", "/exercises/17x", "/exercises/x17"]) {
        const response = await send(bo, "GET", url);
        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ message: "That exercise isn't in your library." });
      }
    });
  });

  describe("PUT /exercises/:id", () => {
    it("replaces the settings, also with another kind", async () => {
      const token = await signUp();
      const response = await send(token, "PUT", "/exercises/14", scale);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ id: 14, ...scale, target: null, unit: null });
      expect((await send(token, "GET", "/exercises/14")).json()).toEqual({ id: 14, ...scale, target: null, unit: null });
    });

    it("refuses a body the schema refuses and changes nothing", async () => {
      const token = await signUp();
      const response = await send(token, "PUT", "/exercises/1", { ...chordChanges, name: "" });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ message: "Give the exercise a name." });
      expect((await send(token, "GET", "/exercises/1")).json().name).toBe("G ↔ C");
    });

    it("never changes another account's exercise", async () => {
      const ana = await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      const response = await send(bo, "PUT", "/exercises/1", custom);
      expect(response.statusCode).toBe(404);
      expect((await send(ana, "GET", "/exercises/1")).json().name).toBe("G ↔ C");
    });
  });

  describe("DELETE /exercises/:id", () => {
    it("deletes the exercise", async () => {
      const token = await signUp();
      expect((await send(token, "DELETE", "/exercises/3")).statusCode).toBe(204);
      expect((await send(token, "GET", "/exercises/3")).statusCode).toBe(404);
      expect((await send(token, "GET", "/exercises")).json().map((exercise: { id: number }) => exercise.id)).not.toContain(3);
    });

    it("never deletes another account's exercise", async () => {
      const ana = await signUp("ana@example.com");
      const bo = await signUp("bo@example.com");
      const response = await send(bo, "DELETE", "/exercises/1");
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ message: "That exercise isn't in your library." });
      expect((await send(ana, "GET", "/exercises/1")).statusCode).toBe(200);
    });
  });

  it("finds nothing to change or delete at a path that isn't an id", async () => {
    const token = await signUp();
    for (const url of ["/exercises/abc", "/exercises/1x"]) {
      expect((await send(token, "PUT", url, custom)).json()).toEqual({ message: "That exercise isn't in your library." });
      expect((await send(token, "DELETE", url)).statusCode).toBe(404);
    }
    expect((await send(token, "GET", "/exercises")).json()).toHaveLength(16);
  });

  it("needs a session for every route", async () => {
    const requests = [
      ["GET", "/exercises"],
      ["POST", "/exercises"],
      ["GET", "/exercises/1"],
      ["PUT", "/exercises/1"],
      ["DELETE", "/exercises/1"],
    ] as const;
    for (const [method, url] of requests) {
      const response = await send(undefined, method, url, method === "POST" || method === "PUT" ? custom : undefined);
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ message: "Sign in first." });
    }
  });
});

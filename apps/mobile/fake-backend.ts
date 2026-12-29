// A fake backend for the screen tests: it answers fetch from an in-memory library, checking bodies with the shared
// schemas as the real one does, and keeps every request it was sent.
import { exerciseRequest, historyEntryRequest, programRequest, runTiming, type Exercise, type HistoryEntry, type Program } from "@fretwork/shared";

type Of<Kind extends Exercise["kind"]> = Extract<Exercise, { kind: Kind }>;

export const gc: Of<"chordChanges"> = { id: 1, kind: "chordChanges", name: "G ↔ C", durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, unit: "changes", chordA: "G", chordB: "C" };
export const gd: Of<"chordChanges"> = { ...gc, id: 2, name: "G ↔ D", chordB: "D" };
export const aMinorPentatonic: Of<"scale"> = { id: 3, kind: "scale", name: "A minor pentatonic", durationSeconds: 120, bpm: 60, metronomeOn: true, detectionOn: true, target: null, unit: null, root: "A", scaleType: "minorPentatonic" };
export const wonderwall: Of<"playAlong"> = { id: 4, kind: "playAlong", name: "Wonderwall", metronomeOn: false, songId: "wonderwall", speedPercent: 100, target: null, unit: null };
export const chordMemory: Of<"custom"> = { id: 5, kind: "custom", name: "Chord memory", durationSeconds: 120, bpm: 60, metronomeOn: true, target: 10, unit: "chords", note: "Name a chord out loud, then play it without looking." };

export const chromaticWarmUp: Of<"custom"> = { id: 6, kind: "custom", name: "Chromatic warm-up", durationSeconds: 120, bpm: 60, metronomeOn: true, target: null, unit: null, note: "Frets 1-2-3-4 on every string, up and back down." };

export const library = [gc, gd, aMinorPentatonic, wonderwall, chordMemory, chromaticWarmUp];

/** The history tests' clock: Tue 29 Dec 2026, 15:35 on the phone's own clock. */
export const historyNow = new Date(2026, 11, 29, 15, 35);

/** A time of 2026 on the phone's own clock, as an entry's playedAt. */
export const playedAt = (month: number, day: number, hours: number, minutes: number) => new Date(2026, month - 1, day, hours, minutes).toISOString();

/** A saved entry: G ↔ C finished on its own with its target hit, unless `values` say otherwise. */
export const historyEntryOf = (values: Partial<HistoryEntry> & Pick<HistoryEntry, "id" | "playedAt">): HistoryEntry => ({
  exerciseId: gc.id,
  exerciseName: gc.name,
  kind: "chordChanges",
  programName: null,
  status: "finished",
  result: 34,
  target: 30,
  unit: "changes",
  hit: true,
  bpm: 60,
  speedPercent: null,
  ...values,
});

export const morningWarmUp: Program = { id: 1, name: "Morning warm-up", exerciseIds: [chromaticWarmUp.id, gc.id, aMinorPentatonic.id, chordMemory.id] };
export const sundayJam: Program = { id: 2, name: "Sunday jam", exerciseIds: [wonderwall.id, gd.id] };

export interface SentRequest {
  method: string;
  path: string;
  body?: unknown;
}

const answer = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
const notFound = () => answer(404, { message: "That exercise isn't in your library." });

/** Puts a fake backend in place of fetch, holding `exercises`, `programs` and the practice history `entries`. */
export function installFakeBackend(exercises: Exercise[] = library, programs: Program[] = [], entries: HistoryEntry[] = []) {
  const saved = exercises.map((exercise) => ({ ...exercise }));
  const savedPrograms = programs.map((program) => ({ ...program, exerciseIds: [...program.exerciseIds] }));
  let nextProgramId = Math.max(0, ...savedPrograms.map((program) => program.id)) + 1;
  const requests: SentRequest[] = [];
  const history: HistoryEntry[] = entries.map((entry) => ({ ...entry }));
  let nextId = Math.max(0, ...saved.map((exercise) => exercise.id)) + 1;
  const fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^https?:\/\/[^/]+/, "");
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    requests.push({ method, path, body });
    if (path === "/auth/sign-in") return answer(200, { token: "token-1", email: "ana@example.com" });
    if (path === "/auth/sign-out") return answer(204);
    if (path === "/exercises" && method === "GET") return answer(200, saved);
    const historyPath = /^\/history(?:\?exerciseId=(\d+))?$/.exec(path);
    if (historyPath && method === "GET") {
      const exerciseId = historyPath[1] === undefined ? undefined : Number(historyPath[1]);
      const newestFirst = [...history].sort((a, b) => b.playedAt.localeCompare(a.playedAt) || b.id - a.id);
      return answer(200, exerciseId === undefined ? newestFirst : newestFirst.filter((entry) => entry.exerciseId === exerciseId));
    }
    if (path.startsWith("/programs")) return programAnswer(method, path, body);
    if (path === "/history" && method === "POST") {
      const parsed = historyEntryRequest.safeParse(body);
      if (!parsed.success) return answer(400, { message: parsed.error.issues[0]!.message });
      const { exerciseId, programName, status, result } = parsed.data;
      const exercise = saved.find((each) => each.id === exerciseId);
      if (!exercise) return notFound();
      const entry: HistoryEntry = {
        id: Math.max(0, ...history.map((each) => each.id)) + 1,
        playedAt: "2026-12-29T08:05:00.000Z",
        exerciseId,
        exerciseName: exercise.name,
        kind: exercise.kind,
        programName,
        status,
        result,
        target: exercise.target,
        unit: exercise.unit,
        hit: typeof result === "number" && exercise.target !== null ? result >= exercise.target : null,
        bpm: runTiming(exercise).bpm,
        speedPercent: exercise.kind === "playAlong" ? exercise.speedPercent : null,
      };
      history.push(entry);
      return answer(201, entry);
    }
    const id = Number(/^\/exercises\/(\d+)$/.exec(path)?.[1]);
    const index = saved.findIndex((exercise) => exercise.id === id);
    if (method === "POST" || method === "PUT") {
      const parsed = exerciseRequest.safeParse(body);
      if (!parsed.success) return answer(400, { message: parsed.error.issues[0]!.message });
      const values = parsed.data;
      const exercise = {
        target: null,
        ...values,
        unit: values.kind === "chordChanges" ? "changes" : values.kind === "custom" && values.target !== null ? values.unit : null,
        id: method === "POST" ? nextId++ : id,
      } as Exercise;
      if (method === "POST") {
        saved.push(exercise);
        return answer(201, exercise);
      }
      if (index === -1) return notFound();
      saved[index] = exercise;
      return answer(200, exercise);
    }
    if (index === -1) return notFound();
    if (method === "DELETE") {
      saved.splice(index, 1);
      for (const program of savedPrograms) program.exerciseIds = program.exerciseIds.filter((each) => each !== id);
      return answer(204);
    }
    return answer(200, saved[index]);
  });
  function programAnswer(method: string, path: string, body: unknown) {
    if (path === "/programs" && method === "GET") return answer(200, savedPrograms);
    const id = Number(/^\/programs\/(\d+)$/.exec(path)?.[1]);
    const index = savedPrograms.findIndex((program) => program.id === id);
    if (method === "POST" || method === "PUT") {
      const parsed = programRequest.safeParse(body);
      if (!parsed.success) return answer(400, { message: parsed.error.issues[0]!.message });
      if (!parsed.data.exerciseIds.every((exerciseId) => saved.some((exercise) => exercise.id === exerciseId))) return answer(400, { message: "Add exercises from your library." });
      if (method === "POST") {
        const program = { id: nextProgramId++, ...parsed.data };
        savedPrograms.push(program);
        return answer(201, program);
      }
      if (index === -1) return answer(404, { message: "That program isn't one of yours." });
      savedPrograms[index] = { id, ...parsed.data };
      return answer(200, savedPrograms[index]);
    }
    if (index === -1) return answer(404, { message: "That program isn't one of yours." });
    if (method === "DELETE") {
      savedPrograms.splice(index, 1);
      return answer(204);
    }
    return answer(200, savedPrograms[index]);
  }

  globalThis.fetch = fetch as unknown as typeof globalThis.fetch;
  return { saved, savedPrograms, requests, history, fetch };
}

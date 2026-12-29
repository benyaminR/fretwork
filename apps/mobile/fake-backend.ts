// A fake backend for the screen tests: it answers fetch from an in-memory library, checking bodies with the shared
// schemas as the real one does, and keeps every request it was sent.
import { exerciseRequest, type Exercise } from "@fretwork/shared";

type Of<Kind extends Exercise["kind"]> = Extract<Exercise, { kind: Kind }>;

export const gc: Of<"chordChanges"> = { id: 1, kind: "chordChanges", name: "G ↔ C", durationSeconds: 60, bpm: 60, metronomeOn: true, detectionOn: true, target: 30, unit: "changes", chordA: "G", chordB: "C" };
export const gd: Of<"chordChanges"> = { ...gc, id: 2, name: "G ↔ D", chordB: "D" };
export const aMinorPentatonic: Of<"scale"> = { id: 3, kind: "scale", name: "A minor pentatonic", durationSeconds: 120, bpm: 60, metronomeOn: true, detectionOn: true, target: null, unit: null, root: "A", scaleType: "minorPentatonic" };
export const wonderwall: Of<"playAlong"> = { id: 4, kind: "playAlong", name: "Wonderwall", metronomeOn: false, songId: "wonderwall", speedPercent: 100, target: null, unit: null };
export const chordMemory: Of<"custom"> = { id: 5, kind: "custom", name: "Chord memory", durationSeconds: 120, bpm: 60, metronomeOn: true, target: 10, unit: "chords", note: "Name a chord out loud, then play it without looking." };

export const library = [gc, gd, aMinorPentatonic, wonderwall, chordMemory];

export interface SentRequest {
  method: string;
  path: string;
  body?: unknown;
}

const answer = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
const notFound = () => answer(404, { message: "That exercise isn't in your library." });

/** Puts a fake backend in place of fetch, holding `exercises`. */
export function fakeBackend(exercises: Exercise[] = library) {
  const saved = exercises.map((exercise) => ({ ...exercise }));
  const requests: SentRequest[] = [];
  let nextId = Math.max(0, ...saved.map((exercise) => exercise.id)) + 1;
  const fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^https?:\/\/[^/]+/, "");
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    requests.push({ method, path, body });
    if (path === "/auth/sign-in") return answer(200, { token: "token-1", email: "ana@example.com" });
    if (path === "/auth/sign-out") return answer(204);
    if (path === "/exercises" && method === "GET") return answer(200, saved);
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
      return answer(204);
    }
    return answer(200, saved[index]);
  });
  globalThis.fetch = fetch as unknown as typeof globalThis.fetch;
  return { saved, requests, fetch };
}

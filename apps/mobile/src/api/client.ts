// The one client of the backend: it sends the kept session's token and turns every refusal into an ApiError with
// the words to show.
import {
  authResponse,
  errorResponse,
  exercise,
  exerciseList,
  historyEntry,
  historyList,
  program,
  programList,
  type ExerciseRequest,
  type HistoryEntryRequest,
  type ProgramRequest,
  type SignInRequest,
  type SignUpRequest,
} from "@fretwork/shared";
import { readApiUrl } from "./api-url";
import { readSession } from "./session-store";

export const unreachableMessage = "Can't reach Fretwork. Is the server running?";
const somethingWrongMessage = "Something went wrong. Try again.";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

interface RequestOptions<T> {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** The schema of the answer; without it the answer is ignored. */
  answer?: { parse(value: unknown): T };
}

export async function request<T = void>(path: string, { method = "GET", body, answer }: RequestOptions<T> = {}): Promise<T> {
  const session = await readSession();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (session) headers.Authorization = `Bearer ${session.token}`;
  let response: Response;
  try {
    response = await fetch(`${readApiUrl()}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(unreachableMessage);
  }
  const json: unknown = await response.json().catch(() => undefined);
  if (!response.ok) throw new ApiError(errorResponse.safeParse(json).data?.message ?? somethingWrongMessage, response.status);
  if (!answer) return undefined as T;
  try {
    return answer.parse(json);
  } catch {
    throw new ApiError(somethingWrongMessage, response.status);
  }
}

export const signIn = (body: SignInRequest) => request("/auth/sign-in", { method: "POST", body, answer: authResponse });

export const signUp = (body: SignUpRequest) => request("/auth/sign-up", { method: "POST", body, answer: authResponse });

export const signOut = () => request("/auth/sign-out", { method: "POST" });

export const listExercises = () => request("/exercises", { answer: exerciseList });

export const getExercise = (id: number) => request(`/exercises/${id}`, { answer: exercise });

export const createExercise = (body: ExerciseRequest) => request("/exercises", { method: "POST", body, answer: exercise });

export const updateExercise = (id: number, body: ExerciseRequest) => request(`/exercises/${id}`, { method: "PUT", body, answer: exercise });

export const deleteExercise = (id: number) => request(`/exercises/${id}`, { method: "DELETE" });

export const saveHistoryEntry = (body: HistoryEntryRequest) => request("/history", { method: "POST", body, answer: historyEntry });

/** The practice history, newest first; only one exercise's entries when it is given. */
export const listHistory = (exerciseId?: number) => request(exerciseId === undefined ? "/history" : `/history?exerciseId=${exerciseId}`, { answer: historyList });
export const listPrograms = () => request("/programs", { answer: programList });

export const getProgram = (id: number) => request(`/programs/${id}`, { answer: program });

export const createProgram = (body: ProgramRequest) => request("/programs", { method: "POST", body, answer: program });

export const updateProgram = (id: number, body: ProgramRequest) => request(`/programs/${id}`, { method: "PUT", body, answer: program });

export const deleteProgram = (id: number) => request(`/programs/${id}`, { method: "DELETE" });

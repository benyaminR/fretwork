// The one client of the backend: it sends the kept session's token and turns every refusal into an ApiError with
// the words to show.
import { authResponse, errorResponse, type SignInRequest, type SignUpRequest } from "@fretwork/shared";
import { readApiUrl } from "./api-url";
import { readSession } from "./session-store";

export const unreachableMessage = "Can't reach Fretwork. Is the server running?";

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
  if (!response.ok) throw new ApiError(errorResponse.safeParse(json).data?.message ?? "Something went wrong. Try again.", response.status);
  return answer ? answer.parse(json) : (undefined as T);
}

export const signIn = (body: SignInRequest) => request("/auth/sign-in", { method: "POST", body, answer: authResponse });

export const signUp = (body: SignUpRequest) => request("/auth/sign-up", { method: "POST", body, answer: authResponse });

export const signOut = () => request("/auth/sign-out", { method: "POST" });

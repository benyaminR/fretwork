import * as SecureStore from "expo-secure-store";
import { ApiError, request, signIn, signOut } from "./client";
import { forgetSession, keepSession, readSession } from "./session-store";

const answer = (status: number, body?: unknown) => jest.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }));

describe("request", () => {
  beforeEach(() => forgetSession());

  it("sends a body as JSON, without a token when nobody is signed in", async () => {
    const fetch = (globalThis.fetch = answer(200, { token: "t", email: "ana@example.com" }) as jest.Mock);
    expect(await signIn({ email: "ana@example.com", password: "fretwork123" })).toEqual({ token: "t", email: "ana@example.com" });
    expect(fetch).toHaveBeenCalledWith("http://localhost:3000/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ana@example.com", password: "fretwork123" }),
    });
  });

  it("sends the kept session's token, and no body or Content-Type without one", async () => {
    await keepSession({ token: "token-1", email: "ana@example.com" });
    const fetch = (globalThis.fetch = answer(204) as jest.Mock);
    await expect(signOut()).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith("http://localhost:3000/auth/sign-out", { method: "POST", headers: { Authorization: "Bearer token-1" }, body: undefined });
  });

  it("asks with GET when no method is named", async () => {
    const fetch = (globalThis.fetch = answer(200, { ok: true }) as jest.Mock);
    await request("/health");
    expect(fetch).toHaveBeenCalledWith("http://localhost:3000/health", { method: "GET", headers: {}, body: undefined });
  });

  it("turns a refusal into an ApiError with the backend's words and status", async () => {
    globalThis.fetch = answer(401, { message: "Wrong email or password." }) as jest.Mock;
    const error = await signIn({ email: "ana@example.com", password: "x" }).catch((problem: unknown) => problem);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: "Wrong email or password.", status: 401 });
  });

  it("gives a plain message when a refusal has no words", async () => {
    globalThis.fetch = jest.fn(async () => new Response("<html>", { status: 500 })) as jest.Mock;
    await expect(request("/me")).rejects.toMatchObject({ message: "Something went wrong. Try again.", status: 500 });
  });

  it("gives the plain message, not the schema's, when an answer isn't what was asked for", async () => {
    globalThis.fetch = answer(200, { email: "ana@example.com" }) as jest.Mock;
    await expect(signIn({ email: "ana@example.com", password: "fretwork123" })).rejects.toMatchObject({ message: "Something went wrong. Try again.", status: 200 });
  });

  it("says the backend can't be reached when fetch fails", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Network request failed");
    }) as jest.Mock;
    await expect(request("/me")).rejects.toMatchObject({ message: "Can't reach Fretwork. Is the server running?", status: undefined });
  });
});

describe("the session store", () => {
  beforeEach(() => forgetSession());

  it("keeps, reads and forgets the session", async () => {
    await keepSession({ token: "token-1", email: "ana@example.com" });
    expect(await readSession()).toEqual({ token: "token-1", email: "ana@example.com" });
    await forgetSession();
    expect(await readSession()).toBeUndefined();
  });

  it("ignores what isn't a session", async () => {
    await SecureStore.setItemAsync("fretwork.session", "not json");
    expect(await readSession()).toBeUndefined();
    await SecureStore.setItemAsync("fretwork.session", JSON.stringify({ email: "ana@example.com" }));
    expect(await readSession()).toBeUndefined();
  });
});

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app";
import { openDatabase, type Database } from "../../database/database";

describe("auth routes", () => {
  let database: Database;
  let app: FastifyInstance;
  beforeEach(() => {
    database = openDatabase(":memory:");
    app = buildApp({ database });
  });
  afterEach(() => app.close());

  const signUp = (email: string, password: string) => app.inject({ method: "POST", url: "/auth/sign-up", payload: { email, password } });
  const signIn = (email: string, password: string) => app.inject({ method: "POST", url: "/auth/sign-in", payload: { email, password } });
  const me = (token?: string) => app.inject({ method: "GET", url: "/me", headers: token === undefined ? {} : { authorization: `Bearer ${token}` } });

  describe("POST /auth/sign-up", () => {
    it("creates an account and signs it in", async () => {
      const response = await signUp("ana@example.com", "fretwork123");
      expect(response.statusCode).toBe(201);
      const { token, email } = response.json();
      expect(email).toBe("ana@example.com");
      expect((await me(token)).json()).toEqual({ email: "ana@example.com" });
    });

    it("keeps the email lower-cased", async () => {
      const response = await signUp("  Ana@Example.COM ", "fretwork123");
      expect(response.json().email).toBe("ana@example.com");
      expect((await me(response.json().token)).json()).toEqual({ email: "ana@example.com" });
    });

    it("never stores the password itself, and salts each hash", async () => {
      await signUp("ana@example.com", "fretwork123");
      await signUp("bo@example.com", "fretwork123");
      const rows = database.$client.prepare("SELECT * FROM accounts").all() as Record<string, unknown>[];
      expect(JSON.stringify(rows)).not.toContain("fretwork123");
      expect(rows[0]!.password_hash).not.toBe(rows[1]!.password_hash);
    });

    it("refuses an email that already has an account, in any case", async () => {
      await signUp("ana@example.com", "fretwork123");
      const response = await signUp("ANA@example.com", "another-password");
      expect(response.statusCode).toBe(409);
      expect(response.json()).toEqual({ message: "That email already has an account." });
    });

    it("gives the second of two sign-ups at once with the same email the taken-email answer", async () => {
      const answers = await Promise.all([signUp("ana@example.com", "fretwork123"), signUp("ana@example.com", "fretwork456")]);
      expect(answers.map((response) => response.statusCode).sort()).toEqual([201, 409]);
      expect(answers.find((response) => response.statusCode === 409)!.json()).toEqual({ message: "That email already has an account." });
    });

    it("makes no account when its ready-made exercises can't be added, so the email can sign up again", async () => {
      database.$client.exec("DROP TABLE exercises");
      expect((await signUp("ana@example.com", "fretwork123")).statusCode).toBe(500);
      expect((await signIn("ana@example.com", "fretwork123")).statusCode).toBe(401);
    });

    it("refuses a password under 8 characters", async () => {
      const response = await signUp("ana@example.com", "1234567");
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ message: "Password needs at least 8 characters." });
    });

    it("takes a password of exactly 8 characters", async () => {
      expect((await signUp("ana@example.com", "12345678")).statusCode).toBe(201);
    });

    it("refuses a request without a body", async () => {
      const response = await app.inject({ method: "POST", url: "/auth/sign-up" });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ message: "Enter your email address." });
    });

    it("refuses something that isn't an email", async () => {
      const response = await signUp("ana", "fretwork123");
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ message: "Enter your email address." });
    });

    it("never stores the session's token itself", async () => {
      const { token } = (await signUp("ana@example.com", "fretwork123")).json();
      const rows = database.$client.prepare("SELECT * FROM sessions").all();
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain(token);
    });
  });

  describe("POST /auth/sign-in", () => {
    beforeEach(async () => {
      await signUp("ana@example.com", "fretwork123");
    });

    it("signs in with the right password, whatever the email's case", async () => {
      const response = await signIn("Ana@Example.com", "fretwork123");
      expect(response.statusCode).toBe(200);
      expect(response.json().email).toBe("ana@example.com");
      expect((await me(response.json().token)).json()).toEqual({ email: "ana@example.com" });
    });

    it("gives every sign-in its own session", async () => {
      const first = (await signIn("ana@example.com", "fretwork123")).json().token;
      const second = (await signIn("ana@example.com", "fretwork123")).json().token;
      expect(first).not.toBe(second);
    });

    it("refuses a wrong password", async () => {
      const response = await signIn("ana@example.com", "fretwork124");
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ message: "Wrong email or password." });
    });

    it("refuses an email without an account with the same words", async () => {
      const response = await signIn("bo@example.com", "fretwork123");
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ message: "Wrong email or password." });
    });

    it("refuses a request without a body", async () => {
      const response = await app.inject({ method: "POST", url: "/auth/sign-in" });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ message: "Enter your email address." });
    });

    it("refuses an empty password", async () => {
      const response = await signIn("ana@example.com", "");
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ message: "Enter your password." });
    });
  });

  describe("GET /me", () => {
    it("refuses a request without a token", async () => {
      const response = await me();
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ message: "Sign in first." });
    });

    it("refuses an unknown token", async () => {
      await signUp("ana@example.com", "fretwork123");
      const response = await me("not-a-token");
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ message: "Sign in first." });
    });

    it("refuses a header that isn't Bearer", async () => {
      const { token } = (await signUp("ana@example.com", "fretwork123")).json();
      const response = await app.inject({ method: "GET", url: "/me", headers: { authorization: `Basic ${token}` } });
      expect(response.statusCode).toBe(401);
    });
  });

  describe("POST /auth/sign-out", () => {
    it("ends the session, and only that one", async () => {
      const { token } = (await signUp("ana@example.com", "fretwork123")).json();
      const other = (await signIn("ana@example.com", "fretwork123")).json().token;
      const response = await app.inject({ method: "POST", url: "/auth/sign-out", headers: { authorization: `Bearer ${token}` } });
      expect(response.statusCode).toBe(204);
      expect((await me(token)).statusCode).toBe(401);
      expect((await me(other)).statusCode).toBe(200);
    });

    it("needs a session", async () => {
      const response = await app.inject({ method: "POST", url: "/auth/sign-out" });
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ message: "Sign in first." });
    });
  });
});

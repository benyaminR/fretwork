import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app";
import { openDatabase } from "../../database/database";

describe("GET /health", () => {
  let app: FastifyInstance;
  beforeEach(() => {
    app = buildApp({ database: openDatabase(":memory:") });
  });
  afterEach(() => app.close());

  it("answers ok", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
  });
});

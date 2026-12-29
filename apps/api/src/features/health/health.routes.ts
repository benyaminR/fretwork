import type { HealthResponse } from "@fretwork/shared";
import type { FastifyInstance } from "fastify";

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async (): Promise<HealthResponse> => ({ ok: true }));
}

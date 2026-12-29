import { z } from "zod";

// GET /health: the backend is up.
export const healthResponse = z.object({ ok: z.literal(true) });
export type HealthResponse = z.infer<typeof healthResponse>;

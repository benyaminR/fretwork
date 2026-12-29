import Fastify, { type FastifyInstance } from "fastify";
import type { Database } from "./database/database";
import { authRoutes } from "./features/auth/auth.routes";
import { exercisesRoutes } from "./features/exercises/exercises.routes";
import { healthRoutes } from "./features/health/health.routes";
import { historyRoutes } from "./features/history/history.routes";
import { programsRoutes } from "./features/programs/programs.routes";

declare module "fastify" {
  interface FastifyInstance {
    database: Database;
  }
}

export interface AppOptions {
  database: Database;
  logger?: boolean;
}

export function buildApp({ database, logger }: AppOptions): FastifyInstance {
  const app = Fastify({ logger });
  app.decorate("database", database);
  app.register(healthRoutes);
  app.register(authRoutes);
  app.register(exercisesRoutes);
  app.register(historyRoutes);
  app.register(programsRoutes);
  return app;
}

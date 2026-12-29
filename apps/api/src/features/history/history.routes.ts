import { historyEntryRequest, historyQuery, type ErrorResponse, type HistoryEntry } from "@fretwork/shared";
import type { FastifyInstance } from "fastify";
import { requireSession } from "../auth/auth.routes";
import { historyService } from "./history.service";

const notFound: ErrorResponse = { message: "That exercise isn't in your library." };

export async function historyRoutes(app: FastifyInstance) {
  const history = historyService(app.database);

  app.get("/history", { preHandler: requireSession }, async (request, reply) => {
    const query = historyQuery.safeParse(request.query ?? {});
    if (!query.success) return reply.code(400).send({ message: query.error.issues[0]!.message } satisfies ErrorResponse);
    return reply.send(history.list(request.account.id, query.data.exerciseId) satisfies HistoryEntry[]);
  });

  app.post("/history", { preHandler: requireSession }, async (request, reply) => {
    const body = historyEntryRequest.safeParse(request.body ?? {});
    if (!body.success) return reply.code(400).send({ message: body.error.issues[0]!.message } satisfies ErrorResponse);
    const entry = history.add(request.account.id, body.data);
    return entry ? reply.code(201).send(entry) : reply.code(404).send(notFound);
  });
}

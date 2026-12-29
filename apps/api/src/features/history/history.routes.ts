import { historyEntryRequest, type ErrorResponse } from "@fretwork/shared";
import type { FastifyInstance } from "fastify";
import { requireSession } from "../auth/auth.routes";
import { historyService } from "./history.service";

const notFound: ErrorResponse = { message: "That exercise isn't in your library." };

export async function historyRoutes(app: FastifyInstance) {
  const history = historyService(app.database);

  app.post("/history", { preHandler: requireSession }, async (request, reply) => {
    const body = historyEntryRequest.safeParse(request.body ?? {});
    if (!body.success) return reply.code(400).send({ message: body.error.issues[0]!.message } satisfies ErrorResponse);
    const entry = history.add(request.account.id, body.data);
    return entry ? reply.code(201).send(entry) : reply.code(404).send(notFound);
  });
}

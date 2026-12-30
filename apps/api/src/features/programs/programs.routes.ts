import { programRequest, type ErrorResponse, type Program } from "@fretwork/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { requireSession } from "../auth/auth.routes";
import { notInLibrary, programsService } from "./programs.service";

const notFound: ErrorResponse = { message: "That program isn't one of yours." };
const notInLibraryMessage: ErrorResponse = { message: "Add exercises from your library." };

type WithId = FastifyRequest<{ Params: { id: string } }>;

/** The id in the path, when it is one; no program has another. */
const idOf = (request: WithId) => (/^\d+$/.test(request.params.id) ? Number(request.params.id) : undefined);

export async function programsRoutes(app: FastifyInstance) {
  const programs = programsService(app.database);

  const parse = (body: unknown, reply: FastifyReply) => {
    const result = programRequest.safeParse(body ?? {});
    if (result.success) return result.data;
    reply.code(400).send({ message: result.error.issues[0]!.message } satisfies ErrorResponse);
  };

  const sendSaved = (reply: FastifyReply, status: number, saved: Program | undefined | typeof notInLibrary) => {
    if (saved === notInLibrary) return reply.code(400).send(notInLibraryMessage);
    return saved ? reply.code(status).send(saved) : reply.code(404).send(notFound);
  };

  app.get("/programs", { preHandler: requireSession }, async (request): Promise<Program[]> => programs.list(request.account.id));

  app.post("/programs", { preHandler: requireSession }, async (request, reply) => {
    const body = parse(request.body, reply);
    return body ? sendSaved(reply, 201, programs.create(request.account.id, body)) : reply;
  });

  app.get("/programs/:id", { preHandler: requireSession }, async (request: WithId, reply) => {
    const id = idOf(request);
    return sendSaved(reply, 200, id === undefined ? undefined : programs.find(request.account.id, id));
  });

  app.put("/programs/:id", { preHandler: requireSession }, async (request: WithId, reply) => {
    const body = parse(request.body, reply);
    if (!body) return reply;
    const id = idOf(request);
    return sendSaved(reply, 200, id === undefined ? undefined : programs.update(request.account.id, id, body));
  });

  app.delete("/programs/:id", { preHandler: requireSession }, async (request: WithId, reply) => {
    const id = idOf(request);
    if (id === undefined || !programs.remove(request.account.id, id)) return reply.code(404).send(notFound);
    return reply.code(204).send();
  });
}

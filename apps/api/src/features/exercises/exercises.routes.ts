import { exerciseRequest, type ErrorResponse, type Exercise } from "@fretwork/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { requireSession } from "../auth/auth.routes";
import { exercisesService } from "./exercises.service";

const notFound: ErrorResponse = { message: "That exercise isn't in your library." };

type WithId = FastifyRequest<{ Params: { id: string } }>;

/** The id in the path, when it is one; no exercise has another. */
const idOf = (request: WithId) => (/^\d+$/.test(request.params.id) ? Number(request.params.id) : undefined);

export async function exercisesRoutes(app: FastifyInstance) {
  const exercises = exercisesService(app.database);

  const parse = (body: unknown, reply: FastifyReply) => {
    const result = exerciseRequest.safeParse(body ?? {});
    if (result.success) return result.data;
    reply.code(400).send({ message: result.error.issues[0]!.message } satisfies ErrorResponse);
  };

  const sendFound = (reply: FastifyReply, found: Exercise | undefined) => (found ? reply.send(found) : reply.code(404).send(notFound));

  app.get("/exercises", { preHandler: requireSession }, async (request): Promise<Exercise[]> => exercises.list(request.account.id));

  app.post("/exercises", { preHandler: requireSession }, async (request, reply) => {
    const body = parse(request.body, reply);
    return body ? reply.code(201).send(exercises.create(request.account.id, body)) : reply;
  });

  app.get("/exercises/:id", { preHandler: requireSession }, async (request: WithId, reply) => {
    const id = idOf(request);
    return sendFound(reply, id === undefined ? undefined : exercises.find(request.account.id, id));
  });

  app.put("/exercises/:id", { preHandler: requireSession }, async (request: WithId, reply) => {
    const body = parse(request.body, reply);
    if (!body) return reply;
    const id = idOf(request);
    return sendFound(reply, id === undefined ? undefined : exercises.update(request.account.id, id, body));
  });

  app.delete("/exercises/:id", { preHandler: requireSession }, async (request: WithId, reply) => {
    const id = idOf(request);
    if (id === undefined || !exercises.remove(request.account.id, id)) return reply.code(404).send(notFound);
    return reply.code(204).send();
  });
}

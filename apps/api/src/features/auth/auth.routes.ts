import { signInRequest, signUpRequest, type AuthResponse, type ErrorResponse, type MeResponse } from "@fretwork/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import { AuthError, authService, type Account } from "./auth.service";

declare module "fastify" {
  interface FastifyRequest {
    /** The signed-in account, set by `requireSession`. */
    account: Account;
    sessionToken: string;
  }
}

const statusOf = { emailTaken: 409, wrongEmailOrPassword: 401 } as const;

const tokenOf = (request: FastifyRequest) => /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];

/** A preHandler for every route that needs a session: it refuses the request without a known `Authorization: Bearer` token. */
export async function requireSession(request: FastifyRequest, reply: FastifyReply) {
  const token = tokenOf(request);
  const account = token === undefined ? undefined : authService(request.server.database).accountOfToken(token);
  if (!token || !account) return reply.code(401).send({ message: "Sign in first." } satisfies ErrorResponse);
  request.account = account;
  request.sessionToken = token;
}

export async function authRoutes(app: FastifyInstance) {
  const auth = authService(app.database);

  const parse = <T extends z.ZodType>(schema: T, body: unknown, reply: FastifyReply): z.infer<T> | undefined => {
    const result = schema.safeParse(body ?? {});
    if (result.success) return result.data;
    reply.code(400).send({ message: result.error.issues[0]!.message } satisfies ErrorResponse);
  };

  const answer = async (reply: FastifyReply, status: number, signedIn: () => Promise<AuthResponse>) => {
    try {
      return reply.code(status).send(await signedIn());
    } catch (error) {
      if (!(error instanceof AuthError)) throw error;
      return reply.code(statusOf[error.problem]).send({ message: error.message } satisfies ErrorResponse);
    }
  };

  app.post("/auth/sign-up", async (request, reply) => {
    const body = parse(signUpRequest, request.body, reply);
    if (body) return answer(reply, 201, () => auth.signUp(body.email, body.password));
    return reply;
  });

  app.post("/auth/sign-in", async (request, reply) => {
    const body = parse(signInRequest, request.body, reply);
    if (body) return answer(reply, 200, () => auth.signIn(body.email, body.password));
    return reply;
  });

  app.post("/auth/sign-out", { preHandler: requireSession }, async (request, reply) => {
    auth.signOut(request.sessionToken);
    return reply.code(204).send();
  });

  app.get("/me", { preHandler: requireSession }, async (request): Promise<MeResponse> => ({ email: request.account.email }));
}

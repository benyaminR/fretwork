import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { authRepository } from "./auth.repository";

const hashOf = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;
const hashLength = 64;

export type AuthProblem = "emailTaken" | "wrongEmailOrPassword";

export class AuthError extends Error {
  constructor(
    readonly problem: AuthProblem,
    message: string,
  ) {
    super(message);
  }
}

export interface Account {
  id: number;
  email: string;
}

/** Accounts and sessions: emails come in already lower-cased by the shared schemas. */
export function authService(database: Parameters<typeof authRepository>[0]) {
  const repository = authRepository(database);

  const startSession = (account: Account) => {
    const token = randomBytes(32).toString("base64url");
    repository.insertSession(token, account.id);
    return { token, email: account.email };
  };

  return {
    async signUp(email: string, password: string) {
      if (repository.findUserByEmail(email)) throw new AuthError("emailTaken", "That email already has an account.");
      const passwordSalt = randomBytes(16).toString("hex");
      const passwordHash = (await hashOf(password, passwordSalt, hashLength)).toString("hex");
      return startSession(repository.insertUser({ email, passwordSalt, passwordHash }));
    },

    async signIn(email: string, password: string) {
      const user = repository.findUserByEmail(email);
      const isRight = user !== undefined && timingSafeEqual(await hashOf(password, user.passwordSalt, hashLength), Buffer.from(user.passwordHash, "hex"));
      if (!user || !isRight) throw new AuthError("wrongEmailOrPassword", "Wrong email or password.");
      return startSession(user);
    },

    signOut: (token: string) => repository.deleteSession(token),

    accountOfToken(token: string): Account | undefined {
      const user = repository.findUserOfSession(token);
      return user && { id: user.id, email: user.email };
    },
  };
}

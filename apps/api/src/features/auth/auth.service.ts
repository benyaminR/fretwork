import type { AuthResponse, SignInRequest, SignUpRequest } from "@fretwork/shared";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { exercisesService } from "../exercises/exercises.service";
import { authRepository } from "./auth.repository";

/** The database the repository opens on: the layer rules keep the service from importing it. */
type Database = Parameters<typeof authRepository>[0];

const hashOf = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;
const hashLength = 64;
const newSalt = () => randomBytes(16).toString("hex");
/** Sessions are kept by the SHA-256 of their token, so the database alone signs no one in. */
const tokenHashOf = (token: string) => createHash("sha256").update(token).digest("hex");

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
export function authService(database: Database) {
  const repository = authRepository(database);

  const startSession = (account: Account): AuthResponse => {
    const token = randomBytes(32).toString("base64url");
    repository.insertSession(tokenHashOf(token), account.id);
    return { token, email: account.email };
  };

  return {
    async signUp({ email, password }: SignUpRequest) {
      const passwordSalt = newSalt();
      const passwordHash = (await hashOf(password, passwordSalt, hashLength)).toString("hex");
      // Looked up after the hash, so that no other sign-up can come between the look-up and the insert.
      if (repository.findAccountByEmail(email)) throw new AuthError("emailTaken", "That email already has an account.");
      // One transaction, so that an account never exists without its ready-made exercises.
      const account = database.$client.transaction(() => {
        const newAccount = repository.insertAccount({ email, passwordSalt, passwordHash });
        exercisesService(database).addReadyMade(newAccount.id);
        return newAccount;
      })();
      return startSession(account);
    },

    async signIn({ email, password }: SignInRequest) {
      const account = repository.findAccountByEmail(email);
      // An unknown email is hashed too, so that the time of the answer tells no one which emails have an account.
      const hash = await hashOf(password, account?.passwordSalt ?? newSalt(), hashLength);
      if (!account || !timingSafeEqual(hash, Buffer.from(account.passwordHash, "hex"))) throw new AuthError("wrongEmailOrPassword", "Wrong email or password.");
      return startSession(account);
    },

    signOut: (token: string) => repository.deleteSession(tokenHashOf(token)),

    findAccountByEmail(email: string): Account | undefined {
      const account = repository.findAccountByEmail(email);
      return account && { id: account.id, email: account.email };
    },

    findAccountOfToken(token: string): Account | undefined {
      const account = repository.findAccountOfSession(tokenHashOf(token));
      return account && { id: account.id, email: account.email };
    },
  };
}

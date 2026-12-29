import { z } from "zod";

const enterEmail = "Enter your email address.";
const shortPassword = "Password needs at least 8 characters.";
const enterPassword = "Enter your password.";

// Emails are kept trimmed and lower-cased, so that one address is one account.
const email = z.string({ error: enterEmail }).trim().toLowerCase().pipe(z.email({ error: enterEmail }));

// POST /auth/sign-up
export const signUpRequest = z.object({
  email,
  password: z.string({ error: shortPassword }).min(8, { error: shortPassword }),
});
export type SignUpRequest = z.infer<typeof signUpRequest>;

// POST /auth/sign-in
export const signInRequest = z.object({
  email,
  password: z.string({ error: enterPassword }).min(1, { error: enterPassword }),
});
export type SignInRequest = z.infer<typeof signInRequest>;

// The answer to sign-up and sign-in: the session's token, sent from then on as `Authorization: Bearer <token>`.
export const authResponse = z.object({ token: z.string().min(1), email: z.string() });
export type AuthResponse = z.infer<typeof authResponse>;

// GET /me
export const meResponse = z.object({ email: z.string() });
export type MeResponse = z.infer<typeof meResponse>;

import { z } from "zod";

// Emails are kept trimmed and lower-cased, so that one address is one account.
const email = z.string({ error: "Enter your email address." }).trim().toLowerCase().pipe(z.email({ error: "Enter your email address." }));

// POST /auth/sign-up
export const signUpRequest = z.object({
  email,
  password: z.string({ error: "Password needs at least 8 characters." }).min(8, { error: "Password needs at least 8 characters." }),
});
export type SignUpRequest = z.infer<typeof signUpRequest>;

// POST /auth/sign-in
export const signInRequest = z.object({
  email,
  password: z.string({ error: "Enter your password." }).min(1, { error: "Enter your password." }),
});
export type SignInRequest = z.infer<typeof signInRequest>;

// The answer to sign-up and sign-in: the session's token, sent from then on as `Authorization: Bearer <token>`.
export const authResponse = z.object({ token: z.string().min(1), email: z.string() });
export type AuthResponse = z.infer<typeof authResponse>;

// GET /me
export const meResponse = z.object({ email: z.string() });
export type MeResponse = z.infer<typeof meResponse>;

// Every refused request: the words to show.
export const errorResponse = z.object({ message: z.string() });
export type ErrorResponse = z.infer<typeof errorResponse>;

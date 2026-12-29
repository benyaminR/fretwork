# Fretwork

A personal guitar practice app for the iPhone simulator: `apps/mobile` (Expo + Expo Router, a dev build), `apps/api` (Fastify, SQLite through Drizzle) and `packages/shared` (zod schemas of every request and response). npm workspaces, Node 22 (`.nvmrc`), strict TypeScript everywhere. The words of the domain are in `GLOSSARY.md`: use them in code and text.

## Commands

From the repo root:

- `npm ci`: install from `package-lock.json`.
- `npm run gate`: typecheck, then lint, then the tests, over every workspace. It must pass before any change is done.
- `npm run start -w apps/api`: the backend on `PORT` (default 3000) with the database `DATABASE_FILE` (default `apps/api/fretwork.db`).
- `npm run seed -w apps/api`: runs the missing migrations and creates the test login `test@fretwork.test` / `fretwork123` in the database `DATABASE_FILE` names when it is missing. Safe to run again.
- `npm run migration -w apps/api`: after a change to `apps/api/src/database/schema.ts`, writes the migration; commit it with the change.
- `npx expo run:ios` in `apps/mobile`: builds the dev build and opens it on the simulator; `npm run start -w apps/mobile` serves it afterwards.
- `npm run mutation -w <workspace>`: Stryker for one workspace (at least 80 % of mutants killed). The root has no script for it.
- One test file: `npx vitest run <file>` in `apps/api` or `packages/shared`, `npx jest <file>` in `apps/mobile`.

## Where code goes

By feature (`auth`, `exercises`, `programs`, `run`, `detection`, `history`, `tuner`, and `health` for the backend's own check), never by kind of file. ESLint enforces the layers; its layer rules stay the last blocks of `eslint.config.mjs`.

- `apps/api/src/server.ts` only starts it; `src/app.ts` builds the app, one `register()` per feature.
- `apps/api/src/features/<feature>/`: `<feature>.routes.ts` (HTTP only, calls the service), `<feature>.service.ts` (the rules, plain TypeScript), `<feature>.repository.ts` (every query of the feature). Leave out a layer with nothing to do. One feature uses another only through its service. A route that needs a session takes `{ preHandler: requireSession }` from `features/auth/auth.routes.ts` and finds the signed-in account in `request.account`.
- `apps/api/src/database/`: `schema.ts` holds the tables in Drizzle's words; `database.ts` opens the file and runs missing migrations (also in the tests' `:memory:` database). Never write `CREATE TABLE` or `ALTER TABLE` by hand; never edit a migration that is on the main branch. Queries go through Drizzle.
- `apps/mobile/src/app/`: routes only, each file shows one screen of a feature; no tests here. A new screen also goes in the signed-in group of `features/auth/session-layout.tsx`, so that it needs a session.
- `apps/mobile/src/features/<feature>/`: its screens, components, hooks and calculations. `src/components/` is what several features show, `src/api/` the one client of the backend, `src/lib/` small helpers. A file stays in its feature until a second one needs it.
- `apps/mobile/src/theme.ts`: the Amber colours and the type (heavy headings, wide-spaced uppercase labels, Menlo for numbers). Use it; write no colour by hand.
- `packages/shared/src/<feature>.ts`: the requests and responses of that feature.

## Settings

- The app finds the backend through the `apiUrl` launch argument, else `EXPO_PUBLIC_API_URL`, else `http://localhost:3000` (`apps/mobile/src/api/api-url.ts`).
- In the simulator, the `testMicFile` launch argument (a full path, such as `apps/mobile/test-sounds/a-minor-pentatonic.wav`) makes the app hear that sound file instead of the microphone (`apps/mobile/src/features/run/device-audio-engine.ts`).
- The backend reads `PORT` and `DATABASE_FILE`. `start`, `dev` and `seed` load the git-ignored root `.env` when it exists (an empty value counts as unset), and a secret is only ever read by the backend, from there; `.env.example` names each one without its value.

## Tests

- Backend: through its routes with Fastify's `inject()` and `openDatabase(":memory:")` (Vitest).
- App: through its screens with `renderRouter` from `expo-router/testing-library` and a fake `fetch` (Jest with `jest-expo`).
- Shared: the schemas (Vitest).
- A calculation also gets tests of its own, at its limits. No test needs the network, a microphone, a secret or Docker, or depends on the time of day.
- Test first: red, then green, one slice at a time. Never weaken a check to pass it.

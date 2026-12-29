import { z } from "zod";

const giveName = "Give the program a name.";
const listExercises = "List the program's exercises.";

const name = z.string({ error: giveName }).trim().min(1, { error: giveName }).max(200, { error: "Keep the name to 200 characters." });
/** The exercises in the order they are played; the same one may come more than once. */
const exerciseIds = z.array(z.int({ error: listExercises }), { error: listExercises });

// POST /programs and PUT /programs/:id: the name and the exercises in order, all from the library.
export const programRequest = z.object({ name, exerciseIds });
export type ProgramRequest = z.infer<typeof programRequest>;

// GET /programs/:id, and the answer to POST and PUT.
export const program = z.object({ id: z.int(), name: z.string(), exerciseIds: z.array(z.int()) });
export type Program = z.infer<typeof program>;

// GET /programs: the account's programs, oldest first.
export const programList = z.array(program);

import { z } from "zod";

// Every refused request: the words to show.
export const errorResponse = z.object({ message: z.string() });
export type ErrorResponse = z.infer<typeof errorResponse>;

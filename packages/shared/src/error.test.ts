import { describe, expect, it } from "vitest";
import { errorResponse } from "./error";

describe("errorResponse", () => {
  it("carries the words to show", () => {
    expect(errorResponse.parse({ message: "Wrong email or password." })).toEqual({ message: "Wrong email or password." });
    expect(errorResponse.safeParse({}).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { program, programList, programRequest } from "./programs";

const messagesOf = (body: unknown) => programRequest.safeParse(body).error?.issues.map((issue) => issue.message);

describe("programRequest", () => {
  it("takes a name and the exercises in order, the same one more than once, or none", () => {
    expect(programRequest.parse({ name: "Morning warm-up", exerciseIds: [14, 1, 6, 1] })).toEqual({ name: "Morning warm-up", exerciseIds: [14, 1, 6, 1] });
    expect(programRequest.parse({ name: "Empty", exerciseIds: [] })).toEqual({ name: "Empty", exerciseIds: [] });
  });

  it("trims the name, and refuses an empty or very long one", () => {
    expect(programRequest.parse({ name: "  Sunday jam ", exerciseIds: [] }).name).toBe("Sunday jam");
    expect(messagesOf({ name: "  ", exerciseIds: [] })).toEqual(["Give the program a name."]);
    expect(messagesOf({ exerciseIds: [] })).toEqual(["Give the program a name."]);
    expect(programRequest.safeParse({ name: "x".repeat(200), exerciseIds: [] }).success).toBe(true);
    expect(messagesOf({ name: "x".repeat(201), exerciseIds: [] })).toEqual(["Keep the name to 200 characters."]);
  });

  it("refuses exercises that aren't a list of ids", () => {
    expect(messagesOf({ name: "Jam" })).toEqual(["List the program's exercises."]);
    expect(messagesOf({ name: "Jam", exerciseIds: [1, 2.5] })).toEqual(["List the program's exercises."]);
    expect(messagesOf({ name: "Jam", exerciseIds: ["1"] })).toEqual(["List the program's exercises."]);
  });
});

describe("program", () => {
  it("is a saved program with its id, name and exercises in order", () => {
    const saved = { id: 3, name: "Morning warm-up", exerciseIds: [14, 1] };
    expect(program.parse(saved)).toEqual(saved);
    expect(programList.parse([saved])).toEqual([saved]);
    expect(program.safeParse({ id: 3, name: "Jam" }).success).toBe(false);
  });
});

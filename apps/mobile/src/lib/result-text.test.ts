import { programLabel, resultLabel } from "./result-text";

describe("resultLabel", () => {
  const entry = { status: "finished", result: 28, target: 30, unit: "changes" } as const;

  it("is the count against the target in its unit", () => {
    expect(resultLabel(entry)).toBe("28 / 30 changes");
  });

  it("is the count in its unit without a target", () => {
    expect(resultLabel({ ...entry, target: null })).toBe("28 changes");
  });

  it("is Done, Stopped or Skipped", () => {
    expect(resultLabel({ ...entry, result: "done", target: null, unit: null })).toBe("Done");
    expect(resultLabel({ ...entry, status: "stopped", result: null })).toBe("Stopped");
    expect(resultLabel({ ...entry, status: "skipped", result: null })).toBe("Skipped");
  });
});

describe("programLabel", () => {
  it("is the program, or On its own", () => {
    expect(programLabel({ programName: "Morning warm-up" })).toBe("Morning warm-up");
    expect(programLabel({ programName: null })).toBe("On its own");
  });
});

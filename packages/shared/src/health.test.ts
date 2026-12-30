import { describe, expect, it } from "vitest";
import { healthResponse } from "./health";

describe("healthResponse", () => {
  it("accepts a backend that is up", () => {
    expect(healthResponse.parse({ ok: true })).toEqual({ ok: true });
  });

  it("rejects anything but ok: true", () => {
    expect(healthResponse.safeParse({ ok: false }).success).toBe(false);
    expect(healthResponse.safeParse({}).success).toBe(false);
  });
});

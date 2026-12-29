import { clock } from "./clock";

describe("clock", () => {
  it("writes minutes and two-digit seconds", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(9)).toBe("0:09");
    expect(clock(59)).toBe("0:59");
    expect(clock(60)).toBe("1:00");
    expect(clock(75)).toBe("1:15");
    expect(clock(3600)).toBe("60:00");
  });
});

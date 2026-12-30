import { colors } from "../theme";
import { resultColor } from "./result-mark";

describe("resultColor", () => {
  it("is red when the target was missed", () => {
    expect(resultColor({ status: "finished", hit: false })).toBe(colors.bad);
  });

  it("is the text colour when the target was hit or there was none", () => {
    expect(resultColor({ status: "finished", hit: true })).toBe(colors.text);
    expect(resultColor({ status: "finished", hit: null })).toBe(colors.text);
  });

  it("is muted when stopped or skipped, even with a missed target", () => {
    expect(resultColor({ status: "stopped", hit: false })).toBe(colors.muted);
    expect(resultColor({ status: "skipped", hit: null })).toBe(colors.muted);
  });
});

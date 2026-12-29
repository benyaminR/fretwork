import { dropIndex } from "./drop-index";

describe("dropIndex", () => {
  const step = 76;

  it("stays put when the row moved less than half a row", () => {
    expect(dropIndex({ from: 2, count: 5, movedBy: 0, step })).toBe(2);
    expect(dropIndex({ from: 2, count: 5, movedBy: 37, step })).toBe(2);
    expect(dropIndex({ from: 2, count: 5, movedBy: -37, step })).toBe(2);
  });

  it("moves one row from half a row on, either way", () => {
    expect(dropIndex({ from: 2, count: 5, movedBy: 38, step })).toBe(3);
    expect(dropIndex({ from: 2, count: 5, movedBy: -39, step })).toBe(1);
    expect(dropIndex({ from: 2, count: 5, movedBy: 2 * step, step })).toBe(4);
  });

  it("lands on the first or the last row when dragged past them", () => {
    expect(dropIndex({ from: 2, count: 5, movedBy: -10 * step, step })).toBe(0);
    expect(dropIndex({ from: 2, count: 5, movedBy: 10 * step, step })).toBe(4);
    expect(dropIndex({ from: 0, count: 1, movedBy: step, step })).toBe(0);
  });
});

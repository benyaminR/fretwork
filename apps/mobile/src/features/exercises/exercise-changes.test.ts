import { announceExerciseChange, onExerciseChange } from "./exercise-changes";

describe("exercise changes", () => {
  it("tells each listener of every change until it stops listening", () => {
    const first = jest.fn();
    const second = jest.fn();
    const stopFirst = onExerciseChange(first);
    const stopSecond = onExerciseChange(second);
    announceExerciseChange();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    stopFirst();
    announceExerciseChange();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    stopSecond();
  });

  it("tells nobody when nobody listens", () => {
    expect(() => announceExerciseChange()).not.toThrow();
  });
});

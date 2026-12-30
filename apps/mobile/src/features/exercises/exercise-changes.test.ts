import { announceExerciseChanged, onExerciseChanged } from "./exercise-changes";

describe("exercise changes", () => {
  it("tells each listener of every change until it stops listening", () => {
    const first = jest.fn();
    const second = jest.fn();
    const stopFirst = onExerciseChanged(first);
    const stopSecond = onExerciseChanged(second);
    announceExerciseChanged();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    stopFirst();
    announceExerciseChanged();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    stopSecond();
  });

  it("tells nobody when nobody listens", () => {
    expect(() => announceExerciseChanged()).not.toThrow();
  });
});

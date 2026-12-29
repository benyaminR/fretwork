import { renderRouter, screen } from "expo-router/testing-library";
import { ExercisesScreen } from "./exercises-screen";

describe("ExercisesScreen", () => {
  it("opens on Fretwork", async () => {
    await renderRouter({ index: ExercisesScreen });
    expect(screen.getByText("Fretwork")).toBeOnTheScreen();
  });
});

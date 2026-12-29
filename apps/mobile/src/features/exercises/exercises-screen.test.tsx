import { renderRouter, screen } from "expo-router/testing-library";
import { colors } from "../../theme";
import { ExercisesScreen } from "./exercises-screen";

describe("ExercisesScreen", () => {
  it("opens on Fretwork, on the dark Amber ground", async () => {
    await renderRouter({ index: ExercisesScreen });
    expect(screen.getByRole("header", { name: "Fretwork" })).toBeOnTheScreen();
    expect(screen.getByTestId("exercises-screen")).toHaveStyle({ backgroundColor: colors.ground });
  });
});

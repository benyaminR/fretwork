import * as SecureStore from "expo-secure-store";
import { useTheme } from "expo-router";
import { renderRouter, screen } from "expo-router/testing-library";
import { Text } from "react-native";
import { colors } from "../../theme";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { SessionLayout } from "./session-layout";

describe("SessionLayout", () => {
  beforeEach(() => SecureStore.deleteItemAsync("fretwork.session"));

  it("puts the app's dark ground behind every screen, so that none flashes light grey while screens close", async () => {
    const Ground = () => <Text>{String(useTheme().colors.background)}</Text>;
    await renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "sign-in": Ground }, { initialUrl: "/" });
    expect(await screen.findByText(colors.ground)).toBeOnTheScreen();
  });
});

import * as SecureStore from "expo-secure-store";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { installFakeBackend, library, morningWarmUp, sundayJam } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { ProgramRunScreen } from "../run/program-run-screen";
import { ProgramScreen } from "./program-screen";

const renderApp = () =>
  renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "program/[id]": ProgramScreen, "run/program/[id]": ProgramRunScreen, "sign-in": SignInScreen }, { initialUrl: "/" });

const showPrograms = async () => {
  await renderApp();
  await fireEvent.press(await screen.findByRole("tab", { name: "Programs" }));
};

describe("the Programs list", () => {
  beforeEach(async () => {
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
  });

  it("is behind a switch between EXERCISES and PROGRAMS on the Exercises screen", async () => {
    installFakeBackend(library, [morningWarmUp]);
    await renderApp();
    expect(await screen.findByRole("tab", { name: "Exercises", selected: true })).toHaveStyle({ backgroundColor: colors.accent });
    expect(screen.getByRole("tab", { name: "Programs", selected: false })).toBeOnTheScreen();
    expect(within(screen.getByRole("tab", { name: "Exercises" })).getByText("Exercises")).toHaveStyle({ textTransform: "uppercase" });
    await fireEvent.press(screen.getByRole("tab", { name: "Programs" }));
    expect(screen.getByRole("tab", { name: "Programs", selected: true })).toHaveStyle({ backgroundColor: colors.accent });
    expect(screen.getByRole("header", { name: "Programs" })).toBeOnTheScreen();
    expect(await screen.findByText("Morning warm-up")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Exercises" }));
    expect(screen.getByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    expect(await screen.findByText("Chord changes · 2")).toBeOnTheScreen();
  });

  it("shows a row per program: its name, how many exercises and how long, their names, and ▶", async () => {
    installFakeBackend(library, [morningWarmUp, sundayJam]);
    await showPrograms();
    const morning = await screen.findByRole("button", { name: /^Morning warm-up/ });
    expect(within(morning).getByText("4 exercises · 7:00")).toHaveStyle({ fontFamily: "Menlo" });
    expect(within(morning).getByText("Chromatic warm-up  ·  G ↔ C  ·  A minor pentatonic  ·  Chord memory")).toHaveProp("numberOfLines", 1);
    expect(within(morning).getByRole("button", { name: "Play Morning warm-up" })).toHaveStyle({ backgroundColor: colors.accent, width: 52 });
    const jam = screen.getByRole("button", { name: /^Sunday jam/ });
    expect(within(jam).getByText("2 exercises · 4:55")).toBeOnTheScreen();
    expect(within(jam).getByText("Wonderwall  ·  G ↔ D")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New program" })).toBeOnTheScreen();
  });

  it("says a program without exercises is empty", async () => {
    installFakeBackend(library, [{ id: 3, name: "Later", exerciseIds: [] }]);
    await showPrograms();
    expect(await screen.findByText("0 exercises · 0:00")).toBeOnTheScreen();
    expect(screen.getByText("Empty: tap to add exercises")).toBeOnTheScreen();
  });

  it("shows No programs yet with New program when there is none", async () => {
    installFakeBackend(library, []);
    await showPrograms();
    expect(await screen.findByText("No programs yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "New program" }));
    expect(await screen.findByRole("header", { name: "New program" })).toBeOnTheScreen();
  });

  it("opens the program when its row is tapped", async () => {
    installFakeBackend(library, [morningWarmUp]);
    await showPrograms();
    await fireEvent.press(await screen.findByRole("button", { name: /^Morning warm-up/ }));
    expect(await screen.findByRole("header", { name: "Program" })).toBeOnTheScreen();
    expect(await screen.findByDisplayValue("Morning warm-up")).toBeOnTheScreen();
  });

  it("starts the program with ▶, on Next up for its first exercise", async () => {
    installFakeBackend(library, [morningWarmUp]);
    await showPrograms();
    await fireEvent.press(await screen.findByRole("button", { name: "Play Morning warm-up" }));
    expect(await screen.findByText("Next up · 1/4")).toBeOnTheScreen();
    expect(screen.getByText("Chromatic warm-up")).toBeOnTheScreen();
  });

  it("opens a new program from New program at the end of the list", async () => {
    installFakeBackend(library, [morningWarmUp]);
    await showPrograms();
    await fireEvent.press(await screen.findByRole("button", { name: "New program" }));
    expect(await screen.findByRole("header", { name: "New program" })).toBeOnTheScreen();
  });

  it("shows why it couldn't load, and tries again", async () => {
    const backend = installFakeBackend(library, [morningWarmUp]);
    const answer = backend.fetch.getMockImplementation()!;
    backend.fetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/programs")) throw new TypeError("Network request failed");
      return answer(url, init);
    });
    await showPrograms();
    expect(await screen.findByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
    backend.fetch.mockImplementation(answer);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Morning warm-up")).toBeOnTheScreen();
  });
});

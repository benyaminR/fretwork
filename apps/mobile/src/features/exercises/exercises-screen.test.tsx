import * as SecureStore from "expo-secure-store";
import { Alert, type AlertButton } from "react-native";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { aMinorPentatonic, chordMemory, installFakeBackend, gc } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { EditExerciseScreen } from "./edit-exercise-screen";
import { ExerciseScreen } from "./exercise-screen";
import { ExercisesScreen } from "./exercises-screen";

const keepSession = () => act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
const renderApp = () =>
  renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "exercise/[id]": ExerciseScreen, "edit-exercise": EditExerciseScreen, "sign-in": SignInScreen }, { initialUrl: "/" });

describe("ExercisesScreen", () => {
  beforeEach(async () => {
    await SecureStore.deleteItemAsync("fretwork.session");
    installFakeBackend();
  });

  it("shows the title Exercises and a round Account button, on the dark Amber ground", async () => {
    await keepSession();
    await renderApp();
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Account" })).toHaveStyle({ borderRadius: 22, backgroundColor: colors.raised });
    expect(screen.getByTestId("exercises-screen")).toHaveStyle({ backgroundColor: colors.ground });
  });

  it("shows the signed-in email under Account, and Cancel keeps the session", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await keepSession();
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Account" }));
    expect(alert).toHaveBeenCalledWith("Signed in", "ana@example.com", [expect.objectContaining({ text: "Cancel", style: "cancel" }), expect.objectContaining({ text: "Sign out", style: "destructive" })]);
    expect(globalThis.fetch).not.toHaveBeenCalledWith("http://localhost:3000/auth/sign-out", expect.anything());
    alert.mockRestore();
  });

  it("signs out: ends the session on the backend, forgets it and goes to sign-in", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await keepSession();
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Account" }));
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => buttons.find((button) => button.text === "Sign out")!.onPress!());
    expect(await screen.findByRole("header", { name: "Fretwork" })).toBeOnTheScreen();
    expect(globalThis.fetch).toHaveBeenCalledWith("http://localhost:3000/auth/sign-out", expect.objectContaining({ method: "POST", headers: expect.objectContaining({ Authorization: "Bearer token-1" }) }));
    expect(await SecureStore.getItemAsync("fretwork.session")).toBeNull();
    alert.mockRestore();
  });

  it("signs out on the phone even when the backend doesn't answer", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Network request failed");
    }) as jest.Mock;
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await keepSession();
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Account" }));
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => buttons.find((button) => button.text === "Sign out")!.onPress!());
    expect(await screen.findByRole("header", { name: "Fretwork" })).toBeOnTheScreen();
    expect(await SecureStore.getItemAsync("fretwork.session")).toBeNull();
    alert.mockRestore();
  });

  it("loads the library right after signing in", async () => {
    await renderApp();
    await fireEvent.changeText(await screen.findByPlaceholderText("Email"), "ana@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "fretwork123");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Chord changes · 2")).toBeOnTheScreen();
    expect(screen.queryByTestId("loading")).toBeNull();
  });

  describe("the library", () => {
    beforeEach(keepSession);

    it("asks the backend for the library once when it opens", async () => {
      await renderApp();
      await screen.findByText("Chord changes · 2");
      expect((globalThis.fetch as jest.Mock).mock.calls.filter(([url]) => url === "http://localhost:3000/exercises")).toHaveLength(1);
    });

    it("shows one group per kind with its count and + NEW, also for a kind with no exercise", async () => {
      installFakeBackend([gc, chordMemory, { ...gc, id: 9, name: "Am ↔ C", chordA: "Am" }]);
      await renderApp();
      expect(await screen.findByText("Chord changes · 2")).toBeOnTheScreen();
      expect(screen.getByText("Scales · 0")).toBeOnTheScreen();
      expect(screen.getByText("Play-along · 0")).toBeOnTheScreen();
      expect(screen.getByText("Custom · 1")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "New chord changes" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "New scale" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "New play-along" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "New custom exercise" })).toBeOnTheScreen();
    });

    it("asks the backend for the library with the session's token", async () => {
      const backend = installFakeBackend();
      await renderApp();
      await screen.findByText("Chord changes · 2");
      expect(backend.fetch).toHaveBeenCalledWith("http://localhost:3000/exercises", expect.objectContaining({ method: "GET", headers: { Authorization: "Bearer token-1" } }));
    });

    it("shows chord changes as both chords with small diagrams, the time and tempo, and the target", async () => {
      await renderApp();
      const tile = await screen.findByRole("button", { name: "G ↔ C" });
      expect(within(tile).getByText("G")).toBeOnTheScreen();
      expect(within(tile).getByText("C")).toBeOnTheScreen();
      expect(within(tile).getByRole("image", { name: "G chord" })).toBeOnTheScreen();
      expect(within(tile).getByRole("image", { name: "C chord" })).toBeOnTheScreen();
      expect(within(tile).getByText("1:00 · 60 BPM")).toBeOnTheScreen();
      expect(within(tile).getByText("≥ 30 changes")).toBeOnTheScreen();
      expect(within(tile).queryByText("G ↔ C")).toBeNull();
    });

    it("shows a chord-change name of its own on the tile", async () => {
      installFakeBackend([{ ...gc, name: "Campfire switch" }]);
      await renderApp();
      const tile = await screen.findByRole("button", { name: "Campfire switch" });
      expect(within(tile).getByText("Campfire switch")).toBeOnTheScreen();
    });

    it("shows a scale as its root large in the accent with the scale type, and no target", async () => {
      await renderApp();
      const tile = await screen.findByRole("button", { name: "A minor pentatonic" });
      expect(within(tile).getByText("A")).toHaveStyle({ color: colors.accent, fontSize: 64 });
      expect(within(tile).getByText("Minor pentatonic")).toBeOnTheScreen();
      expect(within(tile).getByText("2:00 · 60 BPM")).toBeOnTheScreen();
      expect(within(tile).queryByText(/≥/)).toBeNull();
    });

    it("shows a play-along as the song's title and artist, with its length, speed and click", async () => {
      await renderApp();
      const tile = await screen.findByRole("button", { name: "Wonderwall" });
      expect(within(tile).getByText("Wonderwall")).toBeOnTheScreen();
      expect(within(tile).getByText("Oasis")).toBeOnTheScreen();
      expect(within(tile).getByText("3:55 · 100% · 87 BPM")).toBeOnTheScreen();
    });

    it("shows a custom exercise as its name, with its target", async () => {
      await renderApp();
      const tile = await screen.findByRole("button", { name: "Chord memory" });
      expect(within(tile).getByText("Chord memory")).toBeOnTheScreen();
      expect(within(tile).getByText("2:00 · 60 BPM")).toBeOnTheScreen();
      expect(within(tile).getByText("≥ 10 chords")).toBeOnTheScreen();
    });

    it("puts the tiles two to a row, a lone tile at half the width", async () => {
      installFakeBackend([gc, { ...gc, id: 2, name: "G ↔ D", chordB: "D" }, { ...gc, id: 3, name: "C ↔ D", chordA: "C", chordB: "D" }]);
      await renderApp();
      const widths = (await screen.findAllByRole("button", { name: /^\w+ ↔/ })).map((tile) => tile.props.style.width);
      expect(widths[0]).toBeGreaterThan(100);
      expect(widths).toEqual([widths[0], widths[0], widths[0]]);
      expect(screen.getAllByTestId("tile-row")).toHaveLength(2);
    });

    it("keeps a long name to a few lines", async () => {
      const name = "Barre chord endurance: F to B♭ and back, slowly, without lifting the index finger";
      installFakeBackend([{ ...chordMemory, name }]);
      await renderApp();
      const tile = await screen.findByRole("button", { name });
      expect(within(tile).getByText(name)).toHaveProp("numberOfLines", 4);
    });

    it("opens an exercise when its tile is tapped", async () => {
      await renderApp();
      await fireEvent.press(await screen.findByRole("button", { name: "A minor pentatonic" }));
      expect(await screen.findByRole("header", { name: "A minor pentatonic" })).toBeOnTheScreen();
      expect(screen).toHavePathname("/exercise/3");
    });

    it("opens the editor for a new exercise of a group's kind with + NEW", async () => {
      await renderApp();
      await screen.findByText("Chord changes · 2");
      await fireEvent.press(screen.getByRole("button", { name: "New scale" }));
      expect(await screen.findByRole("header", { name: "New scales" })).toBeOnTheScreen();
      expect(screen.getByRole("tab", { name: "Scales", selected: true })).toBeOnTheScreen();
    });

    it("shows a spinner while the library loads", async () => {
      globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as jest.Mock;
      await renderApp();
      expect(await screen.findByTestId("loading")).toBeOnTheScreen();
      expect(screen.getByText("Loading")).toBeOnTheScreen();
    });

    it("shows the message and Try again when the library can't load, and loads it again", async () => {
      globalThis.fetch = jest.fn(async () => {
        throw new TypeError("Network request failed");
      }) as jest.Mock;
      await renderApp();
      expect(await screen.findByText("Couldn't load")).toBeOnTheScreen();
      expect(screen.getByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
      installFakeBackend();
      await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
      expect(await screen.findByText("Chord changes · 2")).toBeOnTheScreen();
      expect(screen.queryByText("Couldn't load")).toBeNull();
    });

    it("shows Nothing to play yet with a button for each kind when the library is empty", async () => {
      installFakeBackend([]);
      await renderApp();
      expect(await screen.findByText("Nothing to play yet")).toBeOnTheScreen();
      expect(screen.getByText("Make your first exercise: pick what kind it is.")).toBeOnTheScreen();
      expect(screen.queryByText("Chord changes · 0")).toBeNull();
      for (const name of ["New chord changes", "New scale", "New play-along", "New custom exercise"]) expect(screen.getByRole("button", { name })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole("button", { name: "New play-along" }));
      expect(await screen.findByRole("header", { name: "New play-along" })).toBeOnTheScreen();
    });

    it("shows the library as it is when coming back to it", async () => {
      const backend = installFakeBackend([aMinorPentatonic]);
      await renderApp();
      await fireEvent.press(await screen.findByRole("button", { name: "A minor pentatonic" }));
      await screen.findByRole("header", { name: "A minor pentatonic" });
      backend.saved.push({ ...gc, id: 20 });
      await fireEvent.press(screen.getByRole("button", { name: "Back" }));
      expect(await screen.findByRole("button", { name: "G ↔ C" })).toBeOnTheScreen();
    });
  });
});

import * as SecureStore from "expo-secure-store";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { chordMemory, fakeBackend, gc, wonderwall } from "../../../fake-backend";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { EditExerciseScreen } from "./edit-exercise-screen";
import { ExerciseScreen } from "./exercise-screen";
import { ExercisesScreen } from "./exercises-screen";

const renderApp = (initialUrl: string) =>
  renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "exercise/[id]": ExerciseScreen, "edit-exercise": EditExerciseScreen, "sign-in": SignInScreen }, { initialUrl });

const factOf = (label: string) => screen.getByTestId(`fact-${label}`);

describe("ExerciseScreen", () => {
  beforeEach(async () => {
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    fakeBackend();
  });

  it("shows chord changes: the kind as the title, the name, two big diagrams and the settings", async () => {
    await renderApp("/exercise/1");
    expect(await screen.findByRole("header", { name: "G ↔ C" })).toBeOnTheScreen();
    expect(screen.getByText("Chord changes")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Edit" })).toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "G chord" })).toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "C chord" })).toBeOnTheScreen();
    expect(factOf("Time")).toHaveTextContent("Time1:00");
    expect(factOf("Tempo")).toHaveTextContent("Tempo60 BPM");
    expect(factOf("Click")).toHaveTextContent("ClickOn at start");
    expect(factOf("Mic")).toHaveTextContent("MicCounts changes");
    expect(factOf("Target")).toHaveTextContent("Target≥ 30 changes");
  });

  it("shows a scale on its fretboard box, the root filled, and checks notes with the mic", async () => {
    await renderApp("/exercise/3");
    expect(await screen.findByRole("header", { name: "A minor pentatonic" })).toBeOnTheScreen();
    expect(screen.getByText("Scales")).toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "A minor pentatonic, frets 5 to 9" })).toBeOnTheScreen();
    expect(screen.getByText("Filled dots are the root, A")).toBeOnTheScreen();
    expect(factOf("Mic")).toHaveTextContent("MicChecks notes");
    expect(factOf("Target")).toHaveTextContent("TargetNone · done");
  });

  it("shows a play-along: the artist and capo, the song's chords, BPM, capo, bars and length", async () => {
    await renderApp("/exercise/4");
    expect(await screen.findByRole("header", { name: "Wonderwall" })).toBeOnTheScreen();
    expect(screen.getByText("Play-along")).toBeOnTheScreen();
    expect(screen.getByText("Oasis · capo 2")).toBeOnTheScreen();
    for (const chord of ["Em7", "G", "Dsus4", "A7sus4"]) expect(screen.getByRole("image", { name: `${chord} chord` })).toBeOnTheScreen();
    expect(screen.queryByRole("image", { name: "Cadd9 chord" })).toBeNull();
    expect(screen.getByText("87 BPM · capo 2 · 82 bars · 4:18")).toBeOnTheScreen();
    expect(factOf("Time")).toHaveTextContent("Time4:18 (song)");
    expect(factOf("Tempo")).toHaveTextContent("Tempo87 BPM · 100%");
    expect(factOf("Click")).toHaveTextContent("ClickOff at start");
    expect(screen.queryByTestId("fact-Mic")).toBeNull();
  });

  it("says no capo for a song without one", async () => {
    fakeBackend([{ ...wonderwall, songId: "knockin", name: "Knockin' on Heaven's Door" }]);
    await renderApp("/exercise/4");
    expect(await screen.findByText("Bob Dylan")).toBeOnTheScreen();
    expect(screen.getByText("69 BPM · no capo · 40 bars · 2:31")).toBeOnTheScreen();
  });

  it("shows a custom exercise's note, and no mic", async () => {
    await renderApp("/exercise/5");
    expect(await screen.findByRole("header", { name: "Chord memory" })).toBeOnTheScreen();
    expect(screen.getByText("Custom")).toBeOnTheScreen();
    expect(screen.getByText(chordMemory.note)).toBeOnTheScreen();
    expect(factOf("Target")).toHaveTextContent("Target≥ 10 chords");
    expect(screen.queryByTestId("fact-Mic")).toBeNull();
  });

  it("keeps a long name to three lines", async () => {
    const name = "Barre chord endurance: F to B♭ and back, slowly, without lifting the index finger";
    fakeBackend([{ ...chordMemory, name, note: "" }]);
    await renderApp("/exercise/5");
    expect(await screen.findByRole("header", { name })).toHaveProp("numberOfLines", 3);
    expect(screen.getByText("No note for this exercise.")).toBeOnTheScreen();
  });

  it("goes back to Exercises", async () => {
    await renderApp("/");
    await fireEvent.press(await screen.findByRole("button", { name: "G ↔ C" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Back" }));
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
  });

  it("opens the editor with the pencil", async () => {
    await renderApp("/exercise/3");
    await fireEvent.press(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("header", { name: "Edit exercise" })).toBeOnTheScreen();
    expect(screen.getByDisplayValue("A minor pentatonic")).toBeOnTheScreen();
  });

  it("says when the exercise isn't in the library, and that its past results stay", async () => {
    fakeBackend([gc]);
    await renderApp("/exercise/3");
    expect(await screen.findByText("Exercise not found")).toBeOnTheScreen();
    expect(screen.getByText("It may have been deleted. Its past results are still in History.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });

  it("says when the server can't be reached, with Try again", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Network request failed");
    }) as jest.Mock;
    await renderApp("/exercise/3");
    expect(await screen.findByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
    fakeBackend();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("header", { name: "A minor pentatonic" })).toBeOnTheScreen();
  });
});

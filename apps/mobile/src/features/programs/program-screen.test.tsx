import * as SecureStore from "expo-secure-store";
import { Alert, type AlertButton } from "react-native";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { aMinorPentatonic, chordMemory, chromaticWarmUp, installFakeBackend, gc, gd, library, morningWarmUp, sundayJam, wonderwall } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { EditExerciseScreen } from "../exercises/edit-exercise-screen";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { ProgramRunScreen } from "../run/program-run-screen";
import { ProgramScreen } from "./program-screen";

const renderApp = (initialUrl: string) =>
  renderRouter(
    {
      _layout: SessionLayout,
      index: ExercisesScreen,
      "program/[id]": ProgramScreen,
      "edit-exercise": EditExerciseScreen,
      "run/program/[id]": ProgramRunScreen,
      "sign-in": SignInScreen,
    },
    { initialUrl },
  );

let backend: ReturnType<typeof installFakeBackend>;

const openMorningWarmUp = async () => {
  await renderApp(`/program/${morningWarmUp.id}`);
  await screen.findByDisplayValue("Morning warm-up");
};

/** The program's rows, top to bottom, as their exercises' names. */
const rowNames = () => screen.getAllByTestId(/^program-row-/).map((row) => within(row).getAllByText(/./)[1]!.props.children as string);
const programRequests = () => backend.requests.filter((request) => request.path.startsWith("/programs") && request.method !== "GET");
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));

/** Drags row `number` (from 1) by its handle, `by` pixels down (up when negative). */
async function drag(number: number, by: number) {
  const handle = within(screen.getByTestId(`program-row-${number}`)).getByLabelText("Drag to move");
  await fireEvent(handle, "responderGrant", { nativeEvent: { pageX: 360, pageY: 300 } });
  await fireEvent(handle, "responderMove", { nativeEvent: { pageX: 360, pageY: 300 + by / 2 } });
  await fireEvent(handle, "responderRelease", { nativeEvent: { pageX: 360, pageY: 300 + by } });
}

/** Swipes row `number` (from 1) `by` pixels to the left. */
async function swipe(number: number, by: number) {
  const row = screen.getByTestId(`program-row-${number}`);
  await fireEvent(row, "touchStart", { nativeEvent: { pageX: 300, pageY: 200 } });
  expect(row.props.onMoveShouldSetResponder({ nativeEvent: { pageX: 300 - by, pageY: 202 } })).toBe(by > 12);
  await fireEvent(row, "responderMove", { nativeEvent: { pageX: 300 - by, pageY: 202 } });
  await fireEvent(row, "responderRelease", { nativeEvent: { pageX: 300 - by, pageY: 202 } });
}

describe("ProgramScreen", () => {
  beforeEach(async () => {
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    backend = installFakeBackend(library, [morningWarmUp, sundayJam]);
  });
  afterEach(() => jest.restoreAllMocks());

  it("shows back, the title Program, Delete program, the name as a large title, and how many exercises and how long", async () => {
    await openMorningWarmUp();
    expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Program" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Delete program" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Program name")).toHaveStyle({ fontSize: 30, fontWeight: "900" });
    expect(screen.getByText("4 exercises · 7:00")).toHaveStyle({ fontFamily: "Menlo" });
    expect(screen.getByText("In order")).toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByText("Drag ≡ to move · swipe to remove")).toBeOnTheScreen();
  });

  it("numbers its exercises in order, with their kind, time and tempo, and a handle", async () => {
    await openMorningWarmUp();
    expect(rowNames()).toEqual(["Chromatic warm-up", "G ↔ C", "A minor pentatonic", "Chord memory"]);
    const first = within(screen.getByTestId("program-row-1"));
    expect(first.getByText("01")).toHaveStyle({ color: colors.accent, fontFamily: "Menlo" });
    expect(first.getByText("Custom · 2:00 · 60 BPM")).toBeOnTheScreen();
    expect(first.getByLabelText("Drag to move")).toBeOnTheScreen();
    expect(within(screen.getByTestId("program-row-3")).getByText("Scales · 2:00 · 60 BPM")).toBeOnTheScreen();
    expect(within(screen.getByTestId("program-row-4")).getByText("04")).toBeOnTheScreen();
  });

  it("shows a play-along's time and tempo at its speed", async () => {
    await renderApp(`/program/${sundayJam.id}`);
    expect(await screen.findByText("Play-along · 3:55 · 100% · 87 BPM")).toBeOnTheScreen();
  });

  it("keeps Play program with the total time at the bottom", async () => {
    await openMorningWarmUp();
    expect(screen.getByRole("button", { name: "Play program · 7:00" })).toHaveStyle({ backgroundColor: colors.accent });
  });

  it("saves a new name when it is typed", async () => {
    await openMorningWarmUp();
    await fireEvent.changeText(screen.getByLabelText("Program name"), "Evening warm-up");
    await fireEvent(screen.getByLabelText("Program name"), "endEditing");
    expect(programRequests()).toEqual([{ method: "PUT", path: "/programs/1", body: { name: "Evening warm-up", exerciseIds: morningWarmUp.exerciseIds } }]);
  });

  it("saves the name it has when going back, and nothing when it didn't change", async () => {
    await openMorningWarmUp();
    await fireEvent.changeText(screen.getByLabelText("Program name"), "Evening warm-up");
    await press("Back");
    expect(backend.savedPrograms[0]!.name).toBe("Evening warm-up");
    expect(programRequests()).toHaveLength(1);
  });

  it("moves an exercise dragged by its handle, and saves the new order at once", async () => {
    await openMorningWarmUp();
    await drag(1, 76 * 2);
    expect(rowNames()).toEqual(["G ↔ C", "A minor pentatonic", "Chromatic warm-up", "Chord memory"]);
    expect(within(screen.getByTestId("program-row-3")).getByText("03")).toBeOnTheScreen();
    expect(backend.savedPrograms[0]!.exerciseIds).toEqual([gc.id, aMinorPentatonic.id, chromaticWarmUp.id, chordMemory.id]);
    await drag(4, -76 * 10);
    expect(rowNames()).toEqual(["Chord memory", "G ↔ C", "A minor pentatonic", "Chromatic warm-up"]);
    expect(backend.savedPrograms[0]!.exerciseIds).toEqual([chordMemory.id, gc.id, aMinorPentatonic.id, chromaticWarmUp.id]);
  });

  it("leaves the order as it is after a short drag, and saves nothing", async () => {
    await openMorningWarmUp();
    await drag(2, 30);
    expect(rowNames()).toEqual(["Chromatic warm-up", "G ↔ C", "A minor pentatonic", "Chord memory"]);
    expect(programRequests()).toEqual([]);
  });

  it("shows Remove when a row is swiped left, and removes it, saving at once", async () => {
    await openMorningWarmUp();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    await swipe(2, 20);
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    await swipe(2, 80);
    await press("Remove");
    expect(rowNames()).toEqual(["Chromatic warm-up", "A minor pentatonic", "Chord memory"]);
    expect(screen.getByText("3 exercises · 6:00")).toBeOnTheScreen();
    expect(backend.savedPrograms[0]!.exerciseIds).toEqual([chromaticWarmUp.id, aMinorPentatonic.id, chordMemory.id]);
  });

  it("moves and removes rows with VoiceOver's actions", async () => {
    await openMorningWarmUp();
    await fireEvent(screen.getByTestId("program-row-1"), "accessibilityAction", { nativeEvent: { actionName: "moveDown" } });
    expect(rowNames()).toEqual(["G ↔ C", "Chromatic warm-up", "A minor pentatonic", "Chord memory"]);
    await fireEvent(screen.getByTestId("program-row-1"), "accessibilityAction", { nativeEvent: { actionName: "moveUp" } });
    await fireEvent(screen.getByTestId("program-row-4"), "accessibilityAction", { nativeEvent: { actionName: "remove" } });
    expect(rowNames()).toEqual(["G ↔ C", "Chromatic warm-up", "A minor pentatonic"]);
    expect(backend.savedPrograms[0]!.exerciseIds).toEqual([gc.id, chromaticWarmUp.id, aMinorPentatonic.id]);
  });

  it("adds exercises from the library in a sheet, the same one more than once", async () => {
    await openMorningWarmUp();
    await press("Add exercise");
    expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
    expect(screen.getByText("New exercise")).toBeOnTheScreen();
    for (const kind of ["New chord changes", "New scale", "New play-along", "New custom exercise"]) expect(screen.getByRole("button", { name: kind })).toBeOnTheScreen();
    // The library by kind: a label for each, then its exercises with +.
    expect(screen.getAllByText("Play-along")).toHaveLength(2);
    await press("Add Wonderwall");
    await press("Add G ↔ D");
    await press("Add G ↔ D");
    expect(backend.savedPrograms[0]!.exerciseIds).toEqual([...morningWarmUp.exerciseIds, wonderwall.id, gd.id, gd.id]);
    await press("Done");
    expect(rowNames()).toEqual(["Chromatic warm-up", "G ↔ C", "A minor pentatonic", "Chord memory", "Wonderwall", "G ↔ D", "G ↔ D"]);
    expect(screen.getByText("7 exercises · 12:55")).toBeOnTheScreen();
  });

  it("makes a new exercise of a kind from the sheet, in the editor, and adds it to the program", async () => {
    await openMorningWarmUp();
    await press("Add exercise");
    await press("New custom exercise");
    expect(await screen.findByRole("header", { name: "New custom" })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Name"), "Spider walk");
    await press("Create exercise");
    expect(await screen.findByText("Spider walk")).toBeOnTheScreen();
    expect(rowNames()).toEqual(["Chromatic warm-up", "G ↔ C", "A minor pentatonic", "Chord memory", "Spider walk"]);
    expect(backend.savedPrograms[0]!.exerciseIds).toEqual([...morningWarmUp.exerciseIds, 7]);
  });

  it("makes the new exercise once when adding it to the program failed and it is tried again", async () => {
    await openMorningWarmUp();
    await press("Add exercise");
    await press("New custom exercise");
    await screen.findByRole("header", { name: "New custom" });
    await fireEvent.changeText(screen.getByLabelText("Name"), "Spider walk");
    const answers = backend.fetch.getMockImplementation()!;
    backend.fetch.mockImplementation(async (url, init) => {
      if (url.endsWith(`/programs/${morningWarmUp.id}`) && init?.method === "PUT") throw new TypeError("Network request failed");
      return answers(url, init);
    });
    await press("Create exercise");
    expect(await screen.findByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
    backend.fetch.mockImplementation(answers);
    await press("Create exercise");
    expect(await screen.findByText("Spider walk")).toBeOnTheScreen();
    expect(backend.saved.filter((exercise) => exercise.name === "Spider walk")).toHaveLength(1);
    expect(backend.savedPrograms[0]!.exerciseIds).toEqual([...morningWarmUp.exerciseIds, 7]);
  });

  it("asks before deleting the program, then goes back to the programs", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await renderApp("/");
    await fireEvent.press(await screen.findByRole("tab", { name: "Programs" }));
    await fireEvent.press(await screen.findByRole("button", { name: /^Morning warm-up/ }));
    await screen.findByDisplayValue("Morning warm-up");
    await press("Delete program");
    expect(alert).toHaveBeenCalledWith("Delete “Morning warm-up”?", "Its exercises stay in your library, and past results stay in your history.", [
      expect.objectContaining({ text: "Cancel", style: "cancel" }),
      expect.objectContaining({ text: "Delete", style: "destructive" }),
    ]);
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => buttons.find((button) => button.text === "Delete")!.onPress!());
    expect(await screen.findByRole("header", { name: "Programs" })).toBeOnTheScreen();
    expect(await screen.findByText("Sunday jam")).toBeOnTheScreen();
    expect(screen.queryByText("Morning warm-up")).toBeNull();
    expect(backend.savedPrograms.map((program) => program.name)).toEqual(["Sunday jam"]);
  });

  it("starts the program from Play program", async () => {
    await openMorningWarmUp();
    await press("Play program · 7:00");
    expect(await screen.findByText("Next up · 1/4")).toBeOnTheScreen();
  });

  it("says a missing program is not found", async () => {
    await renderApp("/program/99");
    expect(await screen.findByText("Program not found")).toBeOnTheScreen();
  });

  describe("a new program", () => {
    const openNew = async () => {
      await renderApp("/program/new");
      await screen.findByRole("header", { name: "New program" });
    };

    it("starts empty, with no Delete and nothing to play, and saves nothing yet", async () => {
      await openNew();
      expect(screen.getByLabelText("Program name")).toHaveProp("placeholder", "Program name");
      expect(screen.getByText("0 exercises · 0:00")).toBeOnTheScreen();
      expect(screen.getByText("No exercises yet. Add some from your library, or make a new one.")).toBeOnTheScreen();
      expect(screen.queryByText("Drag ≡ to move · swipe to remove")).toBeNull();
      expect(screen.queryByRole("button", { name: "Delete program" })).toBeNull();
      await fireEvent.changeText(screen.getByLabelText("Program name"), "Sunday jam 2");
      await fireEvent(screen.getByLabelText("Program name"), "endEditing");
      await press("Add exercises to play");
      expect(screen.getByRole("header", { name: "New program" })).toBeOnTheScreen();
      expect(programRequests()).toEqual([]);
    });

    it("is saved the first time an exercise is added, then changed in place", async () => {
      await openNew();
      await fireEvent.changeText(screen.getByLabelText("Program name"), "Chord drills");
      await press("Add exercise");
      await press("Add G ↔ C");
      await press("Add G ↔ D");
      await press("Done");
      expect(programRequests()).toEqual([
        { method: "POST", path: "/programs", body: { name: "Chord drills", exerciseIds: [gc.id] } },
        { method: "PUT", path: "/programs/3", body: { name: "Chord drills", exerciseIds: [gc.id, gd.id] } },
      ]);
      expect(screen.getByRole("header", { name: "Program" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Delete program" })).toBeOnTheScreen();
    });

    it("is called New program when it has no name", async () => {
      await openNew();
      await press("Add exercise");
      await press("Add G ↔ C");
      expect(backend.savedPrograms.at(-1)).toEqual({ id: 3, name: "New program", exerciseIds: [gc.id] });
    });

    it("is saved before a new exercise is made for it", async () => {
      await openNew();
      await press("Add exercise");
      await press("New chord changes");
      expect(await screen.findByRole("header", { name: "New chord changes" })).toBeOnTheScreen();
      expect(backend.savedPrograms.at(-1)).toEqual({ id: 3, name: "New program", exerciseIds: [] });
      await press("Create exercise");
      expect(await screen.findByText("Chord changes · 1:00 · 60 BPM")).toBeOnTheScreen();
      expect(backend.savedPrograms.at(-1)).toEqual({ id: 3, name: "New program", exerciseIds: [7] });
    });
  });
});

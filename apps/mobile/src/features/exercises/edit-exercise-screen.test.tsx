import * as SecureStore from "expo-secure-store";
import { Alert, Keyboard, ScrollView, type AlertButton } from "react-native";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { chordMemory, installFakeBackend, gc, library, morningWarmUp, sundayJam } from "../../../fake-backend";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { EditExerciseScreen } from "./edit-exercise-screen";
import { ExerciseScreen } from "./exercise-screen";
import { ExercisesScreen } from "./exercises-screen";

// On the phone a screen isn't always told it's back in view (as after Delete exercise closes two screens at once),
// so some tests turn the focus events off to check that what was saved still shows.
let mockFocusEvents = true;
jest.mock("expo-router", () => {
  const actual = jest.requireActual("expo-router");
  const { useCallback } = jest.requireActual("react");
  return { ...actual, useFocusEffect: (effect: () => void) => actual.useFocusEffect(useCallback(() => (mockFocusEvents ? effect() : undefined), [effect])) };
});

const renderApp = (initialUrl = "/") =>
  renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "exercise/[id]": ExerciseScreen, "edit-exercise": EditExerciseScreen, "sign-in": SignInScreen }, { initialUrl });

const press = async (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const switchOf = (name: string) => screen.getByRole("switch", { name });

/** The title of the editor that each button for a new exercise opens. */
const newTitles: Record<string, string> = { "New chord changes": "New chord changes", "New scale": "New scales", "New play-along": "New play-along", "New custom exercise": "New custom" };

/** Opens the editor for a new exercise from the group's + NEW on Exercises. */
const startNew = async (button: string) => {
  await renderApp();
  await screen.findByText("Chord changes · 2");
  await press(button);
  await screen.findByRole("header", { name: newTitles[button] });
};

describe("EditExerciseScreen", () => {
  let backend: ReturnType<typeof installFakeBackend>;
  beforeEach(async () => {
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    backend = installFakeBackend();
    mockFocusEvents = true;
  });

  const sent = (method: string) => backend.requests.filter((request) => request.method === method);

  describe("a new exercise", () => {
    it("gives each kind tab the width of its name, so that Chord changes isn't cut off", async () => {
      await startNew("New custom exercise");
      for (const tab of screen.getAllByRole("tab")) expect(tab).toHaveStyle({ flexGrow: 1, flexBasis: "auto" });
      expect(within(screen.getByRole("tab", { name: "Chord changes" })).getByText("Chord changes")).toHaveProp("adjustsFontSizeToFit", true);
    });

    it("shows a close button, the kind to choose, the name, and Create exercise; no Delete", async () => {
      await startNew("New chord changes");
      expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
      expect(screen.getByRole("tab", { name: "Chord changes", selected: true })).toBeOnTheScreen();
      for (const kind of ["Scales", "Play-along", "Custom"]) expect(screen.getByRole("tab", { name: kind, selected: false })).toBeOnTheScreen();
      expect(screen.getByLabelText("Name")).toHaveProp("placeholder", "G ↔ C");
      expect(screen.getByRole("button", { name: "Create exercise" })).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Delete exercise" })).toBeNull();
    });

    it("creates chord changes: two chord pickers with diagrams, duration, tempo, switches and the target", async () => {
      await startNew("New chord changes");
      expect(screen.getByRole("image", { name: "G chord" })).toBeOnTheScreen();
      await fireEvent.press(within(screen.getByTestId("First chord")).getByRole("button", { name: "D" }));
      await fireEvent.press(within(screen.getByTestId("Second chord")).getByRole("button", { name: "A" }));
      expect(within(screen.getByTestId("First chord")).getByRole("button", { name: "D" })).toBeSelected();
      expect(screen.getByRole("image", { name: "D chord" })).toBeOnTheScreen();
      expect(screen.getByRole("image", { name: "A chord" })).toBeOnTheScreen();
      expect(screen.getByLabelText("Name")).toHaveProp("placeholder", "D ↔ A");
      await press("Longer");
      expect(screen.getByTestId("Duration value")).toHaveTextContent("1:15");
      await press("Slower");
      expect(screen.getByTestId("Tempo value")).toHaveTextContent("59 BPM");
      expect(switchOf("Metronome on at start")).toBeChecked();
      expect(switchOf("Count changes with the mic")).toBeChecked();
      expect(switchOf("Target")).toBeChecked();
      await fireEvent(switchOf("Count changes with the mic"), "valueChange", false);
      expect(screen.getByLabelText("At least")).toHaveDisplayValue("30");
      expect(screen.getByLabelText("Unit")).toHaveTextContent("changes");
      await fireEvent.changeText(screen.getByLabelText("At least"), "45");
      await press("Create exercise");
      expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
      expect(sent("POST")).toEqual([
        { method: "POST", path: "/exercises", body: { kind: "chordChanges", name: "D ↔ A", durationSeconds: 75, bpm: 59, metronomeOn: true, detectionOn: false, target: 45, chordA: "D", chordB: "A" } },
      ]);
      expect(await screen.findByText("Chord changes · 3")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "D ↔ A" })).toBeOnTheScreen();
    });

    it("creates chord changes without a target", async () => {
      await startNew("New chord changes");
      await fireEvent(switchOf("Target"), "valueChange", false);
      expect(screen.queryByLabelText("At least")).toBeNull();
      await press("Create exercise");
      await screen.findByRole("header", { name: "Exercises" });
      expect(sent("POST")[0]!.body).toMatchObject({ target: null });
    });

    it("creates a scale: the root from 12 notes and the scale type, checking notes with the mic, and no target", async () => {
      await startNew("New scale");
      expect(within(screen.getByTestId("Root")).getAllByRole("button")).toHaveLength(12);
      await fireEvent.press(within(screen.getByTestId("Root")).getByRole("button", { name: "C#" }));
      await press("Blues");
      expect(screen.getByRole("button", { name: "Blues" })).toBeSelected();
      expect(screen.getByLabelText("Name")).toHaveProp("placeholder", "C# blues");
      expect(switchOf("Check notes with the mic")).toBeChecked();
      expect(screen.queryByRole("switch", { name: "Target" })).toBeNull();
      expect(screen.queryByRole("switch", { name: "Count changes with the mic" })).toBeNull();
      await fireEvent(switchOf("Metronome on at start"), "valueChange", false);
      await fireEvent.changeText(screen.getByLabelText("Name"), "Blues box");
      await press("Create exercise");
      await screen.findByRole("header", { name: "Exercises" });
      expect(sent("POST")[0]!.body).toEqual({ kind: "scale", name: "Blues box", durationSeconds: 120, bpm: 60, metronomeOn: false, detectionOn: true, root: "C#", scaleType: "blues" });
      expect(await screen.findByText("Scales · 2")).toBeOnTheScreen();
    });

    it("creates a play-along: one of the 3 songs and a speed from 50 to 100 % in steps of 5, no duration or tempo", async () => {
      await startNew("New play-along");
      expect(screen.getByRole("button", { name: /^Wonderwall/ })).toBeSelected();
      expect(screen.getByRole("button", { name: /^Knockin' on Heaven's Door/ })).toBeOnTheScreen();
      await press(/^Stand By Me/);
      expect(screen.getByTestId("Speed value")).toHaveTextContent("100%");
      await press("Faster");
      expect(screen.getByTestId("Speed value")).toHaveTextContent("100%");
      await press("Slower");
      await press("Slower");
      expect(screen.getByTestId("Speed value")).toHaveTextContent("90%");
      expect(screen.getByText("Click at 106 BPM · 3:10 long · pitch stays the same")).toBeOnTheScreen();
      expect(screen.queryByTestId("Duration value")).toBeNull();
      expect(screen.queryByTestId("Tempo value")).toBeNull();
      expect(screen.queryByRole("switch", { name: "Target" })).toBeNull();
      expect(switchOf("Metronome on at start")).not.toBeChecked();
      await press("Create exercise");
      await screen.findByRole("header", { name: "Exercises" });
      expect(sent("POST")[0]!.body).toEqual({ kind: "playAlong", name: "Stand By Me", metronomeOn: false, songId: "standByMe", speedPercent: 90 });
    });

    it("goes no slower than 50 %", async () => {
      await startNew("New play-along");
      for (let step = 0; step < 11; step++) await press("Slower");
      expect(screen.getByTestId("Speed value")).toHaveTextContent("50%");
      expect(screen.getByText("Click at 44 BPM · 7:51 long · pitch stays the same")).toBeOnTheScreen();
    });

    it("creates a custom exercise with a note and a target in its own unit", async () => {
      await startNew("New custom exercise");
      expect(screen.queryByRole("switch", { name: /with the mic/ })).toBeNull();
      await fireEvent.changeText(screen.getByLabelText("Name"), "Spider walk");
      await fireEvent.changeText(screen.getByLabelText("Note"), "1-2-3-4 on every string.");
      expect(switchOf("Target")).not.toBeChecked();
      await fireEvent(switchOf("Target"), "valueChange", true);
      expect(screen.getByLabelText("At least")).toHaveDisplayValue("10");
      await fireEvent.changeText(screen.getByLabelText("Unit"), "clean runs");
      await press("Faster");
      await press("Shorter");
      await press("Create exercise");
      await screen.findByRole("header", { name: "Exercises" });
      expect(sent("POST")[0]!.body).toEqual({ kind: "custom", name: "Spider walk", durationSeconds: 105, bpm: 61, metronomeOn: true, target: 10, unit: "clean runs", note: "1-2-3-4 on every string." });
      expect(await screen.findByRole("button", { name: "Spider walk" })).toBeOnTheScreen();
    });

    it("makes room for the keyboard and scrolls the target and Create exercise above it while the target is typed", async () => {
      const listeners: Record<string, () => void> = {};
      const listen = jest.spyOn(Keyboard, "addListener").mockImplementation(((event: string, listener: () => void) => {
        listeners[event] = listener;
        return { remove: jest.fn() };
      }) as typeof Keyboard.addListener);
      const scrollToEnd = jest.spyOn(ScrollView.prototype as unknown as { scrollToEnd: () => void }, "scrollToEnd");
      await startNew("New custom exercise");
      expect(screen.getByTestId("exercise-form")).toHaveProp("automaticallyAdjustKeyboardInsets", true);
      await fireEvent(switchOf("Target"), "valueChange", true);
      await fireEvent(screen.getByLabelText("Name"), "focus");
      await act(async () => listeners.keyboardDidShow?.());
      expect(scrollToEnd).not.toHaveBeenCalled();
      await fireEvent(screen.getByLabelText("At least"), "focus");
      await act(async () => listeners.keyboardDidShow?.());
      expect(scrollToEnd).toHaveBeenCalledTimes(1);
      await fireEvent(screen.getByLabelText("At least"), "blur");
      await fireEvent(screen.getByLabelText("Unit"), "focus");
      await act(async () => listeners.keyboardDidShow?.());
      expect(scrollToEnd).toHaveBeenCalledTimes(2);
      const isVisible = jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
      await fireEvent(screen.getByLabelText("Unit"), "blur");
      await fireEvent(screen.getByLabelText("At least"), "focus");
      expect(scrollToEnd).toHaveBeenCalledTimes(3);
      isVisible.mockRestore();
      listen.mockRestore();
      scrollToEnd.mockRestore();
    });

    it("shows the backend's words and stays when it refuses, as for a custom exercise without a name", async () => {
      await startNew("New custom exercise");
      await press("Create exercise");
      expect(await screen.findByText("Give the exercise a name.")).toBeOnTheScreen();
      expect(screen.getByRole("header", { name: "New custom" })).toBeOnTheScreen();
    });

    it("refuses the same chord twice", async () => {
      await startNew("New chord changes");
      await fireEvent.press(within(screen.getByTestId("Second chord")).getByRole("button", { name: "G" }));
      await press("Create exercise");
      expect(await screen.findByText("Pick two different chords.")).toBeOnTheScreen();
    });

    it("changes the kind, keeping the typed name", async () => {
      await startNew("New chord changes");
      await fireEvent.changeText(screen.getByLabelText("Name"), "Warm-up");
      await fireEvent.press(screen.getByRole("tab", { name: "Custom" }));
      expect(screen.getByRole("header", { name: "New custom" })).toBeOnTheScreen();
      expect(screen.getByLabelText("Name")).toHaveDisplayValue("Warm-up");
      expect(screen.getByLabelText("Note")).toBeOnTheScreen();
      expect(screen.queryByTestId("First chord")).toBeNull();
    });

    it("closes without saving", async () => {
      await startNew("New scale");
      await press("Close");
      expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
      expect(sent("POST")).toEqual([]);
    });
  });

  describe("editing", () => {
    const openEditor = async (id: number, name: string) => {
      await renderApp(`/exercise/${id}`);
      await screen.findByRole("header", { name });
      await press("Edit");
      await screen.findByRole("header", { name: "Edit exercise" });
    };

    it("shows the exercise's settings, no kind to choose, Save and Delete exercise", async () => {
      await openEditor(5, "Chord memory");
      expect(screen.queryByRole("tab")).toBeNull();
      expect(screen.getByLabelText("Name")).toHaveDisplayValue("Chord memory");
      expect(screen.getByLabelText("Note")).toHaveDisplayValue(chordMemory.note);
      expect(screen.getByTestId("Duration value")).toHaveTextContent("2:00");
      expect(screen.getByLabelText("At least")).toHaveDisplayValue("10");
      expect(screen.getByLabelText("Unit")).toHaveDisplayValue("chords");
      expect(screen.getByRole("button", { name: "Save" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Delete exercise" })).toBeOnTheScreen();
    });

    it("saves a ready-made exercise like any other and goes back to it", async () => {
      await openEditor(1, "G ↔ C");
      await fireEvent.changeText(screen.getByLabelText("Name"), "Campfire switch");
      await press("Faster");
      await press("Save");
      expect(await screen.findByRole("header", { name: "Campfire switch" })).toBeOnTheScreen();
      expect(sent("PUT")).toEqual([
        { method: "PUT", path: "/exercises/1", body: { kind: "chordChanges", name: "Campfire switch", durationSeconds: 60, bpm: 61, metronomeOn: true, detectionOn: true, target: 30, chordA: "G", chordB: "C" } },
      ]);
      expect(screen.getByTestId("fact-Tempo")).toHaveTextContent("Tempo61 BPM");
    });

    it("goes no faster than 250 BPM and no slower than 30", async () => {
      backend = installFakeBackend([{ ...gc, bpm: 250 }, { ...gc, id: 2, name: "Slow", bpm: 30 }]);
      await renderApp();
      await fireEvent.press(await screen.findByRole("button", { name: "G ↔ C" }));
      await press("Edit");
      await press("Faster");
      expect(screen.getByTestId("Tempo value")).toHaveTextContent("250 BPM");
      await press("Close");
      await press("Back");
      await fireEvent.press(await screen.findByRole("button", { name: "Slow" }));
      await press("Edit");
      await press("Slower");
      expect(screen.getByTestId("Tempo value")).toHaveTextContent("30 BPM");
    });

    it("deletes after asking, saying its history stays, and goes back to Exercises", async () => {
      const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
      await renderApp();
      await fireEvent.press(await screen.findByRole("button", { name: "G ↔ C" }));
      await press("Edit");
      await press("Delete exercise");
      expect(alert).toHaveBeenCalledWith("Delete “G ↔ C”?", "Its past results stay in your history.", [expect.objectContaining({ text: "Cancel", style: "cancel" }), expect.objectContaining({ text: "Delete", style: "destructive" })]);
      expect(sent("DELETE")).toEqual([]);
      const buttons = alert.mock.calls[0]![2] as AlertButton[];
      await act(async () => buttons.find((button) => button.text === "Delete")!.onPress!());
      expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
      expect(sent("DELETE")).toEqual([{ method: "DELETE", path: "/exercises/1", body: undefined }]);
      expect(await screen.findByText("Chord changes · 1")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "G ↔ C" })).toBeNull();
      alert.mockRestore();
    });

    it("names the programs the exercise is in before deleting it, and takes it out of them", async () => {
      const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
      backend = installFakeBackend(library, [morningWarmUp, { ...sundayJam, exerciseIds: [gc.id, gc.id] }, { id: 3, name: "Scales only", exerciseIds: [3] }]);
      await openEditor(1, "G ↔ C");
      await press("Delete exercise");
      expect(alert).toHaveBeenCalledWith("Delete “G ↔ C”?", "It is also removed from “Morning warm-up”, “Sunday jam”. Its past results stay in your history.", expect.any(Array));
      const buttons = alert.mock.calls[0]![2] as AlertButton[];
      await act(async () => buttons.find((button) => button.text === "Delete")!.onPress!());
      expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
      expect(backend.savedPrograms.map((program) => program.exerciseIds)).toEqual([[6, 3, 5], [], [3]]);
      alert.mockRestore();
    });

    it("shows the edit and the delete on Exercises even when it isn't told it's back in view", async () => {
      const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
      await renderApp();
      await fireEvent.press(await screen.findByRole("button", { name: "G ↔ C" }));
      await press("Edit");
      await press("Faster");
      await press("Save");
      expect(await screen.findByTestId("fact-Tempo")).toHaveTextContent("Tempo61 BPM");
      await press("Edit");
      await press("Delete exercise");
      const loadsOfIt = () => backend.requests.filter((request) => request.method === "GET" && request.path === "/exercises/1").length;
      const loadsBefore = loadsOfIt();
      mockFocusEvents = false;
      const buttons = alert.mock.calls[0]![2] as AlertButton[];
      await act(async () => buttons.find((button) => button.text === "Delete")!.onPress!());
      expect(await screen.findByText("Chord changes · 1")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "G ↔ C" })).toBeNull();
      // The screens that close don't load the deleted exercise again, which would show it as missing while they close.
      expect(loadsOfIt()).toBe(loadsBefore);
      alert.mockRestore();
    });

    it("says Exercise not found when the exercise to edit is gone", async () => {
      await renderApp("/edit-exercise?id=99");
      expect(await screen.findByText("Exercise not found")).toBeOnTheScreen();
      expect(screen.getByText("It may have been deleted.")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    });

    it("shows the message and Try again when the exercise to edit can't load", async () => {
      globalThis.fetch = jest.fn(async () => {
        throw new TypeError("Network request failed");
      }) as jest.Mock;
      await renderApp("/edit-exercise?id=1");
      expect(await screen.findByText("Couldn't load")).toBeOnTheScreen();
      expect(screen.getByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
      installFakeBackend();
      await press("Try again");
      expect(await screen.findByLabelText("Name")).toHaveDisplayValue("G ↔ C");
    });
  });
});

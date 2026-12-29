import * as SecureStore from "expo-secure-store";
import { Alert, Keyboard, ScrollView, type AlertButton } from "react-native";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { installFakeAudioEngine } from "../../../fake-audio-engine";
import { chordMemory, chromaticWarmUp, installFakeBackend } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { EditExerciseScreen } from "../exercises/edit-exercise-screen";
import { ExerciseScreen } from "../exercises/exercise-screen";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { RunScreen } from "./run-screen";

const renderApp = (initialUrl = "/") =>
  renderRouter(
    { _layout: SessionLayout, index: ExercisesScreen, "exercise/[id]": ExerciseScreen, "edit-exercise": EditExerciseScreen, "run/[id]": RunScreen, "sign-in": SignInScreen },
    { initialUrl },
  );

/** Moves Jest's clock, and with it the fake engine's, on by `seconds`. */
const advance = (seconds: number) => act(() => jest.advanceTimersByTime(seconds * 1000));
const timeLeft = () => screen.getByTestId("time-left");
/** Moves on to just before the next click, once it is scheduled ahead but not yet heard. */
async function advanceToJustBeforeNextClick() {
  const lastHeard = engine.heardClicks().at(-1)!.time;
  await advance(lastHeard + 1 - 0.04 - engine.now());
}

let engine: ReturnType<typeof installFakeAudioEngine>;
let backend: ReturnType<typeof installFakeBackend>;

/** Starts Chord memory (2:00 at 60 BPM, target 10 chords) with ▶ on its tile. */
async function startChordMemory() {
  await renderApp();
  await fireEvent.press(await screen.findByRole("button", { name: "Play Chord memory" }));
  await screen.findByText("Chord memory", { exact: true });
}

/** Answers the Stop question with one of its buttons. */
async function answerStop(alert: jest.SpyInstance, text: "Stop" | "Keep playing") {
  const buttons = alert.mock.calls.at(-1)![2] as AlertButton[];
  await act(async () => buttons.find((button) => button.text === text)!.onPress?.());
}

const historyRequests = () => backend.requests.filter((request) => request.path === "/history");

describe("RunScreen", () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    backend = installFakeBackend();
    engine = installFakeAudioEngine();
  });
  afterEach(() => jest.restoreAllMocks());

  it("starts at once from ▶ on a tile, on its own, with the time left, the beat ticks and the tempo", async () => {
    await startChordMemory();
    expect(screen.getByText("On its own")).toBeOnTheScreen();
    expect(timeLeft()).toHaveTextContent("2:00");
    expect(timeLeft()).toHaveStyle({ fontFamily: "Menlo" });
    expect(screen.getByText("60 BPM")).toBeOnTheScreen();
    expect(screen.getByTestId("beat-tick-0")).toHaveStyle({ width: 28 });
    expect(screen.getByTestId("beat-tick-1")).toHaveStyle({ width: 14 });
    expect(screen.getByRole("button", { name: "Stop" })).toBeOnTheScreen();
    expect(screen.getByTestId("progress")).toHaveStyle({ width: "0%" });
  });

  it("starts the same from Play at the bottom of the exercise screen", async () => {
    await renderApp(`/exercise/${chordMemory.id}`);
    await fireEvent.press(await screen.findByRole("button", { name: "Play" }));
    expect(await screen.findByText("On its own")).toBeOnTheScreen();
    expect(screen.getByText("Chord memory", { exact: true })).toBeOnTheScreen();
  });

  it("shows a custom exercise's note, and its target with what to do about it", async () => {
    await startChordMemory();
    expect(screen.getByText(chordMemory.note)).toBeOnTheScreen();
    expect(screen.getByText("Target")).toBeOnTheScreen();
    expect(screen.getByText("10")).toBeOnTheScreen();
    expect(screen.getByText("chords")).toBeOnTheScreen();
    expect(screen.getByText("Keep count. You type it at the end.")).toBeOnTheScreen();
  });

  it("shows just the note of a custom exercise without a target", async () => {
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Play Chromatic warm-up" }));
    expect(await screen.findByText(chromaticWarmUp.note)).toBeOnTheScreen();
    expect(screen.queryByText("Target")).not.toBeOnTheScreen();
    expect(screen.queryByText("Keep count. You type it at the end.")).not.toBeOnTheScreen();
  });

  it("counts in one bar of four clicks, beat 1 accented, before the timer starts", async () => {
    await startChordMemory();
    expect(screen.getByText("Count-in")).toBeOnTheScreen();
    expect(screen.getByTestId("count-in-number")).toHaveTextContent("1");
    await advance(1.3);
    expect(screen.getByTestId("count-in-number")).toHaveTextContent("2");
    await advance(2);
    expect(screen.getByTestId("count-in-number")).toHaveTextContent("4");
    expect(timeLeft()).toHaveTextContent("2:00");
    const heard = engine.heardClicks();
    expect(heard.map((click) => click.isAccent)).toEqual([true, false, false, false]);
    expect(heard.map((click) => click.time - heard[0]!.time)).toEqual([0, 1, 2, 3]);
    await advance(1);
    expect(screen.queryByText("Count-in")).not.toBeOnTheScreen();
    expect(timeLeft()).toHaveTextContent("2:00");
    await advance(1);
    expect(timeLeft()).toHaveTextContent("1:59");
    expect(engine.heardClicks().map((click) => click.isAccent)).toEqual([true, false, false, false, true, false]);
  });

  it("plays no backing track for an exercise that isn't a play-along", async () => {
    await startChordMemory();
    await advance(6);
    expect(engine.backingTracks).toEqual([]);
  });

  it("lights the tick of the beat it is on", async () => {
    await startChordMemory();
    await advance(4.2);
    expect(screen.getByTestId("beat-tick-0")).toHaveStyle({ backgroundColor: colors.accent });
    expect(screen.getByTestId("beat-tick-1")).toHaveStyle({ backgroundColor: colors.line });
    await advance(1);
    expect(screen.getByTestId("beat-tick-0")).toHaveStyle({ backgroundColor: colors.line });
    expect(screen.getByTestId("beat-tick-1")).toHaveStyle({ backgroundColor: colors.accent });
  });

  it("pauses the timer and the metronome, and counts in again before it goes on", async () => {
    await startChordMemory();
    await advance(10.2);
    expect(timeLeft()).toHaveTextContent("1:54");
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByText("Paused")).toBeOnTheScreen();
    expect(screen.getByTestId("paused-time-left")).toHaveTextContent("1:54");
    expect(screen.getByText("A one-bar count-in plays before it goes on.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Restart exercise" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Stop exercise" })).toBeOnTheScreen();
    const clicksAtPause = engine.heardClicks().length;
    await advance(30);
    expect(timeLeft()).toHaveTextContent("1:54");
    expect(engine.heardClicks()).toHaveLength(clicksAtPause);

    await fireEvent.press(screen.getAllByRole("button", { name: "Resume" })[0]!);
    expect(screen.queryByText("Paused")).not.toBeOnTheScreen();
    expect(screen.getByText("Count-in")).toBeOnTheScreen();
    await advance(4.2);
    expect(engine.heardClicks().slice(clicksAtPause).map((click) => click.isAccent)).toEqual([true, false, false, false, true]);
    expect(timeLeft()).toHaveTextContent("1:54");
    await advance(1);
    expect(timeLeft()).toHaveTextContent("1:53");
  });

  it("takes back the click already scheduled when it pauses, and keeps the clicks heard", async () => {
    await startChordMemory();
    await advance(9.5);
    await advanceToJustBeforeNextClick();
    const heardBeforePause = engine.heardClicks();
    expect(heardBeforePause).toHaveLength(10);
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    await advance(5);
    expect(engine.heardClicks()).toEqual(heardBeforePause);
  });

  it("turns the click off and on, while the count-in's clicks always sound", async () => {
    await startChordMemory();
    const toggle = screen.getByRole("switch", { name: "Click" });
    expect(toggle).toBeChecked();
    expect(screen.getByText("Click")).toBeOnTheScreen();
    await advance(4.2);
    await fireEvent.press(toggle);
    expect(screen.getByRole("switch", { name: "Click" })).not.toBeChecked();
    expect(screen.getByText("Off")).toBeOnTheScreen();
    const clicksWhenOff = engine.heardClicks().length;
    await advance(5);
    expect(engine.heardClicks()).toHaveLength(clicksWhenOff);

    await fireEvent.press(screen.getByRole("button", { name: "Restart" }));
    await advance(4.2);
    expect(engine.heardClicks()).toHaveLength(clicksWhenOff + 4);

    await fireEvent.press(screen.getByRole("switch", { name: "Click" }));
    await advance(2);
    expect(engine.heardClicks()).toHaveLength(clicksWhenOff + 6);
  });

  it("takes back the click already scheduled when the click is turned off", async () => {
    await startChordMemory();
    await advance(5);
    await advanceToJustBeforeNextClick();
    const heardBeforeOff = engine.heardClicks();
    await fireEvent.press(screen.getByRole("switch", { name: "Click" }));
    await advance(0.08);
    expect(engine.heardClicks()).toEqual(heardBeforeOff);
  });

  it("keeps the count-in's clicks when the click is turned off during it", async () => {
    await startChordMemory();
    await advance(0.2);
    await advanceToJustBeforeNextClick();
    await fireEvent.press(screen.getByRole("switch", { name: "Click" }));
    await advance(5);
    expect(engine.heardClicks().map((click) => click.isAccent)).toEqual([true, false, false, false]);
  });

  it("starts with the click off when the exercise says the metronome is off at start", async () => {
    backend = installFakeBackend([{ ...chordMemory, metronomeOn: false }]);
    await startChordMemory();
    expect(screen.getByRole("switch", { name: "Click" })).not.toBeChecked();
    await advance(10);
    expect(engine.heardClicks()).toHaveLength(4);
  });

  it("restarts from the full time after a count-in, saving nothing for the time played before it", async () => {
    await startChordMemory();
    await advance(20);
    expect(timeLeft()).toHaveTextContent("1:45");
    await fireEvent.press(screen.getByRole("button", { name: "Restart" }));
    expect(timeLeft()).toHaveTextContent("2:00");
    expect(screen.getByText("Count-in")).toBeOnTheScreen();
    await advance(5.2);
    expect(timeLeft()).toHaveTextContent("1:59");
    expect(historyRequests()).toEqual([]);
  });

  it("takes back the click already scheduled when it restarts, the count-in starting afresh", async () => {
    await startChordMemory();
    await advance(9.5);
    await advanceToJustBeforeNextClick();
    const heardBeforeRestart = engine.heardClicks();
    await fireEvent.press(screen.getByRole("button", { name: "Restart" }));
    await advance(0.08);
    expect(engine.heardClicks()).toEqual(heardBeforeRestart);
    await advance(3.5);
    expect(engine.heardClicks().slice(heardBeforeRestart.length).map((click) => click.isAccent)).toEqual([true, false, false, false]);
  });

  it("restarts from the paused layer", async () => {
    await startChordMemory();
    await advance(20);
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    await fireEvent.press(screen.getByRole("button", { name: "Restart exercise" }));
    expect(screen.queryByText("Paused")).not.toBeOnTheScreen();
    expect(screen.getByText("Count-in")).toBeOnTheScreen();
    expect(timeLeft()).toHaveTextContent("2:00");
    expect(historyRequests()).toEqual([]);
  });

  it("asks before it stops, and Keep playing goes on", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await startChordMemory();
    await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
    expect(alert).toHaveBeenCalledWith("Stop exercise?", "It's saved as stopped.", [expect.objectContaining({ text: "Keep playing", style: "cancel" }), expect.objectContaining({ text: "Stop", style: "destructive" })]);
    await answerStop(alert, "Keep playing");
    expect(historyRequests()).toEqual([]);
    expect(screen.getByText("Count-in")).toBeOnTheScreen();
  });

  it("asks the same from Stop exercise on the paused layer", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await startChordMemory();
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    await fireEvent.press(screen.getByRole("button", { name: "Stop exercise" }));
    expect(alert).toHaveBeenCalledWith("Stop exercise?", "It's saved as stopped.", expect.any(Array));
    await answerStop(alert, "Stop");
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(historyRequests()).toHaveLength(1);
  });

  it("stops: saves a stopped entry, silences the metronome and shows the summary", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await startChordMemory();
    await advance(9.5);
    await advanceToJustBeforeNextClick();
    const heardBeforeStop = engine.heardClicks();
    await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
    await answerStop(alert, "Stop");
    expect(historyRequests()).toEqual([{ method: "POST", path: "/history", body: { exerciseId: chordMemory.id, programName: null, status: "stopped", result: null } }]);
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Chord memory" })).toBeOnTheScreen();
    expect(screen.getByTestId("finished")).toHaveTextContent("0/1Finished");
    expect(screen.getByTestId("targets-hit")).toHaveTextContent("0/1Targets hit");
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01Chord memoryStopped");
    expect(screen.getByRole("image", { name: "Stopped" })).toBeOnTheScreen();
    await advance(10);
    expect(engine.heardClicks()).toEqual(heardBeforeStop);
  });

  it("asks for the count when the time is up, and saves it: short of the target", async () => {
    await startChordMemory();
    await advance(124.2);
    expect(screen.getByText("Chord memory · time's up")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "How many chords?" })).toBeOnTheScreen();
    const count = screen.getByLabelText("Count");
    expect(count).toHaveDisplayValue("");
    expect(count).toHaveStyle({ fontFamily: "Menlo" });
    expect(screen.queryByText(/short of/)).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(historyRequests()).toEqual([]);

    await fireEvent.press(screen.getByRole("button", { name: "One more" }));
    await fireEvent.press(screen.getByRole("button", { name: "One more" }));
    await fireEvent.press(screen.getByRole("button", { name: "One more" }));
    await fireEvent.press(screen.getByRole("button", { name: "One less" }));
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("2");
    expect(screen.getByText("8 short of · target 10")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Count"), "8");
    expect(screen.getByText("2 short of · target 10")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(historyRequests()).toEqual([{ method: "POST", path: "/history", body: { exerciseId: chordMemory.id, programName: null, status: "finished", result: 8 } }]);
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByTestId("finished")).toHaveTextContent("1/1Finished");
    expect(screen.getByTestId("targets-hit")).toHaveTextContent("0/1Targets hit");
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01Chord memory8 / 10 chords");
    expect(screen.getByRole("image", { name: "Target missed" })).toBeOnTheScreen();
    expect(screen.getByText("Everything above is saved in History.")).toBeOnTheScreen();
  });

  it("counts the target as hit when the count equals it", async () => {
    await startChordMemory();
    await advance(124.2);
    await fireEvent.changeText(screen.getByLabelText("Count"), "1o");
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("1");
    await fireEvent.changeText(screen.getByLabelText("Count"), "10");
    expect(screen.getByText("Target hit")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByTestId("targets-hit")).toHaveTextContent("1/1Targets hit");
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01Chord memory10 / 10 chords");
    expect(screen.getByRole("image", { name: "Target hit" })).toBeOnTheScreen();
  });

  it("keeps Save above the number pad, and closes the pad on a tap beside the count or a drag down", async () => {
    const listeners: Record<string, () => void> = {};
    jest.spyOn(Keyboard, "addListener").mockImplementation(((event: string, listener: () => void) => {
      listeners[event] = listener;
      return { remove: jest.fn() };
    }) as typeof Keyboard.addListener);
    const scrollToEnd = jest.spyOn(ScrollView.prototype as unknown as { scrollToEnd: () => void }, "scrollToEnd");
    await startChordMemory();
    await advance(124.2);
    const dismiss = jest.spyOn(Keyboard, "dismiss");
    await fireEvent(screen.getByLabelText("Count"), "focus");
    await act(async () => listeners.keyboardDidShow?.());
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(screen.getByLabelText("Count"), "7");
    const step = screen.getByTestId("end-step");
    expect(step).toHaveProp("automaticallyAdjustKeyboardInsets", true);
    expect(step).toHaveProp("keyboardDismissMode", "interactive");
    await fireEvent.press(screen.getByTestId("end-step-background"));
    expect(dismiss).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(historyRequests()).toEqual([{ method: "POST", path: "/history", body: { exerciseId: chordMemory.id, programName: null, status: "finished", result: 7 } }]);
  });

  it("never counts below 0", async () => {
    await startChordMemory();
    await advance(124.2);
    await fireEvent.press(screen.getByRole("button", { name: "One less" }));
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("0");
    await fireEvent.press(screen.getByRole("button", { name: "One less" }));
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("0");
  });

  it("saves done when the time is up on an exercise without a target, and Done goes back to where it started", async () => {
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Play Chromatic warm-up" }));
    await screen.findByText(chromaticWarmUp.note);
    await advance(123.8);
    expect(historyRequests()).toEqual([]);
    await advance(0.4);
    expect(historyRequests()).toEqual([{ method: "POST", path: "/history", body: { exerciseId: chromaticWarmUp.id, programName: null, status: "finished", result: "done" } }]);
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByTestId("finished")).toHaveTextContent("1/1Finished");
    expect(screen.queryByTestId("targets-hit")).not.toBeOnTheScreen();
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01Chromatic warm-upDone");
    expect(screen.getByRole("image", { name: "Done" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
  });

  it("saves only the end when the time runs out while it asks about stopping", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Play Chromatic warm-up" }));
    await screen.findByText(chromaticWarmUp.note);
    await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
    await advance(124.2);
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    await answerStop(alert, "Stop");
    expect(historyRequests()).toEqual([{ method: "POST", path: "/history", body: { exerciseId: chromaticWarmUp.id, programName: null, status: "finished", result: "done" } }]);
    expect(screen.getByRole("image", { name: "Done" })).toBeOnTheScreen();
  });

  it("says when the result couldn't be saved, and saves it on Try again", async () => {
    await startChordMemory();
    const answers = backend.fetch.getMockImplementation()!;
    backend.fetch.mockImplementationOnce(async () => {
      throw new TypeError("Network request failed");
    });
    await advance(124.2);
    await fireEvent.changeText(screen.getByLabelText("Count"), "12");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Couldn't save")).toBeOnTheScreen();
    expect(screen.getByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
    backend.fetch.mockImplementation(answers);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(historyRequests().at(-1)!.body).toEqual({ exerciseId: chordMemory.id, programName: null, status: "finished", result: 12 });
  });

  it("goes back without saving when the result couldn't be saved and the guitarist leaves", async () => {
    await startChordMemory();
    backend.fetch.mockImplementationOnce(async () => {
      throw new TypeError("Network request failed");
    });
    await advance(124.2);
    await fireEvent.changeText(screen.getByLabelText("Count"), "12");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Leave without saving" }));
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
  });

  it("says when the exercise is gone", async () => {
    await renderApp("/run/99");
    expect(await screen.findByText("Exercise not found")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
  });
});

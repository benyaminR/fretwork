import * as SecureStore from "expo-secure-store";
import { Alert, type AlertButton } from "react-native";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { installFakeAudioEngine } from "../../../fake-audio-engine";
import { chromaticWarmUp, installFakeBackend, gc, library, morningWarmUp } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { ProgramScreen } from "../programs/program-screen";
import { ProgramRunScreen } from "./program-run-screen";
import { RunScreen } from "./run-screen";

// Morning warm-up: Chromatic warm-up (2:00, no target), G ↔ C (1:00, target 30 changes), A minor pentatonic (2:00) and
// Chord memory (2:00, target 10 chords), each at 60 BPM after a count-in of 4 seconds.
const renderApp = (initialUrl: string) =>
  renderRouter(
    { _layout: SessionLayout, index: ExercisesScreen, "program/[id]": ProgramScreen, "run/[id]": RunScreen, "run/program/[id]": ProgramRunScreen, "sign-in": SignInScreen },
    { initialUrl },
  );

const advance = (seconds: number) => act(() => jest.advanceTimersByTime(seconds * 1000));
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const historyRequests = () => backend.requests.filter((request) => request.path === "/history").map((request) => request.body);

let backend: ReturnType<typeof installFakeBackend>;
let alert: jest.SpyInstance;

const startMorningWarmUp = async () => {
  await renderApp(`/run/program/${morningWarmUp.id}`);
  await screen.findByText("Next up · 1/4");
};

/** Starts the exercise on Next up, and plays it until its time is up. */
async function playThrough(seconds: number) {
  await press("Start");
  await advance(4 + seconds + 0.2);
}

async function answerStop(text: "Stop" | "Keep playing") {
  const buttons = alert.mock.calls.at(-1)![2] as AlertButton[];
  await act(async () => buttons.find((button) => button.text === text)!.onPress?.());
}

describe("running a program", () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    backend = installFakeBackend(library, [morningWarmUp]);
    installFakeAudioEngine();
    alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it("opens Next up for the first exercise: X, the program, how far, the name, its settings and the exercise drawn big", async () => {
    await startMorningWarmUp();
    expect(screen.getByRole("button", { name: "Stop program" })).toBeOnTheScreen();
    expect(screen.getByText("Morning warm-up")).toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByText("Next up · 1/4")).toHaveStyle({ color: colors.accent });
    expect(screen.getByRole("header", { name: "Chromatic warm-up" })).toBeOnTheScreen();
    expect(screen.getByText("2:00 · 60 BPM")).toHaveStyle({ fontFamily: "Menlo" });
    expect(screen.getByText(chromaticWarmUp.note)).toBeOnTheScreen();
    expect(screen.queryByText("So far")).toBeNull();
    expect(screen.getByRole("button", { name: "Start" })).toHaveStyle({ backgroundColor: colors.accent });
    await advance(10);
    expect(screen.getByText("Next up · 1/4")).toBeOnTheScreen();
    expect(historyRequests()).toEqual([]);
  });

  it("plays the count-in on Start, with the program and how far above the exercise's name", async () => {
    const engine = installFakeAudioEngine();
    await startMorningWarmUp();
    await press("Start");
    expect(screen.getByText("Count-in")).toBeOnTheScreen();
    expect(screen.getByText("Morning warm-up · 1/4")).toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByText("Chromatic warm-up")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Skip" })).toBeOnTheScreen();
    await advance(3.5);
    expect(engine.heardClicks().map((click) => click.isAccent)).toEqual([true, false, false, false]);
  });

  it("saves done with the program's name and goes on to Next up, with the results so far", async () => {
    await startMorningWarmUp();
    await playThrough(120);
    expect(historyRequests()).toEqual([{ exerciseId: chromaticWarmUp.id, programName: "Morning warm-up", status: "finished", result: "done" }]);
    expect(await screen.findByText("Next up · 2/4")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "G ↔ C" })).toBeOnTheScreen();
    expect(screen.getByText("1:00 · 60 BPM · ≥ 30 changes")).toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "G chord" })).toBeOnTheScreen();
    expect(screen.getByText("So far")).toBeOnTheScreen();
    expect(screen.getByTestId("so-far-row")).toHaveTextContent("Chromatic warm-upDone");
    expect(within(screen.getByTestId("so-far-row")).getByRole("image", { name: "Done" })).toBeOnTheScreen();
  });

  it("goes from the end step's Save to Next up, the result against the target in the results so far", async () => {
    await startMorningWarmUp();
    await playThrough(120);
    await screen.findByText("Next up · 2/4");
    await playThrough(60);
    expect(screen.getByText("Morning warm-up · 2/4")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "How many changes?" })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Count"), "28");
    await press("Save");
    expect(await screen.findByText("Next up · 3/4")).toBeOnTheScreen();
    expect(historyRequests().at(-1)).toEqual({ exerciseId: gc.id, programName: "Morning warm-up", status: "finished", result: 28 });
    const rows = screen.getAllByTestId("so-far-row");
    expect(rows[1]).toHaveTextContent("G ↔ C28 / 30 changes");
    expect(within(rows[1]!).getByRole("image", { name: "Target missed" })).toBeOnTheScreen();
  });

  it("skips an exercise: saves it as skipped and goes to Next up", async () => {
    await startMorningWarmUp();
    await press("Start");
    await advance(8);
    await press("Skip");
    expect(historyRequests()).toEqual([{ exerciseId: chromaticWarmUp.id, programName: "Morning warm-up", status: "skipped", result: null }]);
    expect(await screen.findByText("Next up · 2/4")).toBeOnTheScreen();
    expect(screen.getByTestId("so-far-row")).toHaveTextContent("Chromatic warm-upSkipped");
    expect(screen.getByRole("image", { name: "Skipped" })).toBeOnTheScreen();
  });

  it("has no Skip when an exercise runs on its own", async () => {
    await renderApp(`/run/${gc.id}`);
    await screen.findByText("On its own");
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    await press("Pause");
    expect(screen.getByRole("button", { name: "Stop exercise" })).toBeOnTheScreen();
  });

  it("plays to the end and shows the summary: done, finished, targets hit and each result", async () => {
    await startMorningWarmUp();
    await playThrough(120);
    await screen.findByText("Next up · 2/4");
    await playThrough(60);
    await fireEvent.changeText(screen.getByLabelText("Count"), "28");
    await press("Save");
    await screen.findByText("Next up · 3/4");
    await press("Start");
    await press("Skip");
    await screen.findByText("Next up · 4/4");
    await playThrough(120);
    await fireEvent.changeText(screen.getByLabelText("Count"), "10");
    await press("Save");
    expect(await screen.findByText("Program done")).toHaveStyle({ color: colors.accent });
    expect(screen.getByRole("header", { name: "Morning warm-up" })).toBeOnTheScreen();
    expect(screen.getByTestId("finished")).toHaveTextContent("3/4Finished");
    expect(screen.getByTestId("targets-hit")).toHaveTextContent("1/2Targets hit");
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01Chromatic warm-upDone");
    expect(screen.getByTestId("summary-row-2")).toHaveTextContent("02G ↔ C28 / 30 changes");
    expect(within(screen.getByTestId("summary-row-2")).getByText("28 / 30 changes")).toHaveStyle({ color: colors.bad });
    expect(screen.getByTestId("summary-row-3")).toHaveTextContent("03A minor pentatonicSkipped");
    expect(screen.getByTestId("summary-row-4")).toHaveTextContent("04Chord memory10 / 10 chords");
    expect(within(screen.getByTestId("summary-row-4")).getByRole("image", { name: "Target hit" })).toBeOnTheScreen();
    expect(historyRequests().map((entry) => (entry as { programName: string }).programName)).toEqual(Array(4).fill("Morning warm-up"));
  });

  it("asks before stopping from the paused layer's Stop program, and Keep playing goes on", async () => {
    await startMorningWarmUp();
    await press("Start");
    await advance(10);
    await press("Pause");
    await press("Stop program");
    expect(alert).toHaveBeenCalledWith("Stop program?", "Finished exercises stay saved.", [
      expect.objectContaining({ text: "Keep playing", style: "cancel" }),
      expect.objectContaining({ text: "Stop", style: "destructive" }),
    ]);
    await answerStop("Keep playing");
    expect(screen.getByText("Paused")).toBeOnTheScreen();
    expect(historyRequests()).toEqual([]);
  });

  it("stops: saves the current exercise as stopped and shows the summary, with the rest not played", async () => {
    await startMorningWarmUp();
    await playThrough(120);
    await screen.findByText("Next up · 2/4");
    await press("Start");
    await advance(10);
    await press("Stop");
    await answerStop("Stop");
    expect(historyRequests().at(-1)).toEqual({ exerciseId: gc.id, programName: "Morning warm-up", status: "stopped", result: null });
    expect(await screen.findByText("Program stopped")).toBeOnTheScreen();
    expect(screen.getByTestId("finished")).toHaveTextContent("1/4Finished");
    expect(screen.queryByTestId("targets-hit")).toBeNull();
    expect(screen.getByTestId("summary-row-2")).toHaveTextContent("02G ↔ CStopped");
    expect(screen.getByRole("image", { name: "Stopped" })).toBeOnTheScreen();
    expect(screen.getByTestId("summary-row-3")).toHaveTextContent("03A minor pentatonicNot played");
    expect(screen.getByTestId("summary-row-4")).toHaveTextContent("04Chord memoryNot played");
    expect(screen.getByText("Everything above is saved in History.")).toBeOnTheScreen();
  });

  it("stops from the end step, saving the exercise as stopped", async () => {
    await startMorningWarmUp();
    await press("Start");
    await press("Skip");
    await screen.findByText("Next up · 2/4");
    await playThrough(60);
    await press("Stop");
    await answerStop("Stop");
    expect(historyRequests().at(-1)).toEqual({ exerciseId: gc.id, programName: "Morning warm-up", status: "stopped", result: null });
    expect(await screen.findByText("Program stopped")).toBeOnTheScreen();
  });

  it("stops from Next up without saving the exercise that never started", async () => {
    await startMorningWarmUp();
    await playThrough(120);
    await screen.findByText("Next up · 2/4");
    await press("Stop program");
    await answerStop("Stop");
    expect(historyRequests()).toHaveLength(1);
    expect(await screen.findByText("Program stopped")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01Chromatic warm-upDone");
    expect(screen.getByTestId("summary-row-2")).toHaveTextContent("02G ↔ CNot played");
  });

  it("saves nothing more when the time ran out while it asked about stopping", async () => {
    await startMorningWarmUp();
    await press("Start");
    await press("Stop");
    await advance(124.2);
    expect(await screen.findByText("Next up · 2/4")).toBeOnTheScreen();
    await answerStop("Stop");
    expect(historyRequests()).toEqual([{ exerciseId: chromaticWarmUp.id, programName: "Morning warm-up", status: "finished", result: "done" }]);
    expect(await screen.findByText("Program stopped")).toBeOnTheScreen();
  });

  it("stops after the save when Stop is answered while the end is being saved", async () => {
    await startMorningWarmUp();
    const answers = backend.fetch.getMockImplementation()!;
    let answerSave = () => {};
    backend.fetch.mockImplementation(async (url, init) => {
      if (!url.endsWith("/history")) return answers(url, init);
      await new Promise<void>((resolve) => (answerSave = resolve));
      return answers(url, init);
    });
    await press("Start");
    await press("Stop");
    await advance(124.2);
    await answerStop("Stop");
    await act(async () => answerSave());
    expect(await screen.findByText("Program stopped")).toBeOnTheScreen();
    expect(historyRequests()).toEqual([{ exerciseId: chromaticWarmUp.id, programName: "Morning warm-up", status: "finished", result: "done" }]);
    expect(screen.getByTestId("summary-row-2")).toHaveTextContent("02G ↔ CNot played");
  });

  it("is done, not stopped, when the last exercise ended while it asked about stopping", async () => {
    backend = installFakeBackend(library, [{ id: 2, name: "Quick one", exerciseIds: [chromaticWarmUp.id] }]);
    await renderApp("/run/program/2");
    await screen.findByText("Next up · 1/1");
    await press("Start");
    await press("Stop");
    await advance(124.2);
    expect(await screen.findByText("Program done")).toBeOnTheScreen();
    await answerStop("Stop");
    expect(screen.getByText("Program done")).toBeOnTheScreen();
    expect(historyRequests()).toHaveLength(1);
  });

  it("goes back with Done to where the run started", async () => {
    await renderApp(`/program/${morningWarmUp.id}`);
    await fireEvent.press(await screen.findByRole("button", { name: "Play program · 7:00" }));
    await screen.findByText("Next up · 1/4");
    await press("Stop program");
    await answerStop("Stop");
    await fireEvent.press(await screen.findByRole("button", { name: "Done" }));
    expect(await screen.findByDisplayValue("Morning warm-up")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Program" })).toBeOnTheScreen();
  });

  it("says when a result couldn't be saved, and goes on after Try again", async () => {
    await startMorningWarmUp();
    const answers = backend.fetch.getMockImplementation()!;
    backend.fetch.mockImplementationOnce(async () => {
      throw new TypeError("Network request failed");
    });
    await press("Start");
    await press("Skip");
    expect(await screen.findByText("Couldn't save")).toBeOnTheScreen();
    backend.fetch.mockImplementation(answers);
    await press("Try again");
    expect(await screen.findByText("Next up · 2/4")).toBeOnTheScreen();
    expect(historyRequests().at(-1)).toEqual({ exerciseId: chromaticWarmUp.id, programName: "Morning warm-up", status: "skipped", result: null });
  });

  it("says when the program has nothing to play, or is gone", async () => {
    backend = installFakeBackend(library, [{ id: 1, name: "Later", exerciseIds: [] }]);
    await renderApp("/run/program/1");
    expect(await screen.findByText("Nothing to play")).toBeOnTheScreen();
    await press("Close");
    await renderApp("/run/program/99");
    expect(await screen.findByText("Program not found")).toBeOnTheScreen();
  });
});


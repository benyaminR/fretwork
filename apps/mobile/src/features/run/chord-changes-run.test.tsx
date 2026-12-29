// Running a chord-change exercise: its two chords huge, and with detection on the mic counting the changes live.
import * as SecureStore from "expo-secure-store";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { installFakeAudioEngine } from "../../../fake-audio-engine";
import { installFakeBackend, gc, gd, library } from "../../../fake-backend";
import { testSound } from "../../../test-sound";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { RunScreen } from "./run-screen";

/** C and G strummed in turn, one strum a second from 0.5 s. */
const { sampleRate, seconds } = testSound("g-c-changes.wav");

const advance = (seconds: number) => act(() => jest.advanceTimersByTime(seconds * 1000));
let engine: ReturnType<typeof installFakeAudioEngine>;
let backend: ReturnType<typeof installFakeBackend>;

/** Starts `name` (1:00 at 60 BPM, target 30) with ▶ on its tile. */
async function start(name: string) {
  await renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "run/[id]": RunScreen, "sign-in": SignInScreen }, { initialUrl: "/" });
  await fireEvent.press(await screen.findByRole("button", { name: `Play ${name}` }));
  await screen.findByText(name, { exact: true });
}

/** The mic hears the test sound from `from` to `to` seconds. */
const hear = (from: number, to: number) => act(() => engine.hearSound(seconds(from, to), sampleRate));
const card = (chord: string) => screen.getByTestId(`chord-card-${chord}`);
const count = () => screen.getByTestId("changes-count");

describe("a chord-change run", () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    backend = installFakeBackend();
    engine = installFakeAudioEngine();
  });

  it("shows its two chords huge, asks for the mic, and listens only after the count-in", async () => {
    await start("G ↔ C");
    expect(within(card("G")).getByRole("image", { name: "G chord" })).toBeOnTheScreen();
    expect(within(card("C")).getByRole("image", { name: "C chord" })).toBeOnTheScreen();
    expect(engine.micAskedCount()).toBe(1);
    expect(engine.isListening()).toBe(false);
    await advance(4.2);
    expect(engine.isListening()).toBe(true);
    expect(count()).toHaveTextContent("0");
    expect(count()).toHaveStyle({ fontFamily: "Menlo" });
    expect(screen.getByText("Changes · target 30")).toBeOnTheScreen();
    expect(screen.queryByText("Hearing")).not.toBeOnTheScreen();
  });

  it("holds the count-in and the timer while the mic's question is open", async () => {
    engine = installFakeAudioEngine({ isMicAnswered: false });
    await start("G ↔ C");
    await advance(10);
    expect(screen.getByTestId("time-left")).toHaveTextContent("1:00");
    expect(screen.queryByTestId("count-in-number")).not.toBeOnTheScreen();
    expect(engine.heardClicks()).toEqual([]);
    await act(async () => engine.answerMic(true));
    await advance(0.5);
    expect(screen.getByTestId("count-in-number")).toHaveTextContent("1");
    await advance(4);
    expect(engine.isListening()).toBe(true);
  });

  it("counts the changes live and outlines the chord it hears, labelled HEARING", async () => {
    await start("G ↔ C");
    await advance(4.2);
    await hear(0, 1.45);
    expect(count()).toHaveTextContent("0");
    expect(card("C")).toHaveStyle({ borderColor: colors.accent, backgroundColor: colors.accentSoft });
    expect(within(card("C")).getByText("Hearing")).toBeOnTheScreen();
    expect(card("G")).toHaveStyle({ borderColor: colors.line });
    expect(within(card("G")).queryByText("Hearing")).not.toBeOnTheScreen();
    await hear(1.45, 2.45);
    expect(count()).toHaveTextContent("1");
    expect(within(card("G")).getByText("Hearing")).toBeOnTheScreen();
    expect(card("C")).toHaveStyle({ borderColor: colors.line });
    await hear(2.45, 3.45);
    expect(count()).toHaveTextContent("2");
    expect(within(card("C")).getByText("Hearing")).toBeOnTheScreen();
  });

  it("freezes the count on pause, says it on the paused layer, and goes on counting after the count-in", async () => {
    await start("G ↔ C");
    await advance(4.2);
    await hear(0, 2.45);
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByText("1 change so far. A one-bar count-in plays before it goes on.")).toBeOnTheScreen();
    expect(engine.isListening()).toBe(false);
    await fireEvent.press(screen.getAllByRole("button", { name: "Resume" })[0]!);
    expect(engine.isListening()).toBe(false);
    await advance(4.2);
    expect(engine.isListening()).toBe(true);
    await hear(2.45, 3.45);
    expect(count()).toHaveTextContent("2");
  });

  it("starts the count again from 0 on restart", async () => {
    await start("G ↔ C");
    await advance(4.2);
    await hear(0, 2.45);
    expect(count()).toHaveTextContent("1");
    await fireEvent.press(screen.getByRole("button", { name: "Restart" }));
    expect(engine.isListening()).toBe(false);
    await advance(4.2);
    expect(count()).toHaveTextContent("0");
    expect(screen.queryByText("Hearing")).not.toBeOnTheScreen();
    await hear(2.45, 4.45);
    expect(count()).toHaveTextContent("1");
    expect(engine.micAskedCount()).toBe(1);
  });

  it("asks for the count at the end, filled in with what it heard, and saves it", async () => {
    await start("G ↔ C");
    await advance(4.2);
    await hear(0, 3.45);
    await advance(60.2);
    expect(await screen.findByText("G ↔ C · time's up")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "How many changes?" })).toBeOnTheScreen();
    expect(engine.isListening()).toBe(false);
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("2");
    expect(screen.getByText("Heard 2 · fix it if it's off")).toHaveStyle({ color: colors.accent });
    expect(screen.getByText("28 short of · target 30")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "One more" }));
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("3");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(backend.requests.filter((request) => request.path === "/history").map((request) => request.body)).toEqual([
      { exerciseId: gc.id, programName: null, status: "finished", result: 3 },
    ]);
  });

  it("goes on with the timer and the metronome when the mic is refused, and asks for the count at the end", async () => {
    engine = installFakeAudioEngine({ isMicAllowed: false });
    await start("G ↔ C");
    expect(await screen.findByText("Mic off · type the count at the end")).toBeOnTheScreen();
    await advance(6.2);
    expect(engine.isListening()).toBe(false);
    expect(screen.getByTestId("time-left")).toHaveTextContent("0:58");
    expect(engine.heardClicks().length).toBeGreaterThan(4);
    expect(screen.getByText("Count your changes · target 30")).toBeOnTheScreen();
    expect(screen.getByText("You type the total at the end.")).toBeOnTheScreen();
    expect(screen.queryByTestId("changes-count")).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByText("A one-bar count-in plays before it goes on.")).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole("button", { name: "Resume" })[0]!);
    await advance(64.2);
    expect(await screen.findByText("Mic was off · type what you counted")).toBeOnTheScreen();
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("");
  });

  it("never asks for the mic with detection off: you count, and type it at the end", async () => {
    backend = installFakeBackend(library.map((exercise) => (exercise.id === gd.id ? { ...gd, detectionOn: false } : exercise)));
    await start("G ↔ D");
    await advance(4.2);
    expect(engine.micAskedCount()).toBe(0);
    expect(engine.isListening()).toBe(false);
    expect(screen.getByText("Count your changes · target 30")).toBeOnTheScreen();
    expect(screen.queryByText("Mic off · type the count at the end")).not.toBeOnTheScreen();
    await advance(60.2);
    expect(await screen.findByText("Mic was off · type what you counted")).toBeOnTheScreen();
    expect(screen.getByLabelText("Count")).toHaveDisplayValue("");
    expect(screen.queryByText(/short of/)).not.toBeOnTheScreen();
  });

  it("says Target hit when the count heard reaches the target", async () => {
    backend = installFakeBackend(library.map((exercise) => (exercise.id === gc.id ? { ...gc, target: 2 } : exercise)));
    await start("G ↔ C");
    await advance(4.2);
    await hear(0, 3.45);
    await advance(60.2);
    expect(await screen.findByText("Target hit")).toBeOnTheScreen();
  });
});

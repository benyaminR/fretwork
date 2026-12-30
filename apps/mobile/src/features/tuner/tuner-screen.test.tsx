import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";
import { Linking } from "react-native";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { installFakeAudioEngine, silence, tone } from "../../../fake-audio-engine";
import { installFakeBackend } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { TunerScreen } from "./tuner-screen";

jest.mock("expo-haptics", () => ({
  ...jest.requireActual<typeof import("expo-haptics")>("expo-haptics"),
  notificationAsync: jest.fn(async () => undefined),
}));

let engine: ReturnType<typeof installFakeAudioEngine>;
let backend: ReturnType<typeof installFakeBackend>;

/** The mic hears a string ringing at `hz` for two buffers. */
const play = (hz: number) => act(() => engine.hear(tone(hz), tone(hz)));
/** The mic hears nothing clear for long enough to lose the note. */
const stopPlaying = () => act(() => engine.hear(silence(), silence(), silence()));

/** Opens the tuner with the round Tuner button of the Exercises screen. */
async function openTuner() {
  await renderRouter({ _layout: SessionLayout, index: ExercisesScreen, tuner: TunerScreen }, { initialUrl: "/" });
  await fireEvent.press(await screen.findByRole("button", { name: "Tuner" }));
  await screen.findByRole("header", { name: "Tuner" });
}

const stringBox = (name: string) => screen.getByLabelText(name);
const note = () => screen.getByTestId("tuner-note");
const octave = () => screen.getByTestId("tuner-octave");

describe("TunerScreen", () => {
  beforeEach(async () => {
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    backend = installFakeBackend();
    engine = installFakeAudioEngine();
    jest.mocked(Haptics.notificationAsync).mockClear();
  });

  it("opens from the Exercises screen's round Tuner button, with Back, Tuner and A = 440", async () => {
    await openTuner();
    expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
    expect(screen.getByText("A = 440")).toBeOnTheScreen();
    expect(screen.getByText("Standard tuning. The string is found by itself.")).toBeOnTheScreen();
  });

  it("asks for the mic when it opens, and listens", async () => {
    await openTuner();
    expect(engine.micAskedCount()).toBe(1);
    expect(engine.isListening()).toBe(true);
  });

  it("shows six string boxes, E A D G B E numbered 6 to 1, none lit before a string is heard", async () => {
    await openTuner();
    for (const name of ["String 6, E", "String 5, A", "String 4, D", "String 3, G", "String 2, B", "String 1, E"]) {
      expect(stringBox(name)).toHaveStyle({ backgroundColor: colors.card });
      expect(stringBox(name)).not.toBeSelected();
    }
    expect(within(stringBox("String 5, A")).getByText("A")).toBeOnTheScreen();
    expect(within(stringBox("String 5, A")).getByText("5")).toBeOnTheScreen();
  });

  it("asks to play a string while it hears no clear note", async () => {
    await openTuner();
    expect(screen.getByText("Play a string")).toBeOnTheScreen();
    expect(screen.getByText("Listening")).toBeOnTheScreen();
    expect(screen.queryByTestId("cents-marker")).not.toBeOnTheScreen();
  });

  it("shows a flat string: FLAT · TUNE UP, the note huge with its octave, the cents and the Hz, its box lit", async () => {
    await openTuner();
    await play(109.24);
    expect(screen.getByText("Flat · tune up")).toBeOnTheScreen();
    expect(note()).toHaveTextContent("A");
    expect(note()).toHaveStyle({ color: colors.accent, fontSize: 180 });
    expect(octave()).toHaveTextContent("2");
    expect(octave()).toHaveStyle({ color: colors.accent });
    expect(screen.getByText("−12 cents")).toBeOnTheScreen();
    expect(screen.getByText(/^109\.\d Hz$/)).toBeOnTheScreen();
    expect(screen.getByTestId("cents-marker")).toHaveStyle({ backgroundColor: colors.accent });
    expect(stringBox("String 5, A")).toBeSelected();
    expect(stringBox("String 5, A")).toHaveStyle({ backgroundColor: colors.accent });
    expect(stringBox("String 6, E")).not.toBeSelected();
    expect(screen.queryByText("Play a string")).not.toBeOnTheScreen();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it("shows a sharp string: SHARP · TUNE DOWN and the cents with a plus", async () => {
    await openTuner();
    await play(199.43);
    expect(screen.getByText("Sharp · tune down")).toBeOnTheScreen();
    expect(note()).toHaveTextContent("G");
    expect(octave()).toHaveTextContent("3");
    expect(screen.getByText("+30 cents")).toBeOnTheScreen();
    expect(stringBox("String 3, G")).toBeSelected();
  });

  it("turns everything green within ±5 cents, with one haptic tap", async () => {
    await openTuner();
    await play(325.88);
    expect(screen.getByText("−20 cents")).toBeOnTheScreen();
    await play(329.63);
    expect(screen.getByText("In tune")).toHaveStyle({ color: colors.good });
    expect(note()).toHaveTextContent("E");
    expect(octave()).toHaveTextContent("4");
    expect(note()).toHaveStyle({ color: colors.good });
    expect(octave()).toHaveStyle({ color: colors.good });
    expect(screen.getByText("±0 cents")).toBeOnTheScreen();
    expect(screen.getByTestId("cents-marker")).toHaveStyle({ backgroundColor: colors.good });
    expect(stringBox("String 1, E")).toHaveStyle({ backgroundColor: colors.good });
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });

  it("taps once while the string stays in tune, and again when it comes back in tune", async () => {
    await openTuner();
    await play(329.63);
    await play(330.2);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    await play(325.88);
    await play(329.63);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(2);
  });

  it("goes back to Play a string when the note fades", async () => {
    await openTuner();
    await play(110);
    await stopPlaying();
    expect(screen.getByText("Play a string")).toBeOnTheScreen();
    expect(stringBox("String 5, A")).not.toBeSelected();
    expect(screen.queryByTestId("cents-marker")).not.toBeOnTheScreen();
  });

  it("saves nothing, and stops the mic when it leaves", async () => {
    await openTuner();
    await play(110);
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    expect(engine.isListening()).toBe(false);
    expect(backend.requests.filter((request) => request.method !== "GET")).toEqual([]);
  });

  describe("with the mic refused", () => {
    beforeEach(() => {
      engine = installFakeAudioEngine({ isMicAllowed: false });
    });

    it("says the tuner can't hear you, and Open Settings opens the app's settings", async () => {
      const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
      await openTuner();
      expect(await screen.findByRole("header", { name: "The tuner can't hear you" })).toBeOnTheScreen();
      expect(screen.getByText("Microphone access is off. Allow it in Settings › Privacy › Microphone, then come back.")).toBeOnTheScreen();
      expect(screen.queryByText("A = 440")).not.toBeOnTheScreen();
      expect(engine.isListening()).toBe(false);
      await fireEvent.press(screen.getByRole("button", { name: "Open Settings" }));
      expect(openSettings).toHaveBeenCalledTimes(1);
      openSettings.mockRestore();
    });

    it("still goes back", async () => {
      await openTuner();
      await screen.findByRole("header", { name: "The tuner can't hear you" });
      await fireEvent.press(screen.getByRole("button", { name: "Back" }));
      expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    });
  });
});

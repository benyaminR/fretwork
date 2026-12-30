import * as SecureStore from "expo-secure-store";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { installFakeAudioEngine, silence, tone } from "../../../fake-audio-engine";
import { aMinorPentatonic, installFakeBackend } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { RunScreen } from "./run-screen";

/** Moves Jest's clock, and with it the fake engine's, on by `seconds`. */
const advance = (seconds: number) => act(() => jest.advanceTimersByTime(seconds * 1000));

let engine: ReturnType<typeof installFakeAudioEngine>;
let backend: ReturnType<typeof installFakeBackend>;

/** The mic hears a note played and let ring for three buffers, then a gap. */
const play = (hz: number) => act(() => engine.hear(tone(hz), tone(hz), tone(hz), silence()));
const A4 = 440;
const C5 = 523.25;
const D5 = 587.33;
const As4 = 466.16;

/** Starts A minor pentatonic (2:00 at 60 BPM, detection on) with ▶ on its tile, still in its count-in. */
async function startScale() {
  await renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "run/[id]": RunScreen }, { initialUrl: "/" });
  await fireEvent.press(await screen.findByRole("button", { name: "Play A minor pentatonic" }));
  await screen.findByText("A minor pentatonic", { exact: true });
}

/** Past the one-bar count-in at 60 BPM. */
const afterCountIn = () => advance(4.5);

const chip = (index: number) => screen.getByTestId(`note-chip-${index}`);
const fretboard = () => screen.getByRole("image", { name: /^A minor pentatonic, frets 5 to 9/ });

describe("RunScreen: a scale", () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    backend = installFakeBackend();
    engine = installFakeAudioEngine();
  });

  it("shows the root huge with the type, the fretboard box and the notes heard", async () => {
    await startScale();
    await afterCountIn();
    expect(screen.getByText("A", { exact: true })).toHaveStyle({ color: colors.accent, fontSize: 72 });
    expect(screen.getByText("Minor pentatonic")).toBeOnTheScreen();
    expect(fretboard()).toBeOnTheScreen();
    expect(screen.getByText("Notes heard · newest first")).toBeOnTheScreen();
    expect(screen.getByText("Play a note…")).toBeOnTheScreen();
  });

  it("asks for the mic when the run starts", async () => {
    await startScale();
    expect(engine.micAskedCount()).toBe(1);
  });

  describe("while the mic's question is open", () => {
    beforeEach(() => {
      engine = installFakeAudioEngine({ isMicAnswered: false });
    });

    it("holds the count-in and the timer until it is answered", async () => {
      await startScale();
      await advance(13);
      expect(screen.getByTestId("time-left")).toHaveTextContent("2:00");
      expect(screen.queryByTestId("count-in-number")).not.toBeOnTheScreen();
      expect(engine.heardClicks()).toEqual([]);
      await act(async () => engine.answerMic(true));
      await advance(0.5);
      expect(screen.getByTestId("count-in-number")).toHaveTextContent("1");
      await afterCountIn();
      await advance(10);
      expect(screen.getByTestId("time-left")).toHaveTextContent("1:50");
      await play(A4);
      expect(chip(0)).toHaveTextContent("A");
    });

    it("starts the count-in once it is refused too", async () => {
      await startScale();
      await advance(5);
      await act(async () => engine.answerMic(false));
      await advance(0.5);
      expect(screen.getByTestId("count-in-number")).toHaveTextContent("1");
      expect(screen.getByText("Mic off · no note check")).toBeOnTheScreen();
    });
  });

  it("shows a note in the scale as a green chip, lit green on the fretboard", async () => {
    await startScale();
    await afterCountIn();
    await play(A4);
    expect(chip(0)).toHaveTextContent("A");
    expect(chip(0)).toHaveStyle({ backgroundColor: colors.good });
    expect(screen.queryByText("OUT")).not.toBeOnTheScreen();
    expect(screen.queryByText("Play a note…")).not.toBeOnTheScreen();
    expect(fretboard()).toHaveProp("accessibilityLabel", "A minor pentatonic, frets 5 to 9, hearing A, in the scale");
  });

  it("shows a note out of the scale as a red chip marked OUT, lit red on the fretboard", async () => {
    await startScale();
    await afterCountIn();
    await play(As4);
    expect(chip(0)).toHaveTextContent("A#OUT");
    expect(chip(0)).toHaveStyle({ backgroundColor: colors.bad });
    expect(fretboard()).toHaveProp("accessibilityLabel", "A minor pentatonic, frets 5 to 9, hearing A#, out of the scale");
  });

  it("puts the newest note first", async () => {
    await startScale();
    await afterCountIn();
    await play(A4);
    await play(C5);
    await play(As4);
    await play(D5);
    expect(chip(0)).toHaveTextContent("D");
    expect(chip(1)).toHaveTextContent("A#OUT");
    expect(chip(2)).toHaveTextContent("C");
    expect(chip(3)).toHaveTextContent("A");
    expect(chip(1)).toHaveStyle({ backgroundColor: colors.bad });
    expect(chip(2)).toHaveStyle({ backgroundColor: colors.good });
  });

  it("keeps the last eight notes", async () => {
    await startScale();
    await afterCountIn();
    for (let note = 0; note < 9; note++) await play(note % 2 === 0 ? A4 : C5);
    expect(chip(7)).toBeOnTheScreen();
    expect(screen.queryByTestId("note-chip-8")).not.toBeOnTheScreen();
  });

  it("doesn't listen during the count-in", async () => {
    await startScale();
    await advance(1);
    await play(A4);
    await afterCountIn();
    expect(screen.queryByTestId("note-chip-0")).not.toBeOnTheScreen();
  });

  it("freezes on pause, and listens again after the count-in of resume", async () => {
    await startScale();
    await afterCountIn();
    await play(A4);
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    await play(C5);
    await fireEvent.press(screen.getAllByRole("button", { name: "Resume" })[0]!);
    await play(D5);
    expect(screen.queryByTestId("note-chip-1")).not.toBeOnTheScreen();
    await afterCountIn();
    await play(D5);
    expect(chip(0)).toHaveTextContent("D");
    expect(chip(1)).toHaveTextContent("A");
    expect(screen.queryByTestId("note-chip-2")).not.toBeOnTheScreen();
  });

  it("lights no note on the fretboard during the count-in of resume, and keeps the chips", async () => {
    await startScale();
    await afterCountIn();
    await play(A4);
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    await fireEvent.press(screen.getAllByRole("button", { name: "Resume" })[0]!);
    expect(fretboard()).toHaveProp("accessibilityLabel", "A minor pentatonic, frets 5 to 9");
    expect(chip(0)).toHaveTextContent("A");
    await afterCountIn();
    expect(fretboard()).toHaveProp("accessibilityLabel", "A minor pentatonic, frets 5 to 9, hearing A, in the scale");
  });

  it("forgets the notes heard on restart", async () => {
    await startScale();
    await afterCountIn();
    await play(A4);
    await fireEvent.press(screen.getByRole("button", { name: "Restart" }));
    await afterCountIn();
    expect(screen.queryByTestId("note-chip-0")).not.toBeOnTheScreen();
    expect(fretboard()).toHaveProp("accessibilityLabel", "A minor pentatonic, frets 5 to 9");
    await play(C5);
    expect(chip(0)).toHaveTextContent("C");
  });

  it("saves done when the time is up and shows the summary", async () => {
    await startScale();
    await afterCountIn();
    await play(A4);
    await advance(120);
    expect(backend.requests.filter((request) => request.path === "/history")).toEqual([
      { method: "POST", path: "/history", body: { exerciseId: aMinorPentatonic.id, programName: null, status: "finished", result: "done" } },
    ]);
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01A minor pentatonicDone");
  });

  it("stops listening when it leaves the run", async () => {
    await startScale();
    await afterCountIn();
    await advance(120);
    await screen.findByText("Saved");
    await play(A4);
    expect(screen.queryByTestId("note-chip-0")).not.toBeOnTheScreen();
  });

  describe("with the mic refused", () => {
    beforeEach(() => {
      engine = installFakeAudioEngine({ isMicAllowed: false });
    });

    it("shows the fretboard box without notes heard, and the pill Mic off", async () => {
      await startScale();
      await afterCountIn();
      await play(A4);
      expect(screen.getByText("Mic off · no note check")).toBeOnTheScreen();
      expect(fretboard()).toBeOnTheScreen();
      expect(screen.queryByText("Notes heard · newest first")).not.toBeOnTheScreen();
      expect(screen.queryByTestId("note-chip-0")).not.toBeOnTheScreen();
    });

    it("still saves done when the time is up", async () => {
      await startScale();
      await advance(124.5);
      expect(await screen.findByText("Saved")).toBeOnTheScreen();
    });
  });

  describe("with detection off", () => {
    beforeEach(() => {
      backend = installFakeBackend([{ ...aMinorPentatonic, detectionOn: false }]);
    });

    it("shows the fretboard box without notes heard, and neither asks for nor listens to the mic", async () => {
      await startScale();
      await afterCountIn();
      await play(A4);
      expect(engine.micAskedCount()).toBe(0);
      expect(fretboard()).toBeOnTheScreen();
      expect(screen.getByText("Up and down the box, one note per click")).toBeOnTheScreen();
      expect(screen.queryByText("Notes heard · newest first")).not.toBeOnTheScreen();
      expect(screen.queryByText("Mic off · no note check")).not.toBeOnTheScreen();
      expect(screen.queryByTestId("note-chip-0")).not.toBeOnTheScreen();
    });
  });
});

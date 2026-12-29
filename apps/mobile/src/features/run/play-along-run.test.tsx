// Running a play-along: Wonderwall (87 BPM, capo 2, 82 bars, beat 1 at 2.759 s, 235.3 s long) with its backing track.
import * as SecureStore from "expo-secure-store";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import wonderwallBackingTrack from "../../../assets/songs/wonderwall.m4a";
import { installFakeAudioEngine } from "../../../fake-audio-engine";
import { installFakeBackend, wonderwall } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { RunScreen } from "./run-screen";

const advance = (seconds: number) => act(() => jest.advanceTimersByTime(seconds * 1000));

let engine: ReturnType<typeof installFakeAudioEngine>;
let backend: ReturnType<typeof installFakeBackend>;

/** Runs Wonderwall at `speedPercent`, on its own. */
async function startWonderwall(speedPercent: number, metronomeOn = false) {
  backend = installFakeBackend([{ ...wonderwall, speedPercent, metronomeOn }]);
  await renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "run/[id]": RunScreen }, { initialUrl: `/run/${wonderwall.id}` });
  await screen.findByText("On its own");
}

describe("a play-along run", () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    engine = installFakeAudioEngine();
  });

  it("shows the song at its speed, the current chord huge with its diagram, the next chord, the next 8 bars and the bar", async () => {
    await startWonderwall(80);
    expect(screen.getByText("Oasis · capo 2 · 80% · 70 BPM")).toBeOnTheScreen();
    expect(screen.getByTestId("current-chord")).toHaveTextContent("Em7");
    expect(screen.getByTestId("current-chord")).toHaveStyle({ color: colors.accent });
    expect(screen.getByRole("image", { name: "Em7 chord" })).toBeOnTheScreen();
    expect(screen.getByText("Next")).toBeOnTheScreen();
    expect(screen.getByTestId("next-chord")).toHaveTextContent("G");
    expect(screen.getByRole("image", { name: "G chord" })).toBeOnTheScreen();
    expect(screen.getByTestId("bar-strip")).toHaveTextContent("Em7GDsus4A7sus4Em7GDsus4A7sus4");
    expect(screen.getByText("Bar 1 / 82")).toBeOnTheScreen();
  });

  it("counts down the song's length at its speed: 235.3 s at 80 % is 4:54", async () => {
    await startWonderwall(80);
    expect(screen.getByTestId("time-left")).toHaveTextContent("4:54");
    expect(screen.getByText("70 BPM")).toBeOnTheScreen();
  });

  it("starts the backing track at its speed when the one-bar count-in is over, from its start", async () => {
    await startWonderwall(80);
    await advance(1);
    expect(engine.backingTracks).toHaveLength(1);
    const [backingTrack] = engine.backingTracks;
    expect(backingTrack).toMatchObject({ asset: wonderwallBackingTrack, speed: 0.8, from: 0, isStopped: false });
    // The count-in starts 0.1 s in and takes 4 beats at 69.6 BPM: 3.448 s.
    expect(backingTrack!.at).toBeCloseTo(3.548, 3);
  });

  it("follows the song: bar 20 is A7sus4, then Em7, the strip from it", async () => {
    await startWonderwall(80);
    // Bar 20 starts 2.759 + 19 × 2.7586 = 55.17 s into the song: 68.97 s of the run at 80 %, after the count-in.
    await advance(73);
    expect(screen.getByText("Bar 20 / 82")).toBeOnTheScreen();
    expect(screen.getByTestId("current-chord")).toHaveTextContent("A7sus4");
    expect(screen.getByTestId("next-chord")).toHaveTextContent("Em7");
    const strip = screen.getByTestId("bar-strip");
    expect(strip).toHaveTextContent("A7sus4Em7GDsus4A7sus4Em7GDsus4");
    expect(within(strip).getAllByText(/./)).toHaveLength(8);
    expect(screen.getByTestId("strip-bar-0")).toHaveStyle({ backgroundColor: colors.accent });
    expect(screen.getByTestId("strip-bar-1")).toHaveStyle({ backgroundColor: colors.raised });
  });

  it("clicks on the backing track's beats at 100 %: beat 1 of the song's first bar one bar after the backing track starts", async () => {
    await startWonderwall(100, true);
    await advance(8);
    const at = engine.backingTracks[0]!.at;
    const clicks = engine.heardClicks();
    expect(clicks[4]!.time - at).toBeCloseTo(0, 3);
    expect(clicks[8]!.time - at).toBeCloseTo(2.759, 2);
    expect(clicks[8]!.isAccent).toBe(true);
    expect(clicks[9]!.time - at).toBeCloseTo(2.759 + 60 / 87, 2);
  });

  it("clicks on the backing track's beats at 50 %, where each second of the song takes two", async () => {
    await startWonderwall(50, true);
    await advance(14);
    const at = engine.backingTracks[0]!.at;
    expect(engine.backingTracks[0]!.speed).toBe(0.5);
    const clicks = engine.heardClicks();
    expect(clicks[4]!.time - at).toBeCloseTo(0, 3);
    expect(clicks[8]!.time - at).toBeCloseTo(5.518, 2);
    expect(clicks[9]!.time - at).toBeCloseTo(5.518 + 120 / 87, 2);
  });

  it("stops the backing track and the click together on pause, and goes on after a count-in from the bar it was in", async () => {
    await startWonderwall(80, true);
    await advance(73);
    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    expect(engine.backingTracks[0]!.isStopped).toBe(true);
    const heard = engine.heardClicks().length;
    await advance(10);
    expect(engine.heardClicks()).toHaveLength(heard);
    expect(engine.backingTracks).toHaveLength(1);

    await fireEvent.press(screen.getAllByRole("button", { name: "Resume" })[0]!);
    await advance(1);
    expect(engine.backingTracks).toHaveLength(2);
    // Beat 1 of bar 20, 55.17 s into the song, after the new count-in: resumed 83 s in, + 0.1 s + 3.448 s.
    expect(engine.backingTracks[1]!.from).toBeCloseTo(55.172, 2);
    expect(engine.backingTracks[1]!.speed).toBe(0.8);
    expect(engine.backingTracks[1]!.at).toBeCloseTo(86.548, 2);
    expect(screen.getByText("Bar 20 / 82")).toBeOnTheScreen();
    expect(screen.getByTestId("time-left")).toHaveTextContent("3:46");
  });

  it("starts the song over on restart", async () => {
    await startWonderwall(80);
    await advance(73);
    await fireEvent.press(screen.getByRole("button", { name: "Restart" }));
    expect(engine.backingTracks[0]!.isStopped).toBe(true);
    await advance(1);
    expect(engine.backingTracks[1]).toMatchObject({ from: 0, isStopped: false });
    expect(screen.getByText("Bar 1 / 82")).toBeOnTheScreen();
    expect(screen.getByTestId("time-left")).toHaveTextContent("4:54");
  });

  it("saves done with the speed when the song ends, and shows the summary", async () => {
    await startWonderwall(80);
    await advance(3.548 + 293.8);
    expect(backend.history).toEqual([]);
    await advance(0.4);
    expect(backend.requests.filter((request) => request.path === "/history")).toEqual([
      { method: "POST", path: "/history", body: { exerciseId: wonderwall.id, programName: null, status: "finished", result: "done" } },
    ]);
    expect(backend.history[0]).toMatchObject({ result: "done", speedPercent: 80, bpm: 70 });
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-row-1")).toHaveTextContent("01WonderwallDone");
    expect(engine.backingTracks.every((backingTrack) => backingTrack.isStopped)).toBe(true);
  });

  it("goes on with the click and the chords when the backing track cannot be played, and still saves done", async () => {
    engine.breakBackingTracks();
    await startWonderwall(80);
    await advance(73);
    expect(screen.getByText("Bar 20 / 82")).toBeOnTheScreen();
    await advance(3.548 + 293.8 + 0.4 - 73);
    expect(backend.history[0]).toMatchObject({ result: "done", speedPercent: 80 });
  });
});

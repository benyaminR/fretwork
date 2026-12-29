import type { HistoryEntry } from "@fretwork/shared";
import * as SecureStore from "expo-secure-store";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { fakeBackend } from "../../../fake-backend";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { ExerciseScreen } from "../exercises/exercise-screen";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { HistoryScreen } from "./history-screen";

const renderApp = (initialUrl: string) =>
  renderRouter({ _layout: SessionLayout, index: ExercisesScreen, history: HistoryScreen, "exercise/[id]": ExerciseScreen, "sign-in": SignInScreen }, { initialUrl });

// Times on the phone's own clock; the tests' clock stands at Tue 29 Dec 2026, 15:35.
const at = (month: number, day: number, hours: number, minutes: number) => new Date(2026, month - 1, day, hours, minutes).toISOString();

const entry = (values: Partial<HistoryEntry> & Pick<HistoryEntry, "id" | "playedAt">): HistoryEntry => ({
  exerciseId: 1,
  exerciseName: "G ↔ C",
  kind: "chordChanges",
  programName: null,
  status: "finished",
  result: 34,
  target: 30,
  unit: "changes",
  hit: true,
  bpm: 60,
  speedPercent: null,
  ...values,
});

const wonderwallStopped = entry({ id: 9, playedAt: at(12, 29, 8, 11), exerciseId: 4, exerciseName: "Wonderwall", kind: "playAlong", programName: "Morning warm-up", status: "stopped", result: null, target: null, unit: null, hit: null, bpm: 70, speedPercent: 80 });
const scaleDone = entry({ id: 8, playedAt: at(12, 29, 8, 8), exerciseId: 3, exerciseName: "A minor pentatonic", kind: "scale", programName: "Morning warm-up", result: "done", target: null, unit: null, hit: null });
const gcHit = entry({ id: 7, playedAt: at(12, 29, 8, 5), programName: "Morning warm-up" });
const chordMemoryMissed = entry({ id: 6, playedAt: at(12, 28, 19, 50), exerciseId: 5, exerciseName: "Chord memory", kind: "custom", result: 7, target: 10, unit: "chords", hit: false });
const gdSkipped = entry({ id: 5, playedAt: at(12, 28, 19, 43), exerciseId: 2, exerciseName: "G ↔ D", programName: "Chord drills", status: "skipped", result: null, hit: null });
const deletedAmC = entry({ id: 4, playedAt: at(12, 26, 8, 3), exerciseId: null, exerciseName: "Am ↔ C", programName: "Chord drills", result: 33 });
const entries = [deletedAmC, gdSkipped, chordMemoryMissed, gcHit, scaleDone, wonderwallStopped];

const rowOf = (entry: HistoryEntry) => screen.getByTestId(`history-row-${entry.id}`);

describe("HistoryScreen", () => {
  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 29, 15, 35) });
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
  });

  it("lists every entry newest first under day headings in the accent", async () => {
    const { requests } = fakeBackend(undefined, entries);
    await renderApp("/history");
    expect(await screen.findByText("08:11")).toBeOnTheScreen();
    expect(requests).toContainEqual({ method: "GET", path: "/history", body: undefined });
    const headings = screen.getAllByTestId("history-day").map((heading) => heading.props.children);
    expect(headings).toEqual(["Today", "Yesterday", "Sat 26 Dec"]);
    for (const heading of screen.getAllByTestId("history-day")) expect(heading).toHaveStyle({ color: colors.accent });
    const rows = screen.getAllByTestId(/^history-row-/).map((row) => row.props.testID);
    expect(rows).toEqual(["history-row-9", "history-row-8", "history-row-7", "history-row-6", "history-row-5", "history-row-4"]);
  });

  it("shows each row's time, name, program or On its own, tempo, speed for a play-along, and result", async () => {
    fakeBackend(undefined, entries);
    await renderApp("/history");
    await screen.findByText("08:11");
    expect(rowOf(wonderwallStopped)).toHaveTextContent("08:11WonderwallMorning warm-up70 BPM · 80%Stopped");
    expect(rowOf(scaleDone)).toHaveTextContent("08:08A minor pentatonicMorning warm-up60 BPMDone");
    expect(rowOf(gcHit)).toHaveTextContent("08:05G ↔ CMorning warm-up60 BPM34 / 30 changes");
    expect(rowOf(chordMemoryMissed)).toHaveTextContent("19:50Chord memoryOn its own60 BPM7 / 10 chords");
    expect(rowOf(gdSkipped)).toHaveTextContent("19:43G ↔ DChord drills60 BPMSkipped");
    expect(within(rowOf(wonderwallStopped)).getByText("08:11")).toHaveStyle({ fontFamily: "Menlo" });
  });

  it("marks each row hit, missed, done, skipped or stopped, and shows a miss in red", async () => {
    fakeBackend(undefined, entries);
    await renderApp("/history");
    await screen.findByText("08:11");
    expect(within(rowOf(wonderwallStopped)).getByRole("image", { name: "Stopped" })).toBeOnTheScreen();
    expect(within(rowOf(scaleDone)).getByRole("image", { name: "Done" })).toBeOnTheScreen();
    expect(within(rowOf(gcHit)).getByRole("image", { name: "Target hit" })).toBeOnTheScreen();
    expect(within(rowOf(chordMemoryMissed)).getByRole("image", { name: "Target missed" })).toBeOnTheScreen();
    expect(within(rowOf(gdSkipped)).getByRole("image", { name: "Skipped" })).toBeOnTheScreen();
    expect(within(rowOf(chordMemoryMissed)).getByText("7 / 10 chords")).toHaveStyle({ color: colors.bad });
    expect(within(rowOf(gcHit)).getByText("34 / 30 changes")).toHaveStyle({ color: colors.text });
    expect(within(rowOf(gdSkipped)).getByText("Skipped")).toHaveStyle({ color: colors.muted });
  });

  it("opens a row's exercise when it is tapped", async () => {
    fakeBackend(undefined, entries);
    await renderApp("/history");
    await fireEvent.press(await screen.findByRole("button", { name: /Chord memory/ }));
    expect(await screen.findByRole("header", { name: "Chord memory" })).toBeOnTheScreen();
    expect(screen.getByText("Custom")).toBeOnTheScreen();
  });

  it("shows a deleted exercise's row under its saved name, and does nothing when it is tapped", async () => {
    const { requests } = fakeBackend(undefined, entries);
    await renderApp("/history");
    await screen.findByText("08:11");
    expect(rowOf(deletedAmC)).toHaveTextContent("08:03Am ↔ CChord drills60 BPM33 / 30 changes");
    expect(screen.queryByRole("button", { name: /Am ↔ C/ })).toBeNull();
    const asked = requests.length;
    await fireEvent.press(within(rowOf(deletedAmC)).getByText("Am ↔ C"));
    await act(async () => {});
    expect(screen.getByRole("header", { name: "History" })).toBeOnTheScreen();
    expect(requests).toHaveLength(asked);
  });

  it("can't edit or delete an entry", async () => {
    fakeBackend(undefined, entries);
    await renderApp("/history");
    await screen.findByText("08:11");
    expect(screen.queryByRole("button", { name: /Edit|Delete/ })).toBeNull();
  });

  it("shows No practice yet without entries", async () => {
    fakeBackend(undefined, []);
    await renderApp("/history");
    expect(await screen.findByText("No practice yet")).toBeOnTheScreen();
    expect(screen.getByText("Play an exercise or a program. Every finished, skipped or stopped exercise is kept here.")).toBeOnTheScreen();
  });

  it("shows the message and Try again when the history can't load, and loads it again", async () => {
    const { fetch } = fakeBackend(undefined, entries);
    const answer = fetch.getMockImplementation()!;
    fetch.mockImplementationOnce(async (url: string, init?: RequestInit) => (url.endsWith("/history") ? Promise.reject(new TypeError("Network request failed")) : answer(url, init)));
    await renderApp("/history");
    expect(await screen.findByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("08:11")).toBeOnTheScreen();
  });

  it("opens from the Exercises screen's round History button", async () => {
    fakeBackend(undefined, entries);
    await renderApp("/");
    await fireEvent.press(await screen.findByRole("button", { name: "History" }));
    expect(await screen.findByRole("header", { name: "History" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
    expect(await screen.findByText("08:11")).toBeOnTheScreen();
  });
});

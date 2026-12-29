// Keeps a run going on the audio clock: schedules the metronome's clicks ahead, and tells the screen where the run is
// (count-in, beat, seconds left) whenever that changes. Pause freezes the timer and the clicks; resume and restart
// each start a new stretch with its own count-in.
import { useCallback, useEffect, useRef, useState } from "react";
import { audioEngine, type ScheduledSound } from "./audio-engine";
import { clicksBefore, lookaheadSeconds } from "./metronome";
import { positionAt, secondsLeft, type Stretch } from "./run-clock";

/** How often the clock looks at the time, in milliseconds: often enough to schedule well inside the lookahead. */
const tickMs = 25;

export interface RunShown {
  isCountIn: boolean;
  countIn: number;
  beat: number;
  secondsLeft: number;
}

interface Settings {
  bpm: number;
  durationSeconds: number;
  metronomeOn: boolean;
  /** Called once, when the timer reaches 0. */
  onTimeUp: () => void;
}

function shownAt(stretch: Stretch, { bpm, durationSeconds }: Pick<Settings, "bpm" | "durationSeconds">, now: number): RunShown {
  const position = positionAt(stretch, bpm, now);
  return { isCountIn: position.isCountIn, countIn: position.countIn, beat: position.beat, secondsLeft: secondsLeft(durationSeconds, position.elapsed) };
}

const isSame = (a: RunShown, b: RunShown) => a.isCountIn === b.isCountIn && a.countIn === b.countIn && a.beat === b.beat && a.secondsLeft === b.secondsLeft;

export function useRunClock({ bpm, durationSeconds, metronomeOn, onTimeUp }: Settings) {
  const engine = audioEngine();
  // A stretch starts one lookahead from now, so that its first click is scheduled in time.
  const newStretch = useCallback((playedBefore: number): Stretch => ({ startsAt: engine.now() + lookaheadSeconds, playedBefore }), [engine]);
  const [stretch, setStretch] = useState(() => newStretch(0));
  const [isPaused, setIsPaused] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const [isClickOn, setIsClickOn] = useState(metronomeOn);
  const [shown, setShown] = useState(() => shownAt(stretch, { bpm, durationSeconds }, engine.now()));
  const nextBeat = useRef(0);
  /** The clicks scheduled and not yet played, which pause, restart and stop take back. */
  const scheduled = useRef<{ time: number; sound: ScheduledSound }[]>([]);
  const isOver = useRef(false);
  const timeUp = useRef(onTimeUp);
  useEffect(() => {
    timeUp.current = onTimeUp;
  });

  const cancelClicks = useCallback(() => {
    const now = engine.now();
    scheduled.current.filter((click) => click.time > now).forEach((click) => click.sound.cancel());
    scheduled.current = [];
  }, [engine]);

  useEffect(() => {
    if (isPaused || isStopped) return;
    const tick = () => {
      if (isOver.current) return;
      const now = engine.now();
      const due = clicksBefore(stretch, { bpm, durationSeconds, isClickOn }, nextBeat.current, now + lookaheadSeconds);
      nextBeat.current = due.nextBeat;
      const stillToPlay = scheduled.current.filter((click) => click.time > now);
      scheduled.current = [...stillToPlay, ...due.clicks.map((click) => ({ time: click.time, sound: engine.scheduleClick(click.time, click.isAccent) }))];
      const next = shownAt(stretch, { bpm, durationSeconds }, now);
      setShown((last) => (isSame(last, next) ? last : next));
      if (!next.isCountIn && next.secondsLeft === 0) {
        isOver.current = true;
        clearInterval(timer);
        setIsStopped(true);
        timeUp.current();
      }
    };
    const timer = setInterval(tick, tickMs);
    tick();
    return () => clearInterval(timer);
  }, [engine, stretch, isPaused, isStopped, isClickOn, bpm, durationSeconds]);

  // Leaving the run silences what is still scheduled.
  useEffect(() => cancelClicks, [cancelClicks]);

  const startStretch = (playedBefore: number) => {
    cancelClicks();
    nextBeat.current = 0;
    const next = newStretch(playedBefore);
    setStretch(next);
    setShown(shownAt(next, { bpm, durationSeconds }, engine.now()));
    setIsPaused(false);
  };

  return {
    shown,
    isPaused,
    isClickOn,
    pause() {
      cancelClicks();
      setStretch((current) => ({ ...current, playedBefore: positionAt(current, bpm, engine.now()).elapsed }));
      setIsPaused(true);
    },
    resume: () => startStretch(stretch.playedBefore),
    restart: () => startStretch(0),
    toggleClick: () => setIsClickOn((isOn) => !isOn),
    /** Ends the run's clock for good: nothing more sounds. */
    stop() {
      cancelClicks();
      isOver.current = true;
      setIsStopped(true);
    },
  };
}

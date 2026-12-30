// Keeps a run going on the audio clock: schedules the metronome's clicks ahead, and tells the screen where the run is
// (count-in, beat, seconds left) whenever that changes. Pause freezes the timer and the clicks; resume and restart
// each start a new stretch with its own count-in. Held (while the mic's question is open), it waits, and starts with its
// count-in once it is let go. A play-along's backing track starts when each count-in is over, from where the run is in it, and
// stops with the clicks. Leaving the run (stop, the end step) silences it.
import { useEffect, useRef, useState } from "react";
import { audioEngine, type PlayingBackingTrack, type ScheduledSound } from "./audio-engine";
import { clicksBefore, lookaheadSeconds } from "./metronome";
import { countInBeats, positionAt, secondsLeft, type Stretch } from "./run-clock";

/** How often the clock looks at the time, in milliseconds: often enough to schedule well inside the lookahead. */
const tickMs = 25;

export interface RunShown {
  isCountIn: boolean;
  countIn: number;
  beat: number;
  secondsLeft: number;
  /** Seconds of the exercise played; the screen draws again for it only as often as `elapsedKey` changes. */
  elapsed: number;
}

/** A play-along's backing track: the bundled asset, and the speed it plays at (1 is the song's own tempo). */
export interface RunBackingTrack {
  asset: number;
  speed: number;
}

interface Settings {
  bpm: number;
  durationSeconds: number;
  metronomeOn: boolean;
  /** Called once, when the timer reaches 0. */
  onTimeUp: () => void;
  backingTrack?: RunBackingTrack;
  /** Where the run goes on from after a pause, on its clock; where it was paused when not given. */
  resumePoint?: (elapsed: number) => number;
  /** What of the time played the screen shows, in one text. */
  elapsedKey?: (elapsed: number) => string;
  /** Waits to start while true: no count-in, no clicks, the timer full. */
  isHeld?: boolean;
}

function shownAt(stretch: Stretch, bpm: number, durationSeconds: number, now: number): RunShown {
  const position = positionAt(stretch, bpm, now);
  return { isCountIn: position.isCountIn, countIn: position.countIn, beat: position.beat, secondsLeft: secondsLeft(durationSeconds, position.elapsed), elapsed: position.elapsed };
}

/** What the screen shows, in one text: the screen draws again only when it changes. */
const shownKey = ({ isCountIn, countIn, beat, secondsLeft, elapsed }: RunShown, elapsedKey: (elapsed: number) => string) =>
  `${isCountIn} ${countIn} ${beat} ${secondsLeft} ${elapsedKey(elapsed)}`;

const noElapsedKey = () => "";

export function useRunClock({ bpm, durationSeconds, metronomeOn, onTimeUp, backingTrack, resumePoint = (elapsed) => elapsed, elapsedKey = noElapsedKey, isHeld = false }: Settings) {
  const engine = audioEngine();
  // A stretch starts one lookahead from now, so that its first click is scheduled in time.
  const newStretch = (playedBefore: number): Stretch => ({ startsAt: engine.now() + lookaheadSeconds, playedBefore });
  const [stretch, setStretch] = useState(() => newStretch(0));
  const [isPaused, setIsPaused] = useState(false);
  const [isClickOn, setIsClickOn] = useState(metronomeOn);
  const [shown, setShown] = useState(() => shownAt(stretch, bpm, durationSeconds, engine.now()));
  const lastShownKey = useRef(shownKey(shown, elapsedKey));
  const nextBeat = useRef(0);
  /** The clicks scheduled and not yet played, which pause, restart, the click turned off and leaving take back. */
  const scheduled = useRef<{ time: number; sound: ScheduledSound }[]>([]);
  /** Whether the run was held: its stretch starts anew when it is let go. */
  const wasHeld = useRef(isHeld);
  const timeUp = useRef(onTimeUp);
  const keyOfElapsed = useRef(elapsedKey);
  useEffect(() => {
    timeUp.current = onTimeUp;
    keyOfElapsed.current = elapsedKey;
  });

  const cancelClicks = () => {
    scheduled.current.forEach((click) => click.sound.cancel());
    scheduled.current = [];
  };

  useEffect(() => {
    if (isPaused || isHeld) return;
    let current = stretch;
    const tick = () => {
      const now = engine.now();
      if (wasHeld.current) {
        // Let go: the run starts now, with its count-in.
        wasHeld.current = false;
        current = { startsAt: now + lookaheadSeconds, playedBefore: 0 };
        setStretch(current);
      }
      const due = clicksBefore(current, { bpm, durationSeconds, isClickOn }, nextBeat.current, now + lookaheadSeconds);
      nextBeat.current = due.nextBeat;
      const stillToPlay = scheduled.current.filter((click) => click.time > now);
      scheduled.current = [...stillToPlay, ...due.clicks.map((click) => ({ time: click.time, sound: engine.scheduleClick(click.time, click.isAccent) }))];
      const next = shownAt(current, bpm, durationSeconds, now);
      const nextKey = shownKey(next, keyOfElapsed.current);
      if (nextKey !== lastShownKey.current) {
        lastShownKey.current = nextKey;
        setShown(next);
      }
      if (!next.isCountIn && next.secondsLeft === 0) {
        clearInterval(timer);
        timeUp.current();
      }
    };
    const timer = setInterval(tick, tickMs);
    return () => clearInterval(timer);
  }, [engine, stretch, isPaused, isHeld, isClickOn, bpm, durationSeconds]);

  // The backing track starts when the stretch's count-in is over, from where the run is in it; pause, restart and leaving stop it.
  const asset = backingTrack?.asset;
  const speed = backingTrack?.speed ?? 1;
  useEffect(() => {
    if (asset === undefined || isPaused) return;
    let playing: PlayingBackingTrack | undefined;
    let isOver = false;
    // A backing track that cannot be played leaves the run going on with the click and the chords.
    engine.startBackingTrack(asset, { at: stretch.startsAt + (countInBeats * 60) / bpm, speed, from: stretch.playedBefore * speed }).then(
      (started) => {
        if (isOver) started.stop();
        else playing = started;
      },
      () => undefined,
    );
    return () => {
      isOver = true;
      playing?.stop();
    };
  }, [engine, asset, speed, stretch, isPaused, bpm]);

  // Leaving the run silences what is still scheduled.
  useEffect(() => {
    const clicks = scheduled;
    return () => clicks.current.forEach((click) => click.sound.cancel());
  }, []);

  const startStretch = (playedBefore: number) => {
    cancelClicks();
    nextBeat.current = 0;
    const next = newStretch(playedBefore);
    setStretch(next);
    setShown(shownAt(next, bpm, durationSeconds, engine.now()));
    setIsPaused(false);
  };

  return {
    shown,
    isPaused,
    isClickOn,
    pause() {
      cancelClicks();
      setStretch((current) => ({ ...current, playedBefore: resumePoint(positionAt(current, bpm, engine.now()).elapsed) }));
      setIsPaused(true);
    },
    resume: () => startStretch(stretch.playedBefore),
    restart: () => startStretch(0),
    toggleClick() {
      // Turning it off takes back the clicks already scheduled after the count-in, whose clicks always sound.
      if (isClickOn) {
        const countInEndsAt = stretch.startsAt + (countInBeats * 60) / bpm;
        scheduled.current.filter((click) => click.time >= countInEndsAt).forEach((click) => click.sound.cancel());
        scheduled.current = scheduled.current.filter((click) => click.time < countInEndsAt);
      }
      setIsClickOn(!isClickOn);
    },
  };
}

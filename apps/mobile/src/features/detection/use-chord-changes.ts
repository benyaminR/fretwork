// Chord-change detection during a run: asks for the mic when the run starts, then counts the changes between the
// exercise's two chords from the mic's buffers while `isListening`. Reset starts the count again from 0. `chords` is
// null when there is nothing to detect: another kind of exercise, or detection off.
import type { ChordName } from "@fretwork/shared";
import { useEffect, useState } from "react";
import { audioEngine } from "../run/audio-engine";
import { chordChangeCounter, type ChordHearing } from "./chord-change-counter";

/** Off when the exercise's detection is off; asking until the guitarist answers; on, or refused. */
export type MicState = "off" | "asking" | "on" | "refused";

const nothingHeard: ChordHearing = { heard: null, changes: 0 };

export function useChordChanges({ chords, isListening }: { chords: readonly [ChordName, ChordName] | null; isListening: boolean }) {
  const engine = audioEngine();
  const isDetectionOn = chords !== null;
  const newCounter = () => (chords === null ? null : chordChangeCounter(chords));
  const [mic, setMic] = useState<MicState>(isDetectionOn ? "asking" : "off");
  const [counter, setCounter] = useState(newCounter);
  const [hearing, setHearing] = useState(nothingHeard);

  useEffect(() => {
    if (!isDetectionOn) return;
    let isRunning = true;
    void engine.askMic().then((isAllowed) => isRunning && setMic(isAllowed ? "on" : "refused"));
    return () => {
      isRunning = false;
    };
  }, [engine, isDetectionOn]);

  const listens = mic === "on" && isListening;
  useEffect(() => {
    if (!listens || counter === null) return;
    return engine.listen((samples, sampleRate) => {
      const next = counter.hear(samples, sampleRate);
      setHearing((current) => (current.heard === next.heard && current.changes === next.changes ? current : next));
    });
  }, [engine, listens, counter]);

  return {
    mic,
    /** The chord heard now, only while it listens. */
    heard: listens ? hearing.heard : null,
    changes: hearing.changes,
    reset() {
      setCounter(newCounter);
      setHearing(nothingHeard);
    },
  };
}

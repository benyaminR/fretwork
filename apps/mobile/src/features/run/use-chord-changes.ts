// The changes a chord-change run with detection counts between the exercise's two chords from the mic's buffers, only
// while `isListening` (after the count-in, not paused), and the chord it hears. `reset` starts the count again from 0,
// as a restart does.
import type { ChordName } from "@fretwork/shared";
import { useEffect, useState } from "react";
import { chordChangeCounter, type ChordHearing } from "../detection/chord-change-counter";
import { audioEngine } from "./audio-engine";
import type { Mic } from "./use-notes-heard";

const nothingHeard: ChordHearing = { heard: null, changes: 0 };

/** `chords` is null when the run doesn't count changes: then it never listens. */
export function useChordChanges(chords: readonly [ChordName, ChordName] | null, mic: Mic, isListening: boolean) {
  const newCounter = () => (chords === null ? null : chordChangeCounter(chords));
  const [counter, setCounter] = useState(newCounter);
  const [hearing, setHearing] = useState(nothingHeard);

  const isHearing = mic === "allowed" && isListening;
  useEffect(() => {
    if (!isHearing || counter === null) return;
    return audioEngine().listen((samples, sampleRate) => {
      const next = counter.hear(samples, sampleRate);
      setHearing((current) => (current.heard === next.heard && current.changes === next.changes ? current : next));
    });
  }, [isHearing, counter]);

  return {
    /** The chord heard now, only while it listens. */
    heard: isHearing ? hearing.heard : null,
    /** The changes heard so far; null when the mic doesn't count them. */
    heardChanges: mic === "allowed" && counter !== null ? hearing.changes : null,
    reset() {
      setCounter(newCounter);
      setHearing(nothingHeard);
    },
  };
}

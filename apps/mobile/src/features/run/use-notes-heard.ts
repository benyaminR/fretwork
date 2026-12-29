// The notes a scale run with detection hears, newest first: it asks for the mic when the run starts, and listens only
// while `isListening` (after the count-in, not paused). `forget` empties the list, as a restart does.
import type { NoteName, ScaleType } from "@fretwork/shared";
import { useEffect, useRef, useState } from "react";
import { isInScale, listenForNotes } from "../detection/notes-heard";
import { audioEngine } from "./audio-engine";

export interface NoteHeard {
  /** Tells the notes apart, the same note heard twice too. */
  key: number;
  note: NoteName;
  isInScale: boolean;
}

/** How many notes heard the run keeps. */
const keptNotes = 8;

/** The mic: not yet asked (or detection is off), allowed or refused. */
type Mic = "unknown" | "allowed" | "refused";

/** `scale` is null when the run doesn't check notes: then it never asks for the mic. */
export function useNotesHeard(scale: { root: NoteName; scaleType: ScaleType } | null, isListening: boolean) {
  const isOn = scale !== null;
  const root = scale?.root;
  const scaleType = scale?.scaleType;
  const [mic, setMic] = useState<Mic>("unknown");
  const [notes, setNotes] = useState<NoteHeard[]>([]);
  const nextKey = useRef(0);

  useEffect(() => {
    if (!isOn) return;
    let isLeft = false;
    void audioEngine()
      .askMic()
      .then((isAllowed) => !isLeft && setMic(isAllowed ? "allowed" : "refused"));
    return () => void (isLeft = true);
  }, [isOn]);

  useEffect(() => {
    if (mic !== "allowed" || !isListening || !root || !scaleType) return;
    const keys = nextKey;
    return audioEngine().listen(
      listenForNotes((note) => setNotes((heard) => [{ key: keys.current++, note, isInScale: isInScale(note, root, scaleType) }, ...heard].slice(0, keptNotes))),
    );
  }, [mic, isListening, root, scaleType]);

  return { notes, isMicRefused: mic === "refused", forget: () => setNotes([]) };
}

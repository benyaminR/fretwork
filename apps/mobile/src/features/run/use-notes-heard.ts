// The mic of a scale run with detection, asked for when the run starts; and the notes it hears, newest first, only
// while `isListening` (after the count-in, not paused). `forget` empties the list, as a restart does.
import type { NoteName, ScaleType } from "@fretwork/shared";
import { useEffect, useRef, useState } from "react";
import type { LitNote } from "../../components/fretboard";
import { isInScale, listenForNotes } from "../detection/notes-heard";
import { audioEngine } from "./audio-engine";

export interface NoteHeard extends LitNote {
  /** Tells the notes apart, the same note heard twice too. */
  key: number;
}

/** How many notes heard the run keeps. */
const keptNotes = 8;

/** The mic: not needed (detection is off), not yet answered, allowed or refused. */
export type Mic = "off" | "unknown" | "allowed" | "refused";

/** Asks for the mic once when `isOn` (the run checks notes), and tells its answer. */
export function useMic(isOn: boolean) {
  const [mic, setMic] = useState<Mic>("unknown");
  useEffect(() => {
    if (!isOn) return;
    let isLeft = false;
    void audioEngine()
      .askMic()
      .then((isAllowed) => !isLeft && setMic(isAllowed ? "allowed" : "refused"));
    return () => void (isLeft = true);
  }, [isOn]);
  return isOn ? mic : "off";
}

/** `scale` is null when the run doesn't check notes: then it never listens. */
export function useNotesHeard(scale: { root: NoteName; scaleType: ScaleType } | null, mic: Mic, isListening: boolean) {
  const root = scale?.root;
  const scaleType = scale?.scaleType;
  const [notes, setNotes] = useState<NoteHeard[]>([]);
  const nextKey = useRef(0);

  useEffect(() => {
    if (mic !== "allowed" || !isListening || !root || !scaleType) return;
    return audioEngine().listen(
      listenForNotes((note) => setNotes((heard) => [{ key: nextKey.current++, note, isInScale: isInScale(note, root, scaleType) }, ...heard].slice(0, keptNotes))),
    );
  }, [mic, isListening, root, scaleType]);

  return { notes, isMicRefused: mic === "refused", forget: () => setNotes([]) };
}

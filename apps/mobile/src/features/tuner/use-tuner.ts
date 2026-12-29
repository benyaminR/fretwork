// The tuner's mic: asked for when the tuner opens, listened to while it is open, and stopped when it is left. It saves
// nothing.
import { useEffect, useState } from "react";
import { audioEngine } from "../run/audio-engine";
import { useMic } from "../run/use-notes-heard";
import { listenForReadings, type TunerReading } from "./tuning";

export function useTuner() {
  const mic = useMic(true);
  const [reading, setReading] = useState<TunerReading | null>(null);
  useEffect(() => {
    if (mic !== "allowed") return;
    return audioEngine().listen(listenForReadings(setReading));
  }, [mic]);
  return { isMicRefused: mic === "refused", reading };
}

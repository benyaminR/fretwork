// Loads what a screen shows each time the screen comes into view, so that it shows what was saved meanwhile.
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

export type Loaded<T> = { status: "loading" } | { status: "failed"; message: string } | { status: "loaded"; data: T };

/** `load` must keep its identity between renders (useCallback): a new one loads again. */
export function useLoaded<T>(load: () => Promise<T>): { loaded: Loaded<T>; retry: () => void } {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: "loading" });
  const loadNow = useCallback(() => {
    let isLive = true;
    load().then(
      (data) => isLive && setLoaded({ status: "loaded", data }),
      (error: Error) => isLive && setLoaded({ status: "failed", message: error.message }),
    );
    return () => {
      isLive = false;
    };
  }, [load]);
  useFocusEffect(loadNow);
  const retry = () => {
    setLoaded({ status: "loading" });
    loadNow();
  };
  return { loaded, retry };
}

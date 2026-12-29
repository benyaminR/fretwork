// Loads what a screen shows each time the screen comes into view, so that it shows what was saved meanwhile. A 404
// answer counts as missing, which a screen may tell apart from a failure to load.
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ApiError } from "../../api/client";

export type Loaded<T> = { status: "loading" } | { status: "failed"; message: string; isMissing: boolean } | { status: "loaded"; data: T };

/** `load` must keep its identity between renders (useCallback): a new one loads again. */
export function useLoaded<T>(load: () => Promise<T>): { loaded: Loaded<T>; retry: () => void } {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: "loading" });
  const loadNow = useCallback(() => {
    let isLive = true;
    load().then(
      (data) => isLive && setLoaded({ status: "loaded", data }),
      (error: Error) => isLive && setLoaded({ status: "failed", message: error.message, isMissing: error instanceof ApiError && error.status === 404 }),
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

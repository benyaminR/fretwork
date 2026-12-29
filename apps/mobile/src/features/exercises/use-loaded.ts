// Loads what a screen shows when it opens and each time it comes back into view (and, if asked, after each change to
// an exercise), so that it shows what was saved meanwhile. A 404 answer counts as missing, which a screen may tell
// apart from a failure to load.
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../api/client";
import { onExerciseChanged } from "./exercise-changes";

export type Loaded<T> = { status: "loading" } | { status: "failed"; message: string; isMissing: boolean } | { status: "loaded"; data: T };

/**
 * `load` must keep its identity between renders (useCallback): a new one loads again. A screen that stays under the
 * editor while it closes two screens at once (Exercises) sets `isReloadedOnExerciseChanged`, as it isn't always told it's back
 * in view; the screens that close don't, so that they don't show a deleted exercise as missing while they close.
 */
export function useLoaded<T>(load: () => Promise<T>, { isReloadedOnExerciseChanged = false } = {}): { loaded: Loaded<T>; retry: () => void } {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: "loading" });
  // Only the newest load's answer is shown. A blur doesn't cancel it: a screen that opens during a navigation (such
  // as Exercises right after signing in) may never be told it's in view.
  const newestLoad = useRef(0);
  const isMounted = useRef(true);
  const loadNow = useCallback(() => {
    const thisLoad = ++newestLoad.current;
    const isNewest = () => isMounted.current && thisLoad === newestLoad.current;
    load().then(
      (data) => isNewest() && setLoaded({ status: "loaded", data }),
      (error: Error) => isNewest() && setLoaded({ status: "failed", message: error.message, isMissing: error instanceof ApiError && error.status === 404 }),
    );
  }, [load]);
  useEffect(() => {
    isMounted.current = true;
    loadNow();
    const stopListening = isReloadedOnExerciseChanged ? onExerciseChanged(loadNow) : undefined;
    return () => {
      isMounted.current = false;
      stopListening?.();
    };
  }, [loadNow, isReloadedOnExerciseChanged]);
  const hasOpened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (hasOpened.current) loadNow();
      hasOpened.current = true;
    }, [loadNow]),
  );
  const retry = () => {
    setLoaded({ status: "loading" });
    loadNow();
  };
  return { loaded, retry };
}

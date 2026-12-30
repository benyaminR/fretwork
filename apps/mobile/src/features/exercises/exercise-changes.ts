// Tells every screen that shows exercises that one was created, saved or deleted, so that it loads again: on the
// phone a screen under the editor isn't always told when it's back in view.
type Listener = () => void;

const listeners = new Set<Listener>();

export function announceExerciseChanged() {
  for (const listener of listeners) listener();
}

/** Calls `listener` after each change until the returned function is called. */
export function onExerciseChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

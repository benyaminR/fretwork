// Where a dragged row lands: the nearest row to where it was let go, never past the first or the last.

/** `movedBy` is how far the row was dragged (down is positive), `step` a row's height and the gap under it. */
export const dropIndex = ({ from, count, movedBy, step }: { from: number; count: number; movedBy: number; step: number }) =>
  Math.max(0, Math.min(count - 1, from + Math.round(movedBy / step)));

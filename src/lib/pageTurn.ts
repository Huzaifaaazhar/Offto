/**
 * The page turn. A pushed screen is a leaf hinged on its left edge: it starts standing almost edge-on, its free edge raised
 * toward you, and lays down flat onto the page beneath. `p` runs 0 (standing) to 1 (flat). Going back is the same leaf
 * lifting again, and dragging it with a finger sets `p` directly, so the page is always where your hand has put it.
 * These are worklets so the animation runs on the UI thread without a bridge hop per frame.
 */
export const TURN_MS = 380;
export const CLOSE_MS = 300;
/** How far the free edge is raised when the leaf starts and ends its turn. Not 90, so it is never fully edge-on and invisible. */
export const MAX_ANGLE = 84;

/** The hinge angle in degrees, negative so the free edge comes toward the reader. */
export function turnAngle(p: number) {
  'worklet';
  const q = p < 0 ? 0 : p > 1 ? 1 : p;
  return -(1 - q) * MAX_ANGLE;
}

/** A leaf standing up catches less light, so it is darker the more it is raised, and gone once it lies flat. */
export function turnShade(p: number) {
  'worklet';
  const q = p < 0 ? 0 : p > 1 ? 1 : p;
  return (1 - q) * 0.42;
}

/** The thickness of the paper shows along the raised edge and thins to nothing as the leaf lies down. */
export function turnEdge(p: number) {
  'worklet';
  const q = p < 0 ? 0 : p > 1 ? 1 : p;
  return q > 0.96 ? 0 : 1 - q;
}

/** A finger drag across the screen sets the leaf's progress: dragging the whole width lifts it all the way. */
export function dragToProgress(dx: number, width: number) {
  'worklet';
  const r = dx / Math.max(1, width);
  return 1 - (r < 0 ? 0 : r > 1 ? 1 : r);
}

/** Past a third of the width, or a quick flick, the leaf keeps going. */
export function shouldCommit(dx: number, vx: number, width: number) {
  'worklet';
  return dx > width * 0.33 || vx > 700;
}

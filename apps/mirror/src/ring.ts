// The frame history is a ring of layers in one 2D texture array. Each new camera frame
// goes into the layer after the newest, and effects ask for "the frame n frames ago".
// The shader preamble does the same arithmetic as ringLayer (see PRELUDE in shaders.ts).

export interface Ring {
  /** layers in the texture array */
  depth: number;
  /** layer holding the newest frame */
  head: number;
  /** layers that hold a frame so far (0 to depth) */
  filled: number;
}

export function newRing(depth: number): Ring {
  return { depth, head: depth - 1, filled: 0 };
}

/** Where the next frame is written; returns the ring after the write. */
export function ringPush(r: Ring): Ring {
  return { depth: r.depth, head: (r.head + 1) % r.depth, filled: Math.min(r.filled + 1, r.depth) };
}

/** Layer of the frame `ago` frames before the newest. Asking further back than the ring
 *  holds gives the oldest frame there is. */
export function ringLayer(r: Ring, ago: number): number {
  const a = Math.max(0, Math.min(Math.floor(ago), Math.max(r.filled - 1, 0)));
  return (r.head - a + r.depth) % r.depth;
}

/** Size for the history layers: the render size scaled so the long side fits `maxSide`. */
export function historySize(w: number, h: number, maxSide: number): [number, number] {
  const k = Math.min(1, maxSide / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

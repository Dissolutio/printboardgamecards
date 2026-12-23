// Decides when a framing gesture on the picture ends and whether to save it.
// A gesture is one drag, pinch, slider move, key press, or step button tap.
export type GestureSource = 'picture' | 'slider' | 'keys' | 'tap'

export type Framing = { x: number; y: number; zoom: number }

export type Gesture = { sources: GestureSource[]; start: Framing }

export function startGesture(
  gesture: Gesture | undefined,
  source: GestureSource,
  framing: Framing,
): Gesture {
  // A new touch on the picture or a button tap proves that no earlier control
  // is still held. This clears a source that never reported its end.
  const replaces = source === 'picture' || source === 'tap'
  const held = replaces
    ? []
    : (gesture?.sources ?? []).filter((item) => item !== source)
  // An unsaved earlier gesture keeps its start, so its change is not lost.
  return { sources: [...held, source], start: gesture?.start ?? framing }
}

export function endGesture(
  gesture: Gesture | undefined,
  source: GestureSource,
): { gesture: Gesture | undefined; finished: boolean } {
  if (!gesture?.sources.includes(source)) return { gesture, finished: false }
  const sources = gesture.sources.filter((item) => item !== source)
  return { gesture: { ...gesture, sources }, finished: sources.length === 0 }
}

export function framingChanged(before: Framing, after: Framing): boolean {
  return (
    Math.abs(before.x - after.x) > 0.01 ||
    Math.abs(before.y - after.y) > 0.01 ||
    Math.abs(before.zoom - after.zoom) > 0.0001
  )
}

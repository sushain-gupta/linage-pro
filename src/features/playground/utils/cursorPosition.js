// Module-level store for the last known mouse position on the canvas (in flow coordinates).
// PlaygroundCanvas writes to this on mouse move; Toolbar reads from it when placing nodes.
// Using a plain object avoids re-renders on every mouse move.

let _position = null

export function setCursorPosition(pos) {
  _position = pos
}

export function getCursorPosition() {
  return _position
}

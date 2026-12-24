/** Which sides of a box hide more: what the attribute `data-more` says while the box scrolls. `start` is the left side, and the right side in a box that reads from right to left. */
export function moreOf(box: HTMLElement): '' | 'start' | 'end' | 'both' {
  // From right to left, a browser counts down from 0. So the distance from the start has no sign.
  const before = Math.abs(box.scrollLeft)
  const after = box.scrollWidth - box.clientWidth - before
  return before > 1 ? (after > 1 ? 'both' : 'start') : after > 1 ? 'end' : ''
}

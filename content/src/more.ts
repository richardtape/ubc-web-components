/** Which sides of a box hide more: what the attribute `data-more` says while the box scrolls. `start` is the left side, and the right side in a box that reads from right to left. */
export function moreOf(box: HTMLElement): '' | 'start' | 'end' | 'both' {
  // From right to left, a browser counts down from 0. So the distance from the start has no sign.
  const before = Math.abs(box.scrollLeft)
  const after = box.scrollWidth - box.clientWidth - before
  return before > 1 ? (after > 1 ? 'both' : 'start') : after > 1 ? 'end' : ''
}

/** Writes it on the box, for the fade. The same value again changes nothing. */
export function setMore(box: HTMLElement, more: string): void {
  if (!more) delete box.dataset.more
  else if (box.dataset.more !== more) box.dataset.more = more
}

/** The size in px of maths that is too wide for a projector, for the styles. fit.ts finds it. */
export const fitName = '--_formula-fit'

/** On an ordinary page wide maths scrolls. So an equation that left a stage has its own size again. */
export function unfit(box: HTMLElement): void {
  if (box.style.getPropertyValue(fitName)) box.style.removeProperty(fitName)
}

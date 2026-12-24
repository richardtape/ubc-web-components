/** Which sides of a box hide more: what the attribute `data-more` says while the box scrolls. `start` is the left side, and the right side in a box that reads from right to left. */
export function moreOf(box: HTMLElement): '' | 'start' | 'end' | 'both' {
  // From right to left, a browser counts down from 0. So the distance from the start has no sign.
  const before = Math.abs(box.scrollLeft)
  const after = box.scrollWidth - box.clientWidth - before
  return before > 1 ? (after > 1 ? 'both' : 'start') : after > 1 ? 'end' : ''
}

/** Writes it on the box, for the fade, and returns it. */
export function markMore(box: HTMLElement): string {
  const more = moreOf(box)
  if (!more) delete box.dataset.more
  else if (box.dataset.more !== more) box.dataset.more = more
  return more
}

/** Only ubc-stage sets this value, in content.css. */
export const isOnStage = (box: Element): boolean => !!getComputedStyle(box).getPropertyValue('--_formula-scale')
/** All sizes that change when a fit is old. A new look can change only the height, and a wider window only itself: maths that we made smaller keeps its size. */
export function sizesOf(box: Element): string {
  const { defaultView: view } = box.ownerDocument
  const parts = [box, box.firstElementChild, box.closest('.ubc-equation')].map((each) => each?.getBoundingClientRect())
  return [view?.innerWidth, view?.innerHeight, getComputedStyle(box).fontSize, ...parts.flatMap((part) => [part?.width, part?.height])].join()
}

/** The size of the maths on a projector, for the styles. With none, it is as large as its look makes it. */
const name = '--_formula-fit'
/** The words of a projector are never smaller, and maths does not have to be either. */
const least = 24

/**
 * The size in px at which the maths fits its box on a projector, or 0 when there is nothing to change: it fits, or it is on an ordinary
 * page, where wide maths scrolls. It is not under 24 px, or under the size of the words when they are smaller. `share` is the part of the box to use.
 */
export function fitOf(box: HTMLElement, share = 0.995): number {
  const line = box.firstElementChild
  const look = getComputedStyle(box)
  if (!line || !isOnStage(box)) return 0
  const [room, width] = [box.getBoundingClientRect().width, line.getBoundingClientRect().width]
  if (width <= room + 0.5) return 0
  const size = parseFloat(getComputedStyle(line).fontSize)
  return Math.max(Math.min(size, parseFloat(look.fontSize), least), Math.floor((size * room * share * 10) / width) / 10)
}

/**
 * Makes the maths fit on a projector. `refit` tells the stage, which looks for the size of its words at once. It always starts from the full
 * size, so it ends at one size, whatever was there before. Smaller maths can make room for larger words, and so for a wider column of the number.
 * That is little, so the second step leaves room for it, and there is no third.
 */
export function fit(box: HTMLElement, refit: () => void): void {
  box.style.removeProperty(name)
  if (!isOnStage(box)) return
  refit()
  for (const share of [0.995, 0.94]) {
    const size = fitOf(box, share)
    if (!size || box.style.getPropertyValue(name) === `${size}px`) return
    box.style.setProperty(name, `${size}px`)
    refit()
  }
}

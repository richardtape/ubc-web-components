// Maths on a projector. Nobody scrolls there, so wide maths becomes smaller until it fits. It comes in the file of draw.ts, so that
// content.js stays small, and a page with no projector does not need it.
import { fitName, unfit } from './more.ts'

/** The words of a projector are never smaller, and maths does not have to be either. */
const least = 24

/**
 * The size at which the maths fits its box, or 0 when there is nothing to change: it fits, or it is not on a stage. It is not under 24 px,
 * or under the size of the words when they are smaller. `share` is the part of the box to use.
 */
export function fitOf(box: HTMLElement, share = 0.995): number {
  const line = box.firstElementChild
  const look = getComputedStyle(box)
  if (!line || !look.getPropertyValue('--_formula-scale')) return 0 // only ubc-stage sets it, in content.css
  const [room, width] = [box.getBoundingClientRect().width, line.getBoundingClientRect().width]
  if (width <= room + 0.5) return 0
  const size = parseFloat(getComputedStyle(line).fontSize)
  return Math.max(Math.min(size, parseFloat(look.fontSize), least), Math.floor((size * room * share * 10) / width) / 10)
}

/** What a fit depends on, and what it changes. A new look can change only the height, and a wider window can change only itself. */
function sizesOf(boxes: HTMLElement[]): string {
  const view = boxes[0]?.ownerDocument.defaultView
  return [
    view?.innerWidth,
    view?.innerHeight,
    ...boxes.flatMap((box) => {
      const parts = [box, box.firstElementChild, box.closest('.ubc-equation')].map((each) =>
        each?.getBoundingClientRect(),
      )
      return [getComputedStyle(box).fontSize, ...parts.flatMap((part) => [part?.width, part?.height])]
    }),
  ].join()
}

/** The size that each box has from us. An equation that is drawn again has a new box, and so none. */
const fitsOf = (boxes: HTMLElement[]) => boxes.map((box) => box.style.getPropertyValue(fitName)).join()

/** For each stage, how its last fit ended, and the sizes that need no other fit while the boxes still have that one. */
const known = new WeakMap<object, { fits: string; sizes: Set<string> }>()

/**
 * Makes the maths of a stage fit. `boxes` has all its equations, because each one changes the words, and so the room of the others.
 * `refit` tells the stage, which looks for the size of its words at once.
 *
 * It starts from the full size, and then a size only becomes smaller. So it always ends, and at one size, whatever was there before.
 * Smaller maths can make room for larger words, and so for a wider column of the number. The later steps leave room for that, and few
 * equations need them. If one does not fit after the last step, it scrolls with its fade.
 */
export function fitOnStage(stage: object, boxes: HTMLElement[], refit: () => void): void {
  const seen = known.get(stage)
  const before = sizesOf(boxes)
  const isOurs = seen?.fits === fitsOf(boxes)
  if (isOurs && seen.sizes.has(before)) return
  boxes.forEach(unfit)
  refit()
  for (const share of [0.995, 0.94, 0.88, 0.8]) {
    const sizes = boxes.map((box) => fitOf(box, share)) // it reads all, and then writes
    let isNew = false
    boxes.forEach((box, i) => {
      const size = sizes[i] ? `${sizes[i]}px` : ''
      if (!size || box.style.getPropertyValue(fitName) === size) return
      box.style.setProperty(fitName, size)
      isNew = true
    })
    if (!isNew) break
    refit()
  }
  const after = sizesOf(boxes)
  const fits = fitsOf(boxes)
  // The same end from other sizes, and nobody else changed our fit: the page went away from it by itself, and another fit would not help.
  known.set(stage, {
    fits,
    sizes: isOurs && fits === seen.fits && seen.sizes.has(after) ? seen.sizes.add(before) : new Set([after]),
  })
}

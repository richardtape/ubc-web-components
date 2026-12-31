// The tip of ubc-plot: the values that are nearest to a pointer, and the upright line at their place.
import { setWords } from '../language.ts'
import type { Desk, Tip } from './desk.ts'
import { setAll, type Picture, type Place } from './draw.ts'

type Needs = Pick<Desk, 'parts' | 'pictures'>
/** Where a pointer is in the window, in px. */
type Pointer = { clientX: number; clientY: number }

/** The place that is nearest to the pointer, of the ones that it can reach. `left` and `top` are where the picture is. */
function nearestOf(
  places: Place[],
  { clientX, clientY }: Pointer,
  { left, top }: Pick<DOMRect, 'left' | 'top'>,
): Place | undefined {
  let found: Place | undefined
  let nearest = Infinity
  places.forEach((place) => {
    const { x = clientX - left, y = clientY - top, reach } = place
    const far = Math.hypot(x - clientX + left, y - clientY + top)
    if (far <= reach && far < nearest) [found, nearest] = [place, far]
  })
  return found
}

class TipOfPlot implements Tip {
  #desk: Needs
  /** Where the pointer was when the tip came. */
  #pointer: Pointer = { clientX: 0, clientY: 0 }
  #found: Place | undefined

  constructor(desk: Needs) {
    this.#desk = desk
  }

  listen(): void {
    const { picture, tip } = this.#desk.parts
    for (const name of ['pointermove', 'pointerdown'] as const)
      picture.addEventListener(name, (event) => {
        if (!event.composedPath().includes(tip)) this.#point(event)
      })
    // A finger leaves at the end of each tap, and the tip stays.
    picture.addEventListener('pointerleave', ({ pointerType }) => {
      if (pointerType !== 'touch') this.hide()
    })
  }

  again(): void {
    this.#found = undefined
    if (!this.#desk.parts.tip.hidden) this.#point(this.#pointer)
  }

  /** Shows the values that are nearest to the pointer. */
  #point({ clientX, clientY }: Pointer): void {
    const { parts, pictures } = this.#desk
    const picture = parts.picture.getBoundingClientRect()
    const svg = pictures.svgs.find((each) => {
      const { left, right, top, bottom } = each.getBoundingClientRect()
      return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
    })
    if (!svg) return this.hide()
    const at = svg.getBoundingClientRect()
    const found = nearestOf(svg.places, { clientX, clientY }, at)
    if (!found) return this.hide()
    this.#pointer = { clientX, clientY }
    // At the same place the tip stays where it is, so the pointer can go to it.
    if (found === this.#found) return
    this.#found = found
    setWords(parts.tip, found.words())
    parts.tip.hidden = false
    this.#put(picture, at, found.x ?? 0)
    this.#hideRules()
    this.#showRule(svg, found)
    document.addEventListener('keydown', this.#leave)
    document.addEventListener('pointerdown', this.#leave)
  }

  /** Puts the tip near the pointer, and in the window. `x` is where the place is in the picture `at`. */
  #put(picture: DOMRect, at: DOMRect, x: number): void {
    const { tip } = this.#desk.parts
    const { clientX, clientY } = this.#pointer
    const isLine = this.#desk.pictures.view.options.kind === 'line'
    const { style } = tip
    const { clientWidth } = document.documentElement
    // The tip of a line stands beside it, on the side with more room, so the values there stay in sight.
    const line = at.left + x
    const room = Math.max(line, clientWidth - line) - 18
    const isBeside = isLine && room > parseFloat(getComputedStyle(tip).fontSize) * 9
    style.maxInlineSize = isBeside ? `min(17rem, ${room}px)` : ''
    const { offsetWidth, offsetHeight } = tip
    const middle = isBeside ? line + (offsetWidth / 2 + 12) * (line * 2 > clientWidth ? -1 : 1) : clientX
    const above = (isLine ? at.top + 6 : clientY) - offsetHeight - 12
    const aboveOrBelow = above < 6 ? clientY + 12 : above
    style.left = `${Math.max(6, Math.min(clientWidth - offsetWidth - 6, middle - offsetWidth / 2)) - picture.left}px`
    style.top = `${(isBeside ? Math.max(6, at.top) : aboveOrBelow) - picture.top}px`
  }

  #showRule(svg: Picture, { x }: Place): void {
    const { layout, options } = this.#desk.pictures.view
    const rule = options.kind === 'line' && layout !== 'reader' && svg.querySelector('.rule')
    if (rule) setAll(rule, { x1: x!, x2: x!, visibility: 'visible' })
  }

  /** Escape, or a press at another place. */
  #leave = (event: Event) => {
    if (
      event instanceof KeyboardEvent ? event.key === 'Escape' : !event.composedPath().includes(this.#desk.parts.picture)
    )
      this.hide()
  }

  /** The upright lines that follow the pointer. In the reader the line marks the place, and stays. */
  #hideRules(): void {
    if (this.#desk.pictures.view.layout !== 'reader')
      for (const svg of this.#desk.pictures.svgs) svg.querySelector('.rule')?.setAttribute('visibility', 'hidden')
  }

  hide(): void {
    this.#found = undefined
    this.#desk.parts.tip.hidden = true
    this.#hideRules()
    document.removeEventListener('keydown', this.#leave)
    document.removeEventListener('pointerdown', this.#leave)
  }
}

/** Makes the tip of one ubc-plot. */
export const makeTip = (desk: Needs): Tip => new TipOfPlot(desk)

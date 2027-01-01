// The layout `strip`: the cards are in a row that a person swipes. The list of the app is what scrolls, and the card in its
// middle is the one that shows. The cards beside it are out of reach, and a press on one brings it to the middle.
import type { CardInPage, Desk, LayoutPart, Side } from './desk.ts'

/** How long the row is still before it is at rest, in ms. For a browser that does not say it, such as Safari before 26.2, and for
 * one that says it before the row went to a card. */
const restAfter = 120
/** The same, for a browser that says it but missed it once, in ms. It is longer, because fingers can pause on a trackpad. */
const restAtLast = 600
/** How long a second click is a part of the first one, in ms. */
const doubleClick = 350

const strip = 'ubc-flashcards[data-ubc-layout="strip"]'

/**
 * The styles for the row. A card turns towards the person, so it needs room above and below it, or the row cuts it. The list
 * takes that room, and gives it back with a margin. The bar and the buttons are above it.
 */
export const stripStyles = `
  ${strip} { max-inline-size: none }
  @media not print {
    ${strip} > :is(ol, ul) {
      position: relative;
      display: flex;
      gap: 10px;
      margin-block: -3.25em;
      padding-block: 3.25em;
      padding-inline: max(28px, 50% - 16em);
      overflow: auto hidden;
      overscroll-behavior-x: contain;
      scroll-snap-type: x mandatory;
      scrollbar-width: none;
      cursor: pointer;
    }
    /* A browser finds the middle of a card by its corners, and they move in a turn. The row would shake with them. */
    ${strip} > :is(ol, ul)[data-ubc-turns] { scroll-snap-type: none }
    ${strip} > :is(ol, ul)::-webkit-scrollbar { display: none }
    ${strip} > :is(ol, ul) > li { flex: 0 0 100%; scroll-snap-align: center }
    ${strip} > :is(ol, ul) > li[data-ubc-now]:not(:has(> details)) { cursor: auto }
    ${strip} > :is(ol, ul) > li[data-ubc-side="back"] { transform-style: preserve-3d }
    /* A card beside the middle is paler, and a high one is cut. Its sides are, and not the card: see looks.ts. */
    ${strip} > :is(ol, ul) > li:not([data-ubc-now]) { grid-template-rows: minmax(0, 1fr); max-block-size: 34em }
    ${strip} > :is(ol, ul) > li:not([data-ubc-now]) > [data-ubc-face] { opacity: 0.65 }
  }
  @media screen and (prefers-reduced-motion: no-preference) {
    ${strip} > :is(ol, ul) > li:not([data-ubc-turning]) > [data-ubc-face]:not([inert]) { transition: opacity 200ms !important }
  }
`

class Strip implements LayoutPart {
  readonly keepsTurned = true
  #desk: Desk
  #calm = matchMedia('(prefers-reduced-motion: reduce)')
  /** The list and the card at the last look, and where the row must be for that card. */
  #list: HTMLElement | undefined
  #shown: string | undefined
  #place = 0
  /** The side of that card. */
  #side: Side | undefined
  /** Who moves the row now: we do, to bring a card, or the person does. */
  #mover: 'us' | 'person' | undefined
  #hasFinger = false
  #resting = 0
  #broughtAt = -Infinity
  #listeners = new AbortController()
  #sizes = new ResizeObserver(() => this.draw())

  constructor(desk: Desk) {
    this.#desk = desk
    const { element } = desk.host
    // On the element, because an app can write a new list, or move the deck to another place. A scroll does not bubble.
    const hear = (names: string[], act: (event: Event) => void) => {
      for (const name of names)
        element.addEventListener(name, act, { capture: true, passive: true, signal: this.#listeners.signal })
    }
    const pause = 'onscrollend' in element ? restAtLast : restAfter
    const restSoon = () => {
      clearTimeout(this.#resting)
      if (!this.#hasFinger) this.#resting = window.setTimeout(() => this.#rest(true), pause)
    }
    hear(['scroll'], ({ target }) => {
      if (target !== this.#list) return
      this.#mover ??= 'person'
      restSoon()
    })
    hear(['scrollend'], ({ target }) => {
      if (target === this.#list) this.#rest(false)
    })
    // A person who takes hold of the row wins from a card that is on its way. Chromium does not hear a finger before the row is
    // still, so the card is there at once.
    hear(['touchstart', 'wheel'], (event) => {
      if (!this.#list?.contains(event.target as Node)) return
      if (event.type === 'touchstart') this.#hasFinger = true
      const isUpOrDown = event instanceof WheelEvent && Math.abs(event.deltaX) < Math.abs(event.deltaY)
      if (this.#mover !== 'us' || isUpOrDown) return
      this.#mover = 'person'
      this.#list.scrollTo({ left: this.#place, behavior: 'instant' })
    })
    hear(['touchend', 'touchcancel'], (event) => {
      this.#hasFinger = (event as TouchEvent).touches.length > 0
      if (this.#mover) restSoon()
    })
    // The row looks still before the browser says so. Then a press or a key is for the card in the middle. This hears each of them
    // before the button, the choice or the card does.
    hear(['click', 'keydown'], (event) => {
      const isKey = event instanceof KeyboardEvent
      if (this.#mover === 'person' && (!isKey || [' ', 'ArrowLeft', 'ArrowRight'].includes(event.key))) this.#rest(true)
    })
    hear(['transitionend', 'transitioncancel'], ({ target }) => {
      // A turn that goes back from its middle ends one transition, and has another one.
      const isTurn = target instanceof Element && target.parentElement === this.#list && !target.getAnimations().length
      if (isTurn) this.#list?.removeAttribute('data-ubc-turns')
    })
    // The second click of a double click would mark a word in the card that came.
    const { signal } = this.#listeners
    element.addEventListener('mousedown', (event) => this.#isSecondClick(event) && event.preventDefault(), { signal })
  }

  /** Keeps the card that shows in the middle. Another card glides there. When the cards or the window changed, it jumps. */
  draw(): void {
    const { cards, moves } = this.#desk
    const now = cards.find(moves.current)
    const isSameList = this.#take(now?.item.parentElement ?? undefined)
    const list = this.#list
    if (!now || !list) return
    const isOther = now.id !== this.#shown
    this.#lookForTurn(now, isOther)
    const canGlide = isSameList && isOther && cards.find(this.#shown) !== undefined
    const place = this.#placeOf(now)
    const hasMoved = !isSameList || Math.abs(place - this.#place) > 1
    this.#shown = now.id
    this.#place = place
    // While the row moves, a drawing for another reason leaves it alone.
    if (this.#mover && !isOther && !hasMoved) return
    if (Math.abs(place - list.scrollLeft) <= 1) return
    const isGliding = canGlide && !this.#calm.matches
    this.#mover = isGliding ? 'us' : undefined
    // Not scrollIntoView, which moves the page too.
    list.scrollTo({ left: place, behavior: isGliding ? 'smooth' : 'instant' })
  }

  /** The browser puts the row back at its start, and no person did that. So nothing is heard until the next drawing. */
  pause(): void {
    this.#leave()
    this.#list = undefined
  }

  stop(): void {
    this.#listeners.abort()
    this.#leave()
  }

  takesPress(event: MouseEvent): boolean {
    // The card comes under the pointer, so the second click of a double click would turn it.
    if (this.#isSecondClick(event)) return true
    const { cards, moves } = this.#desk
    // The list hears a press on a card beside the middle, because that card is `inert`. But a card that just left was not yet.
    if (!this.#list || cards.find(moves.current)?.item.contains(event.target as Node)) return false
    const { left, top } = this.#list.getBoundingClientRect()
    const x = event.clientX - left + this.#list.scrollLeft
    const y = event.clientY - top
    // These sizes stay the same while a card turns, and its rectangle does not.
    const card = cards.all.find(({ item }) => {
      const [across, down] = [x - item.offsetLeft, y - item.offsetTop]
      return across >= 0 && across <= item.offsetWidth && down >= 0 && down <= item.offsetHeight
    })
    if (card && card.id === moves.current) return false
    if (card) {
      this.#broughtAt = event.timeStamp
      moves.go(card.id, true)
    }
    return true
  }

  #isSecondClick(event: MouseEvent): boolean {
    return event.detail > 0 && event.timeStamp - this.#broughtAt < doubleClick
  }

  /** Takes the list that the cards are in. It says if that is the one of before. */
  #take(list: HTMLElement | undefined): boolean {
    if (list === this.#list) return true
    this.#leave()
    this.#list = list
    if (!list) return false
    this.#sizes.observe(list)
    // Some browsers let Tab stop at a list that scrolls. It has no name, and the buttons do all that it does.
    list.tabIndex = -1
    return false
  }

  /** The card in the middle begins to turn, so the row must not follow its corners. */
  #lookForTurn({ id, item }: CardInPage, isOther: boolean): void {
    const side = this.#desk.cards.sideOf(id)
    if (!isOther && side !== this.#side && item.getAnimations().length) this.#list!.dataset.ubcTurns = ''
    this.#side = side
  }

  /** The list is not ours now. */
  #leave(): void {
    clearTimeout(this.#resting)
    this.#mover = undefined
    this.#hasFinger = false
    this.#sizes.disconnect()
    for (const name of ['tabindex', 'data-ubc-turns']) this.#list?.removeAttribute(name)
  }

  /** How far the row is scrolled when this card is in the middle. In a page from right to left it is below 0. */
  #placeOf({ item }: CardInPage): number {
    return item.offsetLeft + (item.offsetWidth - (this.#list?.clientWidth ?? 0)) / 2
  }

  /** The row is at rest. When a person moved it, the card in the middle is the one that shows. `hasWaited`: it was still for
   * some time, so it does not go to a card by itself. */
  #rest(hasWaited: boolean): void {
    clearTimeout(this.#resting)
    const list = this.#list
    if (!list?.clientWidth) return // it is out of the page, or hidden
    if (this.#mover !== 'person') {
      this.#mover = undefined
      return this.draw() // a card that did not come all the way
    }
    const far = (card: CardInPage) => Math.abs(this.#placeOf(card) - list.scrollLeft)
    const middle = this.#desk.cards.all.reduce((best, card) => (far(card) < far(best) ? card : best))
    if (far(middle) > 1 && !hasWaited) {
      this.#resting = window.setTimeout(() => this.#rest(true), restAfter)
      return
    }
    this.#mover = undefined
    if (middle.id === this.#shown) return this.draw()
    this.#desk.moves.arrive(middle.id)
    // From far below in a very high card, a person would see what is under the row.
    const { top, bottom } = list.getBoundingClientRect()
    if (top + bottom < 0) this.#desk.controls.bringIntoView()
  }
}

/** Makes the part of the layout `strip`. */
export const makeStrip = (desk: Desk): LayoutPart => new Strip(desk)

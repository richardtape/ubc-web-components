// The layout `piles`: each choice of the app is a pile that says its number, and a card goes to the pile that a person chose. When
// no card is left, the cards' place has a heading, and the buttons to go through some of the cards again.
import { arrange, childrenFor } from '../base.ts'
import { languageOf, setWords, type Theirs } from '../language.ts'
import type { CardInPage, Desk, LayoutPart, Side } from './desk.ts'

/** How long a card takes to its pile, in ms. */
const flightTime = 320
/** A pile gets no thicker after this many cards. */
const thickest = 6

/** A button of the app, with our number in it. */
type Pile = { button: HTMLButtonElement; value: string; cards: readonly CardInPage[] }

/** The words of the app on a button, without our number. */
const nameOf = (button: HTMLElement): string =>
  [...button.childNodes]
    .filter((node) => !(node instanceof HTMLElement && node.dataset.ubcCount !== undefined))
    .map((node) => node.textContent)
    .join('')
    .replace(/\s+/g, ' ')
    .trim()

/** Our number in a button: a digit, and "cards" after it. The spaces keep it apart from the words of the app, for a screen reader. */
function makeCount(): HTMLElement {
  const count = document.createElement('span')
  count.dataset.ubcCount = ''
  count.append(' ', document.createElement('b'), ' ', document.createElement('span'))
  return count
}

class PilesOfDeck implements LayoutPart {
  readonly keepsChoices = true
  #desk: Desk
  /** The cards on their way to a pile. */
  #flights = new Map<HTMLElement, { id: string; flight: Animation }>()
  #hasDrawn = false
  #heading = document.createElement('h2')
  #rounds = document.createElement('div')
  #all = document.createElement('button')
  #end = document.createElement('div')

  constructor(desk: Desk) {
    this.#desk = desk
    this.#heading.tabIndex = -1
    this.#all.type = 'button'
    this.#all.addEventListener('click', (event) =>
      this.#again(
        event,
        desk.cards.all.map(({ id }) => id),
      ),
    )
    this.#rounds.className = 'rounds'
    this.#rounds.append(this.#all)
    this.#end.className = 'done'
    this.#end.hidden = true
    this.#end.append(this.#heading, this.#rounds)
    desk.controls.place.append(this.#end)
  }

  draw(): void {
    const { cards, moves } = this.#desk
    const isEnd = moves.current === undefined && cards.all.length > 0
    // An app can use an <li> again for another card, or want this card back. Its answer must not fly on.
    for (const [item, { id }] of this.#flights)
      if (id === moves.current || cards.find(id)?.item !== item) this.#land(item)
    const piles = this.#piles()
    this.#lookForLost(piles)
    for (const pile of piles) this.#drawPile(pile)
    this.#drawStack()
    this.#drawEnd(isEnd ? piles.filter(({ cards: some }) => some.length > 0) : [])
    this.#end.hidden = !isEnd
    this.#hasDrawn = true
  }

  focusEnd(): void {
    this.#end.hidden = false // a part that is hidden takes no focus
    setWords(this.#heading, [this.#desk.host.word('sorted')])
    this.#heading.focus({ preventScroll: true })
  }

  leaves({ id, item, choice }: CardInPage, side: Side): void {
    // The app can change the layout to this one. Then the cards are in their piles already.
    if (!this.#hasDrawn || this.#flights.has(item) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const pile = this.#buttons().find(({ value }) => value === choice)
    if (!pile) return
    item.dataset.ubcFlying = side // first, because a stage gives it another size
    const [from, to] = [item.getBoundingClientRect(), pile.getBoundingClientRect()]
    const x = to.x + to.width / 2 - from.x - from.width / 2
    const y = to.y + to.height / 2 - from.y - from.height / 2
    const scale = Math.min(to.width / from.width, to.height / from.height) * 0.9
    const flight = item.animate(
      { transform: ['none', `translate(${x}px, ${y}px) scale(${scale})`], opacity: [1, 0.3] },
      { duration: flightTime, easing: 'cubic-bezier(0.4, 0, 0.7, 0.4)', fill: 'forwards' },
    )
    this.#flights.set(item, { id, flight })
    flight.addEventListener('finish', () => this.#land(item))
  }

  stop(): void {
    for (const item of this.#flights.keys()) this.#land(item)
    for (const button of this.#buttons()) {
      for (const name of ['aria-disabled', 'tabindex', 'data-ubc-pile']) button.removeAttribute(name)
      button.querySelector('[data-ubc-count]')?.remove()
    }
    this.#list?.removeAttribute('data-ubc-stack')
    this.#end.remove()
  }

  /** The flight is over: the card is out of sight, as each card that waits. */
  #land(item: HTMLElement): void {
    this.#flights.get(item)?.flight.cancel()
    this.#flights.delete(item)
    delete item.dataset.ubcFlying
  }

  get #list(): HTMLElement | null | undefined {
    return this.#desk.cards.all[0]?.item.parentElement
  }

  #buttons(): HTMLButtonElement[] {
    return [...this.#desk.host.element.querySelectorAll<HTMLButtonElement>(':scope > [data-choices] button')]
  }

  #piles(): Pile[] {
    const { all } = this.#desk.cards
    return this.#buttons()
      .filter(({ value }) => value)
      .map((button) => ({ button, value: button.value, cards: all.filter(({ choice }) => choice === button.value) }))
  }

  #drawPile({ button, cards }: Pile): void {
    const { host, offer } = this.#desk
    // Not `disabled`: the app can write that one itself at any time, such as while its server works, and it stays the app's.
    if (offer.isOpen) {
      button.removeAttribute('aria-disabled')
      button.removeAttribute('tabindex')
    } else {
      button.setAttribute('aria-disabled', 'true')
      button.tabIndex = -1
    }
    let count = button.querySelector<HTMLElement>(':scope > [data-ubc-count]')
    if (!count) button.append((count = makeCount()))
    const [number, word] = count.children as unknown as [HTMLElement, HTMLElement]
    if (number.textContent !== String(cards.length)) number.textContent = String(cards.length)
    setWords(word, [host.word(cards.length === 1 ? 'oneCard' : 'cards')])
    button.dataset.ubcPile = String(Math.min(cards.length, thickest))
  }

  /** Warns about a card with a choice that no button has. It is in no pile, so nobody would find it. */
  #lookForLost(piles: readonly Pile[]): void {
    const { host, cards } = this.#desk
    const values = new Set(piles.map(({ value }) => value))
    for (const { choice } of cards.all)
      if (choice !== undefined && !values.has(choice))
        host.warn(
          `has data-choice="${choice}", and no choice with this value. Write <button type="button" value="${choice}">.`,
        )
  }

  /** The cards that wait lie behind the one that shows, with no words. */
  #drawStack(): void {
    const { cards } = this.#desk
    const waiting = cards.all.filter(({ choice }) => choice === undefined).length - 1
    if (this.#list) this.#list.dataset.ubcStack = String(Math.max(0, Math.min(waiting, 2)))
  }

  /** A button for each pile that has cards, and one for all cards. */
  #drawEnd(piles: readonly Pile[]): void {
    const { host } = this.#desk
    setWords(this.#heading, [host.word('sorted')])
    setWords(this.#all, [host.word('all')])
    const values = new Set(piles.map(({ value }) => value))
    const focused = this.#rounds.querySelector<HTMLElement>(':focus')
    // First, because the button of an empty pile goes away, with the focus.
    if (values.size && focused && focused !== this.#all && !values.has(focused.dataset.value!)) this.focusEnd()
    const rounds = childrenFor(
      this.#rounds,
      piles,
      ({ value }) => value,
      (value) => this.#makeRound(value),
      (round, pile) => setWords(round, this.#wordsOf(pile)),
    )
    arrange(this.#rounds, rounds, this.#all)
  }

  #makeRound(value: string): HTMLButtonElement {
    const { cards } = this.#desk
    const round = document.createElement('button')
    round.type = 'button'
    round.dataset.value = value
    round.addEventListener('click', (event) =>
      this.#again(
        event,
        cards.all.filter(({ choice }) => choice === value).map(({ id }) => id),
      ),
    )
    return round
  }

  /** The first card comes under the pointer, so a second press must not turn it. */
  #again(event: MouseEvent, ids: readonly string[]): void {
    this.#desk.offer.hasChosen(event)
    this.#desk.moves.again(ids)
  }

  /** Our words, with the name of the pile in them. That name keeps the language of the app. */
  #wordsOf({ button, cards }: Pile): (string | Theirs)[] {
    const word = this.#desk.host.word('round', { count: cards.length })
    const isOurs = typeof word === 'string'
    const name = { theirs: nameOf(button), lang: languageOf(button) }
    return (isOurs ? word : word.theirs)
      .split('{pile}')
      .flatMap((part, at) => [...(at ? [name] : []), isOurs ? part : { theirs: part }])
  }
}

/** Makes the layout. */
export const makePiles = (desk: Desk): LayoutPart => new PilesOfDeck(desk)

const piles = 'ubc-flashcards[data-ubc-layout="piles"]'
const stack = `${piles} > [data-ubc-stack]`
/** Not a card that shows again before its flight ends: its question must take the focus at once. */
const flying = `${piles} > :is(ol, ul) > li:not([data-ubc-now])[data-ubc-flying]`
/** A pile is two pixels thicker for each card. */
const thickness = Array.from({ length: thickest }, (_, at) => {
  const edge = `0 ${(at + 1) * 2}px 0`
  return `${piles} > [data-choices] button[data-ubc-pile="${at + 1}"] { box-shadow: ${edge} -1px var(--ubc-color-surface), ${edge} 0 var(--ubc-color-control) }`
}).join(' ')

/**
 * The styles for the cards and the buttons of the app.
 *
 * A card that flies is flat: its side lies as on paper, and nothing of it is turned. So it can have an `opacity`, and never shows
 * its other side. It stays as high as a card that waits, so the place does not change at the end of the flight.
 */
export const pilesStyles = `
  @media not print {
    ${flying} { z-index: 2; overflow: visible; visibility: visible !important; opacity: 1; pointer-events: none }
    /* On a stage a card that waits has no height. This one has that of the place, and takes no room. */
    ubc-stage ${piles} > :is(ol, ul) { position: relative }
    ubc-stage ${flying} { position: absolute; inset: 0; max-block-size: none }
    ${flying} > [data-ubc-face] { max-block-size: calc(34em / 1.125) }
    ${flying}[data-ubc-flying="front"] > details, ${flying}[data-ubc-flying="back"] > div { visibility: hidden }
    ${flying}[data-ubc-flying="front"] > div, ${flying}[data-ubc-flying="back"] > details { transform: none; opacity: 1 !important }
    /* These two are behind the card, and never in it: a card that turns has its two sides, and nothing else. */
    ${stack}::before, ${stack}::after {
      grid-area: 1 / 1;
      z-index: -1;
      border: 1px solid var(--ubc-color-line);
      border-radius: calc(var(--ubc-radius) * 2 + 0.25rem);
      background: var(--ubc-color-page);
    }
    ${stack}:not([data-ubc-stack="0"])::before { content: ""; transform: rotate(1deg) translate(3px, 5px) }
    ${stack}[data-ubc-stack="2"]::after { content: ""; transform: rotate(-0.8deg) translate(-3px, 7px) }
  }
  @media (forced-colors: active) {
    ${stack}::before, ${stack}::after { border-color: CanvasText }
  }
  ${piles} > [data-choices][slot] { grid-area: 2 / 1; display: flex; flex-wrap: wrap; justify-self: stretch; gap: 1.25em 0.75em; visibility: visible; margin-block: 0.25em 0.75em }
  ${piles} > [data-choices] button {
    flex: 1 1 7em;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.125em;
    min-inline-size: 0;
    min-block-size: 5em;
    padding: 0.5em;
    background: var(--ubc-color-page);
    overflow-wrap: anywhere;
  }
  ${piles} > [data-choices] button[aria-disabled] { border-color: var(--ubc-color-line); color: var(--ubc-color-muted); cursor: default }
  ${piles} [data-ubc-count] { font-weight: 400 }
  ${piles} [data-ubc-count] > b { font-size: 1.5em; line-height: 1.1; font-variant-numeric: tabular-nums }
  ${thickness}
  @media (forced-colors: active) {
    ${piles} > [data-choices] button[aria-disabled] { border-color: GrayText; color: GrayText }
  }
`

/** The styles for the shadow root. The buttons that turn are in one row, and the piles are below them. */
export const pilesDeckStyles = `
  :host([data-ubc-layout="piles"]) .foot { grid-template-columns: minmax(0, 1fr); margin-block-start: 1.375em }
  :host([data-ubc-layout="piles"]) .after { display: contents }
  :host([data-ubc-layout="piles"]) .back { grid-area: 1 / 1 }
  :host([data-ubc-layout="piles"]) .end { display: none }
  .place:has(> .done) { display: grid; grid-template-columns: minmax(0, 1fr) }
  .place:has(> .done) > .done, .place:has(> .done) > ::slotted(:is(ol, ul)) { grid-area: 1 / 1 }
  .done { z-index: 1; display: grid; align-content: center; justify-items: center; gap: 1.25em; padding: 1em 0; text-align: center }
  .done h2 { margin: 0; font-size: 1.5em; line-height: 1.25; text-wrap: balance }
  .rounds { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5em }
  .rounds button { overflow-wrap: anywhere }
  @media print {
    .place > .done { display: none }
  }
`

// Owns the card that shows, and tells the app when a person chooses, or comes to another card or to the end.
import type { Desk, Moves } from './desk.ts'
import { choicesOf, stay, step } from './order.ts'

class MovesOfDeck implements Moves {
  #desk: Desk
  #current: string | undefined
  #isAtEnd = false
  /** The card that the app wants, until it is there. */
  #wanted: string | undefined
  /** The app chose a card since the last choice of the person. */
  #isByApp = false
  /** The order of the cards at the last look, to find the next one when a card is gone. */
  #before: string[] = []

  constructor(desk: Desk) {
    this.#desk = desk
  }

  get current(): string | undefined {
    return this.#current
  }
  get isAtStart(): boolean {
    return this.#next(-1) === undefined
  }
  get isAtEnd(): boolean {
    return this.#isAtEnd
  }

  go(id: string, isByPerson: boolean): void {
    const { host, cards, focus, controls } = this.#desk
    if (id === this.#current || !cards.find(id)) return
    this.#wanted = undefined // the person moved on, so a card that comes late does not take them away
    host.addStyles()
    const needsFocus = isByPerson || focus.isInCards()
    this.#show(id, needsFocus)
    controls.draw()
    if (needsFocus) controls.bringIntoView()
    if (isByPerson) host.tell('ubc-card', { id })
  }

  arrive(id: string): void {
    const { host, cards, focus, controls } = this.#desk
    if (id === this.#current || !cards.find(id)) return
    this.#wanted = undefined
    this.#show(id, focus.isInCards())
    controls.draw()
    host.tell('ubc-card', { id })
  }

  step(by: 1 | -1): void {
    const next = this.#next(by)
    if (next !== undefined) return this.go(next, true)
    if (by === -1 || this.#isAtEnd || this.#current === undefined) return
    this.#end()
  }

  choose(value: string): void {
    const { host, choices, focus, controls } = this.#desk
    const id = this.#current
    if (id === undefined) return
    if (!focus.isInCards()) controls.focusCard() // Safari gives no focus to a button that a mouse presses
    this.#isByApp = false
    const keep = choices.press(id, value)
    if (!host.tell('ubc-choose', { id, value })) return
    keep()
    host.look() // the app can have written a choice, taken the card away, or chosen another one
    if (this.#isByApp || this.#current !== id) return
    const next = this.#next(1)
    if (next === undefined) this.#end()
    else this.go(next, true)
  }

  want(id: string): void {
    const { host, focus, controls } = this.#desk
    const old = this.#current
    const needsFocus = focus.isInCards()
    this.#wanted = id
    if (old !== undefined) host.look() // the app can have written that card just now
    if (this.#wanted !== undefined) host.changed()
    else if (needsFocus && old !== this.#current) controls.bringIntoView()
  }

  giveUp(): void {
    if (this.#wanted === undefined || this.#current === undefined || document.readyState === 'loading') return
    this.#desk.host.warn(`has no card for current="${this.#wanted}". Write the data-card of a card.`)
    this.#wanted = undefined
  }

  stay(hasLostFocus: boolean): void {
    const { host, cards, focus } = this.#desk
    const { all } = cards
    // With no card of before, the app put another deck here, and it starts at its first card.
    const isSameDeck = this.#before.some((id) => cards.find(id))
    const next = this.#take() ?? stay(this.#before, all, host.kind, isSameDeck ? this.#current : undefined)
    this.#before = all.map(({ id }) => id)
    if (next === undefined) this.#current = undefined
    else if (next !== this.#current) this.#show(next, hasLostFocus || focus.isInCards())
    else this.#mark(hasLostFocus)
    if (this.#next(1) !== undefined) this.#isAtEnd = false
  }

  #end(): void {
    const { host, cards, controls } = this.#desk
    this.#isAtEnd = true
    controls.draw()
    host.tell('ubc-end', { choices: choicesOf(cards.all) })
  }

  /** The card that the app wants, when it is there. Then the wish is done. */
  #take(): string | undefined {
    const wanted = this.#desk.cards.find(this.#wanted)
    if (!wanted) return undefined
    this.#wanted = undefined
    this.#isByApp = true
    return wanted.id
  }

  #next(by: 1 | -1): string | undefined {
    const { host, cards } = this.#desk
    return this.#current === undefined ? undefined : step(cards.all, host.kind, this.#current, by)
  }

  /** Another card shows, on its question. The one that leaves goes back to its question, out of sight. In some layouts both
   * stay as the person left them. */
  #show(id: string, needsFocus: boolean): void {
    const { cards, layout } = this.#desk
    const old = this.#current
    this.#current = id
    this.#isAtEnd = false
    if (!layout.keepsTurned) cards.show(id, 'front')
    this.#mark(needsFocus)
    if (old !== undefined && !layout.keepsTurned) cards.show(old, 'front')
  }

  /** Marks the card that shows. It gets the focus before the others go out of reach, so the focus is never lost. */
  #mark(needsFocus: boolean): void {
    const { cards, controls } = this.#desk
    const now = cards.find(this.#current)
    if (!now) return
    now.item.dataset.ubcNow = ''
    now.item.inert = false
    now.item.removeAttribute('aria-hidden')
    if (needsFocus) controls.focusCard()
    for (const { item } of cards.all) {
      if (item === now.item) continue
      item.inert = true
      item.setAttribute('aria-hidden', 'true') // as for a side, in cards.ts
      delete item.dataset.ubcNow
    }
  }
}

/** Makes the part that owns the card that shows. */
export const makeMoves = (desk: Desk): Moves => new MovesOfDeck(desk)

// Owns the card that shows, and tells the app when a person chooses, or comes to another card or to the end.
import type { CardInPage, Desk, Moves, Side } from './desk.ts'
import { choicesOf, isInWay, stay, step } from './order.ts'

class MovesOfDeck implements Moves {
  #desk: Desk
  #current: string | undefined
  #isAtEnd = false
  /** The card that the app wants, until it is there. */
  #wanted: string | undefined
  /** The app chose a card since the last choice of the person. */
  #isByApp = false
  /** The card of a choice that the app did not answer yet. The app can answer with the same card. */
  #asked: string | undefined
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
    if (this.#desk.host.kind === 'piles') return this.#next(1) === undefined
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
    if (by === -1 || this.isAtEnd || this.#current === undefined) return
    this.#end()
  }

  choose(value: string): void {
    const { host, cards, choices, focus, controls, layout } = this.#desk
    const id = this.#current
    if (id === undefined) return
    const side = cards.sideOf(id)
    if (!focus.isInCards()) controls.focusCard() // Safari gives no focus to a button that a mouse presses
    this.#isByApp = false
    this.#asked = id
    const keep = choices.press(id, value)
    if (!host.tell('ubc-choose', { id, value })) return
    // In piles, an app that asks the same card again keeps it out of its pile.
    if (!(this.#isByApp && this.#current === id && host.kind === 'piles')) keep()
    this.#asked = undefined
    host.look() // the app can have written a choice, taken the card away, or chosen another one
    this.#dropLateWish()
    const card = cards.find(id)
    if (this.#current !== id && card?.choice !== undefined) layout.leaves?.(card, side)
    if (this.#isByApp) return
    if (host.kind === 'piles' || this.#current !== id) return this.#hasLeft(id)
    const next = this.#next(1)
    if (next === undefined) this.#end()
    else this.go(next, true)
  }

  again(ids: readonly string[]): void {
    const { host, choices, focus, controls } = this.#desk
    if (!focus.isInCards()) controls.focusCard() // for Safari, as in `choose`
    choices.forget(ids)
    host.look() // the first of them shows, and gets the focus
    const id = this.#current
    host.tell('ubc-round', { ids })
    if (id !== undefined && id === this.#current) host.tell('ubc-card', { id })
  }

  want(id: string): void {
    const { host } = this.#desk
    this.#wanted = id
    if (this.#current !== undefined) host.look() // the app can have written that card just now
    if (this.#wanted !== undefined) host.changed()
  }

  giveUp(): void {
    if (this.#wanted === undefined || this.#current === undefined || document.readyState === 'loading') return
    this.#desk.host.warn(`has no card for current="${this.#wanted}". Write the data-card of a card.`)
    this.#wanted = undefined
  }

  stay(hasLostFocus: boolean): void {
    const { host, cards, focus, controls } = this.#desk
    const { all } = cards
    // With no card of before, the app put another deck here, and it starts at its first card.
    const isSameDeck = this.#before.some((id) => cards.find(id))
    const taken = this.#take()
    const isAnswer = taken !== undefined && taken === this.#asked
    const next = taken ?? stay(this.#before, all, host.kind, isSameDeck ? this.#current : undefined)
    this.#before = all.map(({ id }) => id)
    const old = cards.find(this.#current)
    const side = old && cards.sideOf(old.id)
    const isOther = next !== this.#current || isAnswer
    const needsFocus = hasLostFocus || (isOther && focus.isInCards())
    if (next === undefined) this.#showNone(needsFocus)
    else if (isOther) this.#show(next, needsFocus, isAnswer)
    else this.#mark(hasLostFocus)
    if (isOther && needsFocus) controls.bringIntoView() // before the flight, which measures where things are
    if (old && side) this.#leave(old, side)
    if (this.#next(1) !== undefined) this.#isAtEnd = false
  }

  /** The card that showed is out of the way because it got a choice, from the person or from the app. */
  #leave(old: CardInPage, side: Side): void {
    const { host, layout } = this.#desk
    if (old.id !== this.#current && !isInWay(old, host.kind)) layout.leaves?.(old, side)
  }

  #end(): void {
    this.#isAtEnd = true
    this.#desk.controls.draw()
    this.#tellEnd()
  }

  #tellEnd(): void {
    const { host, cards } = this.#desk
    host.tell('ubc-end', { choices: choicesOf(cards.all) })
  }

  /** The app wants a card that is not there, and did not hold the choice. The next card comes now, so the wish is too late. */
  #dropLateWish(): void {
    if (this.#wanted === undefined) return
    this.#desk.host.warn(
      `has no card for current="${this.#wanted}" yet, so the next card comes. Call preventDefault() on ubc-choose, and set current when the card is there.`,
    )
    this.#wanted = undefined
  }

  /** The card that got the choice went to its pile, or the app took it away. So another one shows already, or none. */
  #hasLeft(id: string): void {
    const { host } = this.#desk
    if (this.#current === id) return // the app took the choice away
    if (this.#current === undefined) this.#tellEnd()
    else host.tell('ubc-card', { id: this.#current })
  }

  /** The card that the app wants, when it is there. Then the wish is done. */
  #take(): string | undefined {
    const { host, cards, choices } = this.#desk
    const wanted = cards.find(this.#wanted)
    if (!wanted) return undefined
    this.#wanted = undefined
    this.#isByApp = true
    if (!isInWay(wanted, host.kind)) choices.forget([wanted.id]) // it comes out of its pile
    return wanted.id
  }

  #next(by: 1 | -1): string | undefined {
    const { host, cards } = this.#desk
    return this.#current === undefined ? undefined : step(cards.all, host.kind, this.#current, by)
  }

  /** Another card shows, on its question. The one that leaves goes back to its question, out of sight. In some layouts both
   * stay as the person left them. But `isAnswer`, when the app asks the same card again, always shows its question. */
  #show(id: string, needsFocus: boolean, isAnswer = false): void {
    const { cards, layout } = this.#desk
    const old = this.#current
    this.#current = id
    this.#asked = undefined
    this.#isAtEnd = false
    if (isAnswer || !layout.keepsTurned) cards.show(id, 'front')
    this.#mark(needsFocus)
    if (old !== undefined && !layout.keepsTurned) cards.show(old, 'front')
  }

  /** Marks the card that shows. It gets the focus before the others go out of reach, so the focus is never lost. */
  #mark(needsFocus: boolean): void {
    const { cards, controls } = this.#desk
    const now = cards.find(this.#current)
    if (!now) return
    if (now.item.dataset.ubcNow === undefined) now.item.dataset.ubcNow = '' // a stage fits its words again after each write
    now.item.inert = false
    now.item.removeAttribute('aria-hidden')
    if (needsFocus) controls.focusCard()
    this.#putAway(now.item)
  }

  /** No card is left. What shows then gets the focus before the last card goes out of reach. */
  #showNone(needsFocus: boolean): void {
    const { cards, controls } = this.#desk
    const old = this.#current
    this.#current = undefined
    if (needsFocus) controls.focusCard()
    this.#putAway()
    if (old !== undefined) cards.show(old, 'front')
  }

  /** Each card is out of sight and out of reach, but not this one. */
  #putAway(now?: HTMLElement): void {
    for (const { item } of this.#desk.cards.all) {
      if (item === now) continue
      item.inert = true
      item.setAttribute('aria-hidden', 'true') // as for a side, in cards.ts
      delete item.dataset.ubcNow
    }
  }
}

/** Makes the part that owns the card that shows. */
export const makeMoves = (desk: Desk): Moves => new MovesOfDeck(desk)

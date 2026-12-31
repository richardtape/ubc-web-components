// Owns the card that shows, and tells the app when a person comes to another one or to the end.
import type { Desk, Moves } from './desk.ts'
import { choicesOf, stay, step } from './order.ts'

class MovesOfDeck implements Moves {
  #desk: Desk
  #current: string | undefined
  #isAtEnd = false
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
    host.addStyles()
    const needsFocus = isByPerson || focus.isInCards()
    this.#show(id, needsFocus)
    controls.draw()
    if (needsFocus) this.#bringIntoView()
    if (isByPerson) host.tell('ubc-card', { id })
  }

  step(by: 1 | -1): void {
    const { host, cards, controls } = this.#desk
    const next = this.#next(by)
    if (next !== undefined) return this.go(next, true)
    if (by === -1 || this.#isAtEnd || this.#current === undefined) return
    this.#isAtEnd = true
    controls.draw()
    host.tell('ubc-end', { choices: choicesOf(cards.all) })
  }

  stay(hasLostFocus: boolean): void {
    const { cards, focus } = this.#desk
    const { all } = cards
    // With no card of before, the app put another deck here, and it starts at its first card.
    const isSameDeck = this.#before.some((id) => cards.find(id))
    const next = stay(this.#before, all, 'row', isSameDeck ? this.#current : undefined)
    this.#before = all.map(({ id }) => id)
    if (next === undefined) this.#current = undefined
    else if (next !== this.#current) this.#show(next, hasLostFocus || focus.isInCards())
    else this.#mark(hasLostFocus)
    if (this.#next(1) !== undefined) this.#isAtEnd = false
  }

  #next(by: 1 | -1): string | undefined {
    return this.#current === undefined ? undefined : step(this.#desk.cards.all, 'row', this.#current, by)
  }

  /** Another card shows, on its question. The one that leaves goes back to its question, out of sight. */
  #show(id: string, needsFocus: boolean): void {
    const { cards } = this.#desk
    const old = this.#current
    this.#current = id
    this.#isAtEnd = false
    cards.show(id, 'front')
    this.#mark(needsFocus)
    if (old !== undefined) cards.show(old, 'front')
  }

  /** Marks the card that shows. It gets the focus before the others go out of reach, so the focus is never lost. */
  #mark(needsFocus: boolean): void {
    const { cards, controls } = this.#desk
    const now = cards.find(this.#current)
    if (!now) return
    now.item.dataset.ubcNow = ''
    now.item.inert = false
    if (needsFocus) controls.focusCard()
    for (const { item } of cards.all) {
      if (item === now.item) continue
      item.inert = true
      delete item.dataset.ubcNow
    }
  }

  /** After a very high card, the page can stand far below the next one. The page moves only when the top of the card is out of sight. */
  #bringIntoView(): void {
    const item = this.#desk.cards.find(this.#current)?.item
    const top = item?.getBoundingClientRect().top ?? 0
    if (top < 0 || top > innerHeight) item?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
}

/** Makes the part that owns the card that shows. */
export const makeMoves = (desk: Desk): Moves => new MovesOfDeck(desk)

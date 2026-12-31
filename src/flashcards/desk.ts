// What the parts of ubc-flashcards give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files are helpers that a part may import: order.ts (which card comes), looks.ts (the styles) and words.ts.
import type { Card } from './order.ts'

/** The side of a card that a person sees: `front` is the question, and `back` is the answer. */
export type Side = 'front' | 'back'

/** What the parts need of the element. */
export type Host = {
  readonly element: HTMLElement
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Puts the styles for the cards in the page, when they are not there. An app can write a new list of sheets at any time. */
  addStyles(): void
  /** Tells the app. It gives false when the app called `preventDefault`. */
  tell(name: 'ubc-flip' | 'ubc-card' | 'ubc-end', detail: unknown): boolean
}

/** A card, with its parts in the page: the `<li>`, the question and the `<details>`. */
export type CardInPage = Card & { item: HTMLElement; front: HTMLElement; back: HTMLDetailsElement | undefined }

/** cards.ts owns the HTML of the app: what a card is, and which of its sides is open to people. */
export type Cards = {
  readonly all: readonly CardInPage[]
  /** The card with this id. */
  find(id: string | undefined): CardInPage | undefined
  /** Reads the `<li>` again. In the same step, each answer is opened and out of reach. */
  read(): void
  sideOf(id: string): Side
  /** Shows a side, and the other one is out of reach. A focus in that one goes to the side that shows. Only with `isTurn` does
   * the card turn. Else it changes at once, because a card that comes back must never turn away from its answer. */
  show(id: string, side: Side, isTurn?: boolean): void
}

/** focus.ts knows if the focus is in the cards. */
export type Focus = {
  /** The focus is in a card. */
  isInCards(): boolean
  /** The focus was in a card until the app took that part out of the page, as these records say. */
  wasTaken(records: readonly MutationRecord[]): boolean
}

/** turning.ts owns the turn, by button, press or key. */
export type Turning = {
  /** A person turns a card. */
  turn(id: string): void
}

/** moves.ts owns the card that shows. */
export type Moves = {
  readonly current: string | undefined
  readonly isAtStart: boolean
  /** The person pressed Next on the last card, and did not move since. */
  readonly isAtEnd: boolean
  /** Shows another card, on its question. `isByPerson` moves the focus there, and tells the app. */
  go(id: string, isByPerson: boolean): void
  /** A person goes to the next card, or to the one before it. */
  step(by: 1 | -1): void
  /** The cards changed. The one that shows stays, or the next one takes its place. `hasLostFocus`: the app took away the part of it that had the focus. */
  stay(hasLostFocus: boolean): void
}

/** controls.ts owns what is in the shadow root: the bar, the button below the card, and the words at the end. */
export type Controls = {
  /** Put it in the shadow root. */
  readonly part: HTMLElement
  draw(): void
  /** Gives the focus to the side that shows. */
  focusCard(): void
  /** Brings the top of the cards into view, when it is out of sight. A person can stand far below it in a very high card. */
  bringIntoView(): void
}

/** All parts of one ubc-flashcards. */
export type Desk = {
  host: Host
  cards: Cards
  focus: Focus
  turning: Turning
  moves: Moves
  controls: Controls
}

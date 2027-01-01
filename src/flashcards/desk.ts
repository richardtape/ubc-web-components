// What the parts of ubc-flashcards give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files:
// - order.ts decides which card comes, with no page. A part may import it.
// - layouts.ts knows the layouts, and only the element uses it. piles.ts, beside.ts and strip.ts are one layout each.
// - looks.ts has the styles that the layouts share.
// - stage.ts tells a stage when the cards need other room, and has the styles for a stage.
// - words.ts has our words. A part asks `host.word` for them.
import type { Theirs } from '../language.ts'
import type { Card, Kind } from './order.ts'
import type { WordName } from './words.ts'

/** The side of a card that a person sees: `front` is the question, and `back` is the answer. */
export type Side = 'front' | 'back'

/** The design of the deck. */
export type Layout = 'turn' | 'piles' | 'beside' | 'strip'

/**
 * What a layout adds to the parts that each layout shares. To add one, write one file with its name, such as piles.ts:
 * 1. It exports a function that takes the desk and makes this. Name it in `makers` of layouts.ts.
 * 2. It exports its styles for the cards. Name them in `cardStyles` of layouts.ts. Each rule begins with
 *    `ubc-flashcards[data-ubc-layout="piles"]`. looks.ts says which rules a layout shares.
 * No other part asks for the name of the layout. When one must behave otherwise in a layout, or a layout must hear more, add it here.
 */
export type LayoutPart = {
  /** A card that a person turned stays turned when they leave it. Else each card that comes shows its question. */
  readonly keepsTurned?: boolean
  /** The layout comes into use. The cards are read, and the controls are drawn. */
  start?(): void
  /** After each drawing of the controls. The first one comes before `start`. */
  draw?(): void
  /** The choices show before the turn too. The layout then says on each button that nobody can press it yet. */
  readonly keepsChoices?: boolean
  /** The card that showed got a choice, and another one shows now, or none. `side` is the one that a person saw. */
  leaves?(card: CardInPage, side: Side): void
  /** No card is left, and what the layout shows then gets the focus. */
  focusEnd?(): void
  /** A person pressed in the cards, and not on a link or a button. It gives true when that press is not for turning the card. */
  takesPress?(event: MouseEvent): boolean
  /** The deck left the page, for good or to come back in another place. No timer goes on. */
  pause?(): void
  /** The app chose another layout. Take away all that this one added to the page. */
  stop?(): void
  /** Each side has a place of its own. So the question stays when the answer shows, nothing turns, and a press on the card does not
   * hide the answer. */
  readonly hasTwoPlaces?: boolean
  /** The answer shows next, and it is not where the question is. Bring its start into view, when it is out of sight. */
  bringAnswerIntoView?(card: CardInPage): void
}

/** What the parts need of the element. */
export type Host = {
  readonly element: HTMLElement
  /** What order.ts needs to know of the layout: in piles, a card with a choice is out of the way. */
  readonly kind: Kind
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
  /** Puts the styles for the cards in the page, when they are not there. An app can write a new list of sheets at any time. */
  addStyles(): void
  /** Tells the app. It gives false when the app called `preventDefault`. The app can change anything meanwhile: call `look`
   * before you go on. */
  tell(name: 'ubc-flip' | 'ubc-card' | 'ubc-choose' | 'ubc-round' | 'ubc-end', detail: unknown): boolean
  /** Sees at once what the app changed in the page. Else we see it when the script of the app ends. */
  look(): void
  /** Asks for a drawing in the next frame. */
  changed(): void
  /** One of our words, or the word of the app in its place. `numbers` fill the names in `{}`. */
  word(name: WordName, numbers?: Readonly<Record<string, number>>): string | Theirs
}

/** A card, with its parts in the page: the `<li>`, the question and the `<details>`. */
export type CardInPage = Card & { item: HTMLElement; front: HTMLElement; back: HTMLDetailsElement | undefined }

/** cards.ts owns the HTML of the app: what a card is, and which of its sides is open to people. */
export type Cards = {
  readonly all: readonly CardInPage[]
  /** The card with this id. */
  find(id: string | undefined): CardInPage | undefined
  /** Reads the `<li>` again. In the same step, each answer is opened and out of reach. `records` say what the app wrote. */
  read(records: readonly MutationRecord[]): void
  sideOf(id: string): Side
  /** Shows a side, and the other one is out of reach. A focus in that one goes to the side that shows. Only with `isTurn` does
   * the card turn. Else it changes at once, because a card that comes back must never turn away from its answer. */
  show(id: string, side: Side, isTurn?: boolean): void
}

/** choices.ts owns the memory: the choice of each card, by its id. `choice` of a card asks it, so that is never old. */
export type Choices = {
  of(id: string): string | undefined
  /** A person presses a choice, and the app hears it next. Call what this gives when the choice counts. An app that wrote
   * another one meanwhile was the last to write, so its choice stays. */
  press(id: string, value: string): () => void
  /** Reads the `data-choice` of a card. `how`: the app wrote it now, or the `<li>` is new, or it is the same as before. */
  read(id: string, written: string | undefined, how: 'written' | 'new' | 'same'): void
  /** These cards have no choice now, for another round. A `data-choice` that is in the page already does not bring it back. */
  forget(ids: readonly string[]): void
}

/** focus.ts knows if the focus is in the cards. */
export type Focus = {
  /** The focus is in a card, or on a choice for it. */
  isInCards(): boolean
  /** The focus was there until the app took that part out of the page, as these records say. */
  wasTaken(records: readonly MutationRecord[]): boolean
}

/** turning.ts owns the turn, by button, press or key. */
export type Turning = {
  /** A person turns a card. */
  turn(id: string): void
}

/** offer.ts owns the buttons of the app in `[data-choices]`: when a person can press them, and which press counts. */
export type Offer = {
  /** A card turned, so the choices come under the pointer. */
  hasTurned(): void
  /** A person pressed a choice, or started another round, so another card comes under the pointer. */
  hasChosen(event: MouseEvent): void
  /** This is the second click of a double click on a choice, or on the button of another round. */
  isSecondClick(event: MouseEvent): boolean
  /** This is the second click of a double click that showed or hid the answer. */
  isSecondClickOfTurn(event: MouseEvent): boolean
  /** A person can press a choice now. */
  readonly isOpen: boolean
  draw(isOpen: boolean): void
}

/** moves.ts owns the card that shows. */
export type Moves = {
  readonly current: string | undefined
  readonly isAtStart: boolean
  /** The person pressed Next or a choice on the last card, and did not move since. In piles: no card comes after this one. */
  readonly isAtEnd: boolean
  /** Shows another card, on its question. `isByPerson` moves the focus there, and tells the app. */
  go(id: string, isByPerson: boolean): void
  /** A person moved the cards themselves until this one shows. The focus follows only when it was in the cards. */
  arrive(id: string): void
  /** A person goes to the next card, or to the one before it. */
  step(by: 1 | -1): void
  /** A person chose. The app hears it, and then the next card comes. */
  choose(value: string): void
  /** A person goes through these cards again. They have no choice then. */
  again(ids: readonly string[]): void
  /** The app wants this card, and hears no event. Before the first cards are there, the wish waits for them. Later, the card must
   * come before the next frame, or `giveUp` forgets it. The card that shows stays as it is. But when it is the answer of the app
   * to a choice, it shows its question again. */
  want(id: string): void
  /** The cards had their time to come. When the card that the app wants is still not there, this warns, and forgets it. */
  giveUp(): void
  /** The cards changed. The one that shows stays, or the next one takes its place. `hasLostFocus`: the app took away the part of it that had the focus. */
  stay(hasLostFocus: boolean): void
}

/** controls.ts owns what is in the shadow root: the bar, the buttons below the card, and the words at the end. */
export type Controls = {
  /** Put it in the shadow root. */
  readonly part: HTMLElement
  /** The place of the cards. A layout can add to it what shows when no card is left. */
  readonly place: HTMLElement
  draw(): void
  /** Gives the focus to the side that shows. When no card is left, the layout gives it to what shows then. */
  focusCard(): void
  /** Brings the top of the cards into view, when it is out of sight. A person can stand far below it in a very high card. */
  bringIntoView(): void
}

/** All parts of one ubc-flashcards. */
export type Desk = {
  /** The element makes this one. */
  host: Host
  cards: Cards
  choices: Choices
  focus: Focus
  turning: Turning
  offer: Offer
  moves: Moves
  controls: Controls
  /** Of the layout that is in use. Another one takes its place when the app changes `layout`. */
  layout: LayoutPart
}

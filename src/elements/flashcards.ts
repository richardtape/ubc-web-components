import { UbcElement, type Setting } from '../base.ts'
import { makeCards } from '../flashcards/cards.ts'
import { makeChoices } from '../flashcards/choices.ts'
import { makeControls } from '../flashcards/controls.ts'
import type { Desk, Host } from '../flashcards/desk.ts'
import { makeFocus } from '../flashcards/focus.ts'
import { flashcardsStyles, pageStyles } from '../flashcards/looks.ts'
import { makeMoves } from '../flashcards/moves.ts'
import { makeOffer } from '../flashcards/offer.ts'
import { makeTurning } from '../flashcards/turning.ts'
import { defaults, fill, type FlashcardsWords } from '../flashcards/words.ts'
import { ownWords } from '../own-words.ts'
import { addSheet } from '../sheet.ts'

/**
 * A deck of cards that a person turns: a question, and then its answer.
 *
 * Put an `<ol>` inside, with an `<li data-card="…">` for each card. The question is one `<div>`. The answer is in a `<details>` after
 * it. A side holds ordinary HTML: words, tables, pictures and our own elements. A card with no `<details>` has one side.
 *
 * For choices after the answer, add `<div data-choices>` after the list, with a `<button type="button" value="…">` for each one. The
 * app writes `data-choice="…"` on an `<li>` for a choice that it knows. The last one to write wins: the person, or the app.
 *
 * The answer is in the page, so anybody can find it there. Do not use it for an exam.
 * @element ubc-flashcards
 * @attr {string} current - The `data-card` of the card that shows. Set it to choose the card, and no event comes. The attribute stays as you wrote it, and the property gives the card that shows.
 * @fires {CustomEvent<{ id: string, side: "front" | "back" }>} ubc-flip - A person turned a card. `side` is the side that shows now, and "back" is the answer.
 * @fires {CustomEvent<{ id: string }>} ubc-card - A person came to another card.
 * @fires {CustomEvent<{ id: string, value: string }>} ubc-choose - A person pressed a choice. Then the next card comes. With `preventDefault()` nothing moves and nothing counts, and your app sets `current` later. When your app sets `current` in the listener, that card comes.
 * @fires {CustomEvent<{ choices: { id: string, value: string }[] }>} ubc-end - A person pressed a choice, or Next, on the last card. `choices` has each card with a choice, in the order of the list.
 * @slot - The list of cards.
 * @slot choices - The element puts `<div data-choices>` here. Do not write this slot yourself.
 */
export class UbcFlashcards extends UbcElement {
  static tag = 'ubc-flashcards'
  static observedAttributes = ['current']
  static styles = flashcardsStyles

  #words: FlashcardsWords = {}
  /** The parts. src/flashcards/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  /** At once, and not in the next frame: the app can write another card where an answer shows now. */
  #observer = new MutationObserver((records) => this.#read(records))

  constructor() {
    super()
    this.shadowRoot.append(this.#desk.controls.part)
  }

  connectedCallback(): void {
    super.connectedCallback()
    // What the element writes itself is not in this list, so it never hears itself.
    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-card', 'data-choice'],
    })
  }

  /** The card that shows, by its `data-card`. Set it to choose another card. */
  get current(): Setting {
    return this.#desk.moves.current
  }
  set current(id: Setting<number>) {
    if (id !== null && id !== undefined && id !== '') this.#desk.moves.want(String(id))
  }

  /** The app's own words, by name. Without a name, the English words stay. */
  get words(): FlashcardsWords {
    return this.#words
  }
  set words(words: FlashcardsWords | null | undefined) {
    this.#words = ownWords(defaults, words, (text) => this.warn(text))
    this.changed()
  }

  attributeChangedCallback(_name: string, _before: string | null, now: string | null): void {
    this.current = now
  }

  disconnectedCallback(): void {
    this.#observer.disconnect()
  }

  protected render(): void {
    this.#read([])
    this.#desk.moves.giveUp()
  }

  /** Looks at the cards again. All of it is one step, and the styles come first: no answer is ever open and in sight. */
  #read(records: readonly MutationRecord[]): void {
    const { host, cards, focus, moves, controls } = this.#desk
    host.addStyles()
    cards.read(records)
    moves.stay(focus.wasTaken(records))
    controls.draw()
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then. Only `host` is there from the start.
    const desk = { host: this.#makeHost() } as Desk
    desk.cards = makeCards(desk)
    desk.choices = makeChoices()
    desk.focus = makeFocus(desk)
    desk.offer = makeOffer(desk)
    desk.moves = makeMoves(desk)
    desk.turning = makeTurning(desk)
    desk.controls = makeControls(desk)
    return desk
  }

  /** The events of the element. Each name is written out, because a test compares them with the comment above the class. */
  #send = {
    'ubc-flip': (detail: unknown) => this.send('ubc-flip', detail),
    'ubc-card': (detail: unknown) => this.send('ubc-card', detail),
    'ubc-choose': (detail: unknown) => this.send('ubc-choose', detail),
    'ubc-end': (detail: unknown) => this.send('ubc-end', detail),
  }

  /** What the parts need of the element. */
  #makeHost(): Host {
    return {
      element: this,
      warn: (text) => this.warn(text),
      addStyles: () => addSheet(this, pageStyles),
      tell: (name, detail) => this.#send[name](detail),
      look: () => {
        if (this.isConnected) this.#read(this.#observer.takeRecords())
      },
      changed: () => this.changed(),
      word: (name, numbers = {}) => {
        const own = this.#words[name]
        return own === undefined ? fill(defaults[name], numbers) : { theirs: fill(own, numbers) }
      },
    }
  }
}

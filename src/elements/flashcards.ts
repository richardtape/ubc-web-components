import { UbcElement } from '../base.ts'
import { makeCards } from '../flashcards/cards.ts'
import { makeControls } from '../flashcards/controls.ts'
import type { Desk, Host } from '../flashcards/desk.ts'
import { makeFocus } from '../flashcards/focus.ts'
import { flashcardsStyles, pageStyles } from '../flashcards/looks.ts'
import { makeMoves } from '../flashcards/moves.ts'
import { stageStyles, watchSize } from '../flashcards/stage.ts'
import { makeTurning } from '../flashcards/turning.ts'
import { addSheet } from '../sheet.ts'

/**
 * A deck of cards that a person turns: a question, and then its answer.
 *
 * Put an `<ol>` inside, with an `<li data-card="…">` for each card. The question is one `<div>`. The answer is in a `<details>` after
 * it. A side holds ordinary HTML: words, tables, pictures and our own elements. A card with no `<details>` has one side.
 *
 * The answer is in the page, so anybody can find it there. Do not use it for an exam.
 * @element ubc-flashcards
 * @fires {CustomEvent<{ id: string, side: "front" | "back" }>} ubc-flip - A person turned a card. `side` is the side that shows now, and "back" is the answer.
 * @fires {CustomEvent<{ id: string }>} ubc-card - A person came to another card.
 * @fires {CustomEvent<{ choices: { id: string, value: string }[] }>} ubc-end - A person pressed Next on the last card. `choices` has each card with a `data-choice`.
 * @fires {CustomEvent<null>} ubc-refit - Another card shows, or a picture came. `<ubc-stage>` uses this.
 * @slot - The list of cards.
 */
export class UbcFlashcards extends UbcElement {
  static tag = 'ubc-flashcards'
  static styles = flashcardsStyles

  /** The parts. src/flashcards/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  /** At once, and not in the next frame: the app can write another card where an answer shows now. */
  #observer = new MutationObserver((records) => this.#read(records))

  constructor() {
    super()
    this.shadowRoot.append(this.#desk.controls.part)
    watchSize(this, () => this.send('ubc-refit', null))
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

  disconnectedCallback(): void {
    this.#observer.disconnect()
  }

  protected render(): void {
    this.#read([])
  }

  /** Looks at the cards again. All of it is one step, and the styles come first: no answer is ever open and in sight. */
  #read(records: readonly MutationRecord[]): void {
    const { host, cards, focus, moves, controls } = this.#desk
    host.addStyles()
    cards.read()
    moves.stay(focus.wasTaken(records))
    controls.draw()
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then. Only `host` is there from the start.
    const desk = { host: this.#makeHost() } as Desk
    desk.cards = makeCards(desk)
    desk.focus = makeFocus(desk)
    desk.moves = makeMoves(desk)
    desk.turning = makeTurning(desk)
    desk.controls = makeControls(desk)
    return desk
  }

  /** The events of the element. Each name is written out, because a test compares them with the comment above the class. */
  #send = {
    'ubc-flip': (detail: unknown) => this.send('ubc-flip', detail),
    'ubc-card': (detail: unknown) => this.send('ubc-card', detail),
    'ubc-end': (detail: unknown) => this.send('ubc-end', detail),
  }

  /** What the parts need of the element. */
  #makeHost(): Host {
    return {
      element: this,
      warn: (text) => this.warn(text),
      addStyles: () => addSheet(this, pageStyles + stageStyles),
      tell: (name, detail) => this.#send[name](detail),
    }
  }
}

// The layout `beside`: nothing turns. The question stays, and the answer has a place of its own, beside it or below it.
import type { Desk, LayoutPart } from './desk.ts'

const beside = 'ubc-flashcards[data-ubc-layout="beside"] > :is(ol, ul)'
/** A card with an answer. The attribute has the words for the place of the answer. */
const two = `${beside} > li[data-ubc-think]`

/** The styles for the shadow root. The width is there for a deck in a flex box, which has only the width of its bar without it. */
export const besideDeckStyles = `
    :host([data-ubc-layout="beside"]) { inline-size: 100%; max-inline-size: 60em }
  `

/** The styles for the cards. The words "Think first" lie on the place of the answer, as a part of the card itself: the answer is
 * out of reach, and a screen reader must still meet them there. */
export const besideStyles = `
  :where(ubc-flashcards[data-ubc-layout="beside"] [data-ubc-face]) :where(p, img, table) { margin-inline: 0 }
  @media not print {
    ${beside} { container-type: inline-size }
    ${beside} > li > [data-ubc-face] { box-shadow: none; text-align: start }
    ${two} { grid-template-rows: minmax(9em, auto) minmax(9em, 1fr); gap: 1em }
    ${two} > [data-ubc-face="front"] { grid-area: 1 / 1 }
    ${two} > details, ${two}::after { grid-area: 2 / 1 }
    ${two}[data-ubc-side="back"] { cursor: auto !important }
    ${two}:not([data-ubc-side])::after {
      content: attr(data-ubc-think);
      display: grid;
      /* In a very high place, the words are in its first part, where a person sees them. */
      grid-template-rows: min(100%, 34em, 50svh);
      place-items: center;
      padding-inline: 1em;
      border: 2px dashed var(--ubc-color-control);
      border-radius: calc(var(--ubc-radius) * 2 + 0.25rem);
      color: var(--ubc-color-muted);
      text-align: center;
    }
    /* As in stage.ts, or the words would be higher than those of the question. */
    ubc-stage ${two}:not([data-ubc-side])::after { grid-template-rows: min(100%, 75svh) }
    ${beside} > li > details > div > :first-child { scroll-margin-block: 2em }
    @container (min-width: 44em) {
      ${two} { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: auto }
      ${two} > details, ${two}::after { grid-area: 1 / 2 }
    }
  }
  @media screen and (prefers-reduced-motion: no-preference) {
    ${two}[data-ubc-side="back"] > details { transition: opacity 0.2s !important }
  }
`

/** Makes the layout. */
export function makeBeside({ host, cards }: Desk): LayoutPart {
  return {
    hasTwoPlaces: true,
    start() {
      // The rest of a turn. With it, a card would turn when the app goes back to the layout `turn`.
      for (const { item } of cards.all) delete item.dataset.ubcTurning
    },
    draw() {
      const word = host.word('think')
      const words = typeof word === 'string' ? word : word.theirs
      for (const { item, hasBack } of cards.all) {
        if (!hasBack) delete item.dataset.ubcThink
        else if (item.dataset.ubcThink !== words) item.dataset.ubcThink = words
      }
    },
    stop() {
      for (const { item } of cards.all) delete item.dataset.ubcThink
    },
    bringAnswerIntoView({ back }) {
      const answer = back?.querySelector(':scope > :not(summary)')
      const start = answer?.firstElementChild ?? answer
      if (!start) return
      const { top, bottom } = start.getBoundingClientRect()
      const isAbove = top < 0
      // Some lines are enough to see that the answer is there.
      if (!isAbove && Math.min(bottom, top + 48) <= innerHeight) return
      // `nearest` would show the end of a high table that begins above the screen.
      start.scrollIntoView({ block: isAbove ? 'start' : 'nearest', inline: 'nearest', behavior: 'instant' })
    },
  }
}

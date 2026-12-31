// The cards on a projector page. A stage fits its words to its window, so it must hear when the cards need more or less room.

/** Calls `refit` when another card shows, and when a picture in a card comes. A formula, a molecule and a diagram tell the stage
 * themselves. It listens on the element, for as long as the element lives. */
export function watchSize(element: HTMLElement, refit: () => void): void {
  // The mark of the card that shows, and not one layout: whichever part moves the mark, the room can change.
  new MutationObserver(refit).observe(element, { subtree: true, attributeFilter: ['data-ubc-now'] })
  element.addEventListener('load', refit, true) // it does not bubble
}

/** The styles for the cards on a stage. A stage makes its words as large as they fit, so there only the card that shows has a
 * height. The cards take the room that is left, and the buttons stay at the bottom. */
export const stageStyles = `
  ubc-stage > ubc-flashcards { display: flex; flex-direction: column; flex: 1 0 auto; inline-size: 100%; max-inline-size: none }
  ubc-stage ubc-flashcards > :is(ol, ul) > li { min-block-size: 0 }
  ubc-stage ubc-flashcards > :is(ol, ul) > li > [data-ubc-face] { padding-block: 1em }
  ubc-stage ubc-flashcards > :is(ol, ul) > li > [data-ubc-face]::after { block-size: max(0px, 100% - 75svh) } /* 0 in a card that fits */
  :where(ubc-stage ubc-flashcards [data-ubc-face]) :where(table) { font-size: 1em }
  @media not print {
    ubc-stage ubc-flashcards > :is(ol, ul) > li:not([data-ubc-now]) { max-block-size: 0 }
  }
`

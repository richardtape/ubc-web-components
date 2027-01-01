// The styles of ubc-flashcards: for the shadow root, and for the cards, which stay in the page. scripts/styles.ts makes a string
// small when its name ends in `Styles`.
import { quietButton } from '../quiet.ts'

/** The styles for the shadow root. The width is there for a deck in a flex box, which has only the width of its bar without it. The bar and the button stay above a card that turns, so a person can press them then. */
export const flashcardsStyles = `
    :host { display: block; isolation: isolate; inline-size: 100%; max-inline-size: 44em; margin-inline: auto }
    p { margin: 0 }
    .bar, .foot { position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5em 1em }
    .bar { justify-content: space-between; margin-block-end: 0.75em }
    .where { font-weight: 700; font-variant-numeric: tabular-nums }
    .moves { display: flex; flex-wrap: wrap; gap: 0.5em }
    .moves.off { visibility: hidden }
    .foot { display: grid; justify-items: center; align-items: start; min-block-size: var(--ubc-control-height, 3rem); margin-block-start: 0.875em }
    .foot > * { grid-area: 1 / 1 }
    .after { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5em }
    .foot:not(.open) > .after, .foot.open > .turn { visibility: hidden }
    .deck { flex: auto; display: flex; flex-direction: column }
    ::slotted(:is(ol, ul)) { flex: auto }
    .end { min-block-size: 1.5em; margin-block-start: 0.5em; line-height: 1.5; text-align: center }
    ${quietButton}
    button { border-color: var(--ubc-color-action); color: var(--ubc-color-action) }
    button.main { border-color: var(--ubc-button-background, var(--ubc-color-action)); background: var(--ubc-button-background, var(--ubc-color-action)); color: var(--ubc-button-text, var(--ubc-color-on-action)) }
    button:hover { border-color: var(--ubc-color-text) }
    button[aria-disabled] { border-color: var(--ubc-color-line); color: var(--ubc-color-muted); cursor: default }
    @media (forced-colors: active) {
      button[aria-disabled] { border-color: GrayText; color: GrayText }
    }
    @media print {
      .bar, .foot, .end { display: none }
    }
  `

// The styles for the cards, in three groups. Before the script says which layout is in use, all of them hold.
// `:where` adds no weight, so a rule is as strong in each group.
/** The layouts that show one card at a time: `turn`, `piles` and `beside`. */
const one = 'ubc-flashcards:where(:not([data-ubc-layout="strip"]))'
/** The layouts in which a card turns: `turn`, `piles` and `strip`. */
const turning = 'ubc-flashcards:where(:not([data-ubc-layout="beside"]))'

/** For each layout. What keeps an answer out of sight is important, so a rule of the app cannot undo it. */
const allStyles = `
  ubc-flashcards > :is(ol, ul) { display: grid; grid-template-columns: minmax(0, 1fr); max-inline-size: none; margin: 0; padding: 0; list-style: none; scroll-margin-block-start: 1rem }
  ubc-flashcards > :is(ol, ul) > li { display: grid; grid-template-columns: minmax(0, 1fr); max-inline-size: none; min-block-size: 19em; margin: 0; padding: 0; border: 0 }
  ubc-flashcards > :is(ol, ul) > li > [data-ubc-face] {
    align-content: safe center;
    overflow-y: clip;
    padding: 1.5em 1.25em;
    border: 1px solid var(--ubc-color-line);
    border-radius: calc(var(--ubc-radius) * 2 + 0.25rem);
    background: var(--ubc-color-page);
    color: var(--ubc-color-text);
    font-size: 1.125em;
    text-align: center;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.08), 0 6px 18px rgb(0 0 0 / 0.07);
  }
  /* In a very high card, short words are in the middle of its first 34em, or of half a screen. Else a person comes to an empty
     card. This takes the room below that. Beside long words it reaches out of the side, and the side clips it. */
  ubc-flashcards > :is(ol, ul) > li > [data-ubc-face]::after { content: ""; display: block; block-size: max(0px, 100% - min(34em / 1.125 - 3em, 50svh)) }
  ubc-flashcards > :is(ol, ul) > li > [data-ubc-face="back"] { background: var(--ubc-color-surface) }
  ubc-flashcards > :is(ol, ul) > li > details > summary { display: none !important }
  :where(ubc-flashcards [data-ubc-face]) :where(p, img, table) { margin-inline: auto }
  :where(ubc-flashcards [data-ubc-face]) :where(img) { display: block }
  :where(ubc-flashcards [data-ubc-face]) :where(table) { font-size: 0.875em }
  ubc-flashcards > :is(ol, ul) > li > div > :last-child, ubc-flashcards > :is(ol, ul) > li > details > div > :last-child { margin-block-end: 0 }
  /* The buttons of the app stand beside "Show the question", or together below it on a phone, and look as our own. */
  ubc-flashcards > [data-choices][slot] { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5em }
  ubc-flashcards > [data-choices] button {
    min-block-size: max(2.75rem, var(--ubc-control-height, 3rem));
    margin: 0;
    padding: var(--ubc-space-2) 1.375rem;
    border-color: var(--ubc-color-action);
    background: transparent;
    color: var(--ubc-color-action);
  }
  ubc-flashcards > [data-choices] button:hover { border-color: var(--ubc-color-text) }
  ubc-flashcards > [data-choices] button:disabled { border-color: var(--ubc-color-line); color: var(--ubc-color-muted) }
  @media not print {
    ubc-flashcards > :is(ol, ul) > li, ubc-flashcards > :is(ol, ul) > li > [data-ubc-face] { transition: none !important }
    ubc-flashcards > :is(ol, ul) > li[data-ubc-now]:has(> details) { cursor: pointer }
    /* Not each way to draw a page knows backface-visibility: a picture that WebKit makes shows both sides. So the side that
       nobody may see is clear too. It is not 0, because a browser draws nothing at 0, and the turn would wait for the drawing. */
    ubc-flashcards > :is(ol, ul) > li > [data-ubc-face][inert] { opacity: 0.001 !important }
    ubc-flashcards > :is(ol, ul) > li > :not([data-ubc-face]) { display: none !important }
  }
  /* No card scrolls inside itself. So a table on a narrow card gets more room, and a word that is still too long breaks. The card
     says if it is narrow, and not the window: a deck can be in a small column of a wide page. */
  ubc-flashcards > :is(ol, ul) > li > [data-ubc-face] { container: ubc-card / inline-size }
  @container ubc-card (width < 30rem) {
    :where(ubc-flashcards [data-ubc-face]) :where(th, td) { padding-inline: 0.25rem; overflow-wrap: anywhere; hyphens: auto }
  }
  @media (width < 30rem) {
    ubc-flashcards > :is(ol, ul) > li > [data-ubc-face]:has(table) { padding-inline: 0.75rem }
  }
  @media (forced-colors: active) {
    ubc-flashcards > :is(ol, ul) > li > [data-ubc-face] { border: 2px solid CanvasText }
  }
  @media print {
    ubc-flashcards > :is(ol, ul) { gap: 1.5em }
    ubc-flashcards > :is(ol, ul) > li { min-block-size: 0; break-inside: avoid }
    ubc-flashcards > :is(ol, ul) > li > [data-ubc-face] { padding: 0.75em 1em; box-shadow: none }
  }
`

/** For the layouts with one card at a time. All cards are in one cell of a grid, so the place is as high as the highest one, and
 * nothing is measured. */
const oneStyles = `
  @media not print {
    ${one} > :is(ol, ul) > li { grid-area: 1 / 1 }
    ${one} > :is(ol, ul) > li:not([data-ubc-now]) { max-block-size: 34em; overflow: hidden; visibility: hidden !important; opacity: 0 }
  }
`

/**
 * For the layouts in which a card turns. The `<li>` turns, and its two sides lie back to back in it. Never give a card that shows
 * an `opacity` below 1, an `overflow`, a `filter` or a `clip-path`: it becomes flat then, and a turned card shows its question in
 * mirror writing. Its sides can have them.
 */
const turningStyles = `
  @media not print {
    ${turning} > :is(ol, ul) > li { transform: perspective(1600px) rotateY(0deg) }
    ${turning} > :is(ol, ul) > li[data-ubc-now] { transform-style: preserve-3d }
    ${turning} > :is(ol, ul) > li[data-ubc-side="back"] { transform: perspective(1600px) rotateY(180deg) }
    ${turning} > :is(ol, ul) > li > [data-ubc-face] { grid-area: 1 / 1; backface-visibility: hidden !important }
    ${turning} > :is(ol, ul) > li > details { transform: rotateY(180deg) }
  }
  @media screen and (prefers-reduced-motion: no-preference) {
    ${turning} > :is(ol, ul) > li[data-ubc-turning] { transition: transform 420ms cubic-bezier(0.3, 0.1, 0.25, 1) !important }
    /* The side that goes away stays until the end of the turn. */
    ${turning} > :is(ol, ul) > li[data-ubc-turning] > [data-ubc-face][inert] { transition: opacity 0s 420ms !important }
  }
`

/** The styles for the cards that the layouts share. layouts.ts adds those of one layout. */
export const pageStyles = allStyles + oneStyles + turningStyles

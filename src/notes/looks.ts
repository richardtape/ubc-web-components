// The layouts of ubc-notes, and all styles that go in the page. scripts/styles.ts makes a string small when its name ends in `Styles`.
import type { Layout } from '../elements/notes.ts'
import { between } from './between.ts'
import { margin } from './margin.ts'
import { one } from './one.ts'

/** Each layout by its name. */
export const layouts: Record<string, Layout> = { margin, between, one }

/** The text and the notes stay in the page, so these styles go there too. */
const sharedStyles = `
  /* In forced colours only the underline is sure, so all three have one. */
  ::highlight(ubc-note) { background-color: color-mix(in oklab, var(--ubc-color-action) 13%, transparent); text-decoration: underline 2px var(--ubc-color-action) }
  ::highlight(ubc-note-over) { background-color: color-mix(in oklab, var(--ubc-color-action) 28%, transparent); text-decoration: underline 2px var(--ubc-color-action) }
  ::highlight(ubc-note-lit) { background-color: var(--ubc-color-text); color: var(--ubc-color-page); text-decoration: underline 2px }
  .ubc-notes-number, ubc-notes [data-ubc-number]::before {
    box-sizing: border-box;
    min-inline-size: 1.65rem;
    block-size: 1.65rem;
    border: 2px solid var(--ubc-color-action);
    border-radius: 1rem;
    background: var(--ubc-color-action);
    color: var(--ubc-color-on-action);
    font-size: 0.875rem;
    font-weight: 700;
    line-height: calc(1.65rem - 4px);
    text-align: center;
    print-color-adjust: exact;
  }
  .ubc-notes-number { min-block-size: 0; margin: -0.25rem 0.2em; padding: 0 0.3rem; vertical-align: 0.1em; user-select: none }
  .ubc-notes-number[aria-expanded="false"] { background: var(--ubc-color-page); color: var(--ubc-color-action) }
  ubc-notes [data-ubc-number] { position: relative; box-sizing: border-box; max-inline-size: none; margin: 0; padding-block: 0.625rem; padding-inline: 3rem 0.75rem; border-radius: var(--ubc-radius); list-style: none }
  ubc-notes [data-ubc-number]::before { content: attr(data-ubc-number); position: absolute; inset-inline-start: 0.75rem }
  ubc-notes [data-ubc-number] > blockquote, ubc-notes [data-ubc-number][hidden] { display: none }
  ubc-notes [data-ubc-open] { background: var(--ubc-color-surface) }
  .ubc-notes-close { margin: 0.5rem 0 0 }
  ubc-notes > section[data-ubc-note] > ul { padding: 0; list-style: none }
  @media (forced-colors: active) { .ubc-notes-number[aria-expanded="true"] { forced-color-adjust: none; border-color: Highlight; background: Highlight; color: HighlightText } }
`

// `styles.spec.ts` reads these with no names of ours, so [data-ubc-note] is written out here.
const writeStyles = `
  .ubc-notes-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0 0 1.25rem; color: var(--ubc-color-muted) }
  .ubc-notes-bar:has(button) { min-block-size: var(--ubc-control-height, 3rem) }
  .ubc-notes-bar > span:first-of-type { display: contents }
  .ubc-notes-bar > p { flex: 1 0 100%; max-inline-size: none; margin: 0 }
  .ubc-notes-bar button, .ubc-notes-write button, .ubc-notes-pick { margin: 0 }
  ubc-notes[data-ubc-choosing] > .ubc-notes-bar button { padding-inline: 0.75rem }
  .ubc-notes-write button { min-block-size: 2.75rem; padding-inline: 0.5rem; font-size: 0.9375rem }
  :is(.ubc-notes-bar, .ubc-notes-write) [aria-disabled="true"] { opacity: 0.55; cursor: not-allowed }
  /* The buttons stay in sight, however far down the sentence is. */
  ubc-notes[data-ubc-choosing] > .ubc-notes-bar { position: sticky; inset-block-start: 0; z-index: 4; box-sizing: border-box; max-block-size: 60dvh; overflow: auto; padding: 0.75rem 1rem; border-radius: var(--ubc-radius); background: var(--ubc-color-surface); color: var(--ubc-color-text) }
  ubc-notes[data-ubc-choosing] > .ubc-notes-bar + * { cursor: pointer }
  /* What is sticky stays in its row of a grid. So the row lies over all of them, and the text begins below it. */
  ubc-notes[data-ubc-wide][data-ubc-choosing] > .ubc-notes-bar { grid-row: 1 / -1; align-self: start }
  ubc-notes[data-ubc-wide][data-ubc-choosing] > .ubc-notes-bar + * { grid-row: 1; margin-block-start: var(--_ubc-bar) }
  ubc-notes[data-ubc-wide][data-ubc-choosing] > section[data-ubc-note] { grid-row: 2 }

  /* Safari knows only the name with -webkit-. */
  ubc-notes > button.ubc-notes-pick { -webkit-user-select: none; user-select: none; position: absolute; z-index: 6; grid-column: 1 / -1; box-shadow: 0 4px 16px rgb(0 0 0 / 0.3) }
  ubc-notes > button.ubc-notes-pick[data-ubc-fixed] { position: fixed; inset-inline: 1.25rem; margin-inline: auto }

  ubc-notes form[data-ubc-note] { box-sizing: border-box; max-inline-size: var(--ubc-prose-width, 68ch); padding: 0.75rem; border-radius: var(--ubc-radius); background: var(--ubc-color-surface); font-size: 1rem; line-height: 1.5 }
  ubc-notes form[data-ubc-note] ubc-writing > label { font-size: inherit }
  /* On a phone all of this has room in the panel. The field grows with its words. */
  ubc-notes form[data-ubc-note] textarea { min-block-size: 5rem; margin-block: 0.25rem 0.5rem }
  ubc-notes form[data-ubc-note] > button { inline-size: auto; min-block-size: var(--ubc-control-height, 3rem) }
  ubc-notes article form[data-ubc-note] { margin: 0.5rem 0 1.5rem }
  .ubc-notes-panel form[data-ubc-note] { padding: 0; background: none }
  .ubc-notes-write { margin-block-end: 1rem }
  .ubc-notes-write > p { margin: 0; font-weight: 700 }
  .ubc-notes-write > blockquote { margin: 0.25rem 0 0.75rem }
  .ubc-notes-write > div { display: flex; flex-wrap: wrap; gap: 0.5rem }
  .ubc-notes-write > div > p { margin: 0; flex: 1 0 100% }
  @media print { .ubc-notes-bar button, .ubc-notes-pick { display: none } }
`

/** The styles of the notes, of writing a note, and of all layouts. */
export const pageStyles =
  sharedStyles +
  writeStyles +
  Object.values(layouts)
    .map(({ styles }) => styles)
    .join('')

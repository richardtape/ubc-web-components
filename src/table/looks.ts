// The styles of ubc-table: its tools, and the box around the table. The table belongs to the page, so theme.css styles it, and the sort buttons in it.
// scripts/styles.ts makes a string small when its name ends in `Styles`.
import { quietButton } from '../quiet.ts'

/** All styles in the shadow root of a table. */
export const tableStyles = `
    :host { display: flex; flex-direction: column; position: relative; min-inline-size: 0; margin-block-end: var(--ubc-space-4) }
    .box { flex: 1 0 auto; display: flex; flex-direction: column; min-inline-size: 0 }
    .stacked + .empty { display: none }
    ::slotted(table) { flex: 1 0 auto }
    p { margin: 0 }
    .tools { display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem var(--ubc-space-4); margin-block-end: var(--ubc-space-3) }
    .field { flex: 0 1 20rem; min-inline-size: 0 }
    .tools.stacked .field { flex-basis: 100% }
    label { display: block; margin-block-end: var(--ubc-space-1); font-weight: 650 }
    input, select {
      display: block;
      inline-size: 100%;
      min-block-size: var(--ubc-control-height, 3rem);
      margin: 0;
      padding: var(--ubc-space-2) 0.75rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background-color: var(--ubc-control-background, var(--ubc-color-page));
      color: var(--ubc-color-text);
      font: inherit;
    }
    select {
      /* The arrow is the same as in theme.css. */
      appearance: none;
      padding-inline-end: 2.5rem;
      background-image: linear-gradient(45deg, transparent 50%, var(--ubc-color-text) 50%), linear-gradient(-45deg, transparent 50%, var(--ubc-color-text) 50%);
      background-position: right 1.25rem center, right 0.875rem center;
      background-repeat: no-repeat;
      background-size: 0.375rem 0.375rem;
      text-overflow: ellipsis;
    }
    select:dir(rtl) { background-position: left 0.875rem center, left 1.25rem center }
    .count, a { display: flex; align-items: center; min-block-size: var(--ubc-control-height, 3rem) }
    .count { color: var(--ubc-color-muted); font-variant-numeric: tabular-nums }
    a { margin-inline-start: auto; color: var(--ubc-color-action); text-underline-offset: 0.2em }
    a:hover { text-decoration-thickness: 2px }
    .none { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ubc-space-2) var(--ubc-space-3); padding-block: var(--ubc-space-3); overflow-wrap: anywhere }
    .none span { min-inline-size: 0 }
    ${quietButton}
    button:hover { border-color: var(--ubc-color-text) }
    .box.scrolls { overflow-x: auto; isolation: isolate }
    @media (forced-colors: active) { select { appearance: auto; background-image: none } }
    @media print { .field, a, button { display: none } }
`

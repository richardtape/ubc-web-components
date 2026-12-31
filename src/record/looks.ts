// The three looks of ubc-record by name, and the styles of all of them. scripts/styles.ts makes a string small when its name ends in `Styles`.
import { quietButton } from '../quiet.ts'
import { button, buttonStyles } from './button.ts'
import { fileStyles } from './file.ts'
import { line, lineStyles } from './line.ts'
import type { Look } from './look.ts'
import { takes, takesStyles } from './takes.ts'

/** What `layout` can be. */
export const looks: Record<string, Look> = { line, button, takes }

const sharedStyles = `
    :host { display: block; position: relative }
    ${quietButton}
    button:hover:enabled { border-color: var(--ubc-color-text) }
    button:disabled { opacity: 0.55; cursor: not-allowed }
    .on { border-color: var(--ubc-button-background, var(--ubc-color-action)); background: var(--ubc-button-background, var(--ubc-color-action)); color: var(--ubc-button-text, var(--ubc-color-on-action)) }
    .muted { color: var(--ubc-color-muted) }
    .limit { display: inline-block } /* it stays on one line */
    .face { margin-block-start: 0.25rem }
    .note { min-block-size: 1.5em; margin: 0.5rem 0 0 }
    .off .note { margin-block: 0.75rem; padding: 0.75rem 1rem; border-inline-start: 0.25rem solid var(--ubc-color-warn); background: var(--ubc-color-surface) }
    .meter, .player { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 0.875rem; min-inline-size: 0 }
    .meter { flex-basis: 14rem }
    .player { flex-basis: 15rem; max-inline-size: 34rem }
    .player button { min-inline-size: 5.75rem }
    .time { font-weight: 700; font-variant-numeric: tabular-nums }
    .time, .sign { flex: none; white-space: nowrap }
    /* Edges, and not backgrounds: forced colours keep an edge. */
    .sign::before { content: ""; display: inline-block; margin-inline-end: 0.5rem; border: 0.375rem solid var(--ubc-color-bad); border-radius: 50% }
    .bars { display: flex; flex: 1 1 3rem; max-inline-size: 17.5rem; justify-content: end; align-items: center; gap: 3px; min-inline-size: 0; block-size: 2.75rem; overflow: hidden }
    .bars i { flex: none; border-inline-start: 4px solid var(--ubc-color-action); border-radius: 2px; block-size: 8% }
    .track { flex: 1 1 3rem; border: 1px solid var(--ubc-color-control); border-radius: 1rem; background: var(--ubc-color-surface); overflow: hidden }
    .fill { display: block; inline-size: 0; border-block-start: 0.375rem solid var(--ubc-color-action) }
    h2 { margin: 1.5rem 0 0.75rem; font-size: var(--ubc-text-l); line-height: 1.15 }
    section p { margin: 0.75rem 0 0 }
    @media (prefers-reduced-motion: reduce) { .bars { display: none } }
`

/** The styles of ubc-record. */
export const recordStyles = sharedStyles + fileStyles + lineStyles + buttonStyles + takesStyles

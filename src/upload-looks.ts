// The styles of ubc-upload. Each layout has a constant of its own. scripts/styles.ts makes a string small when its name ends in `Styles`.
import { quietButton } from './quiet.ts'

/** What every layout has: the buttons, the words of a state, and the bar. */
const everyStyles = `
    :host { display: block; position: relative; container: ubc-upload / inline-size }
    /* The files of the app are in the one list here. An app's own rule for a list must not bring them back. */
    ::slotted(ul) { display: none !important }
    ${quietButton}
    button:hover:enabled { border-color: var(--ubc-color-text) }
    button:disabled { opacity: 0.55; cursor: not-allowed }
    .text {
      min-block-size: 2.75rem;
      padding: 0.25rem 0.5rem;
      border: 0;
      color: var(--ubc-color-action);
      font-weight: 650;
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
    .text[aria-disabled] { opacity: 0.55; cursor: progress }
    ul { margin: 0; padding: 0; list-style: none }
    .paper { display: none }
    .name { font-weight: var(--ubc-upload-name-weight, 650); overflow-wrap: anywhere }
    .state { font-variant-numeric: tabular-nums; overflow-wrap: anywhere }
    .state b { font-weight: inherit }
    [data-state="stored"] .state b { color: var(--ubc-color-good); font-weight: 650 }
    [data-state="stored"] .state span, .state .note { display: block }
    :is([data-state="refused"], [data-state="failed"]) .state { color: var(--ubc-color-bad) }
    :is([data-state="refused"], [data-state="failed"]) .state b { font-weight: 700 }
    .size { color: var(--ubc-color-muted); font-size: var(--ubc-text-s) }
    .acts { white-space: nowrap }
    .error { margin: 0.5rem 0 0; color: var(--ubc-color-bad); font-weight: 700 }
    .summary { margin: 0.75rem 0 0; color: var(--ubc-color-muted) }
    .summary.full { color: var(--ubc-color-text); font-weight: 650 }
    progress {
      appearance: none;
      display: block;
      inline-size: 100%;
      block-size: 0.5rem;
      border: 1px solid var(--ubc-color-control);
      border-radius: 1rem;
      background: var(--ubc-color-page);
      overflow: hidden;
    }
    ::-webkit-progress-bar { background: transparent }
    ::-webkit-progress-value { background: var(--ubc-color-action) }
    ::-moz-progress-bar { background: var(--ubc-color-action) }
    @media (forced-colors: active) {
      ::-webkit-progress-value { background: Highlight }
      ::-moz-progress-bar { background: Highlight }
    }
`

/** A button, and one line for each file. */
const listStyles = `
    :host(:state(list)) [part="choose"] { margin-block-start: 0.75rem }
    :host(:state(list)) [part="list"] { margin-block-start: 1rem; border-block-start: 1px solid var(--ubc-upload-line, var(--ubc-color-line)) }
    /* The state and the size are on one line. The words of a problem need all of it. */
    :host(:state(list)) [part="file"] {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-content: center;
      align-items: baseline;
      min-block-size: 4rem;
      padding-block: 0.625rem;
      border-block-end: 1px solid var(--ubc-upload-line, var(--ubc-color-line));
    }
    :host(:state(list)) .name { grid-column: 1 / 3 }
    :host(:state(list)) .state { grid-column: 1; margin-inline-end: 0.3em }
    :host(:state(list)) .state:has(span:not(:empty)) { grid-column: 1 / 3; margin-inline-end: 0 }
    :host(:state(list)) .acts { grid-area: 1 / 3 / span 2; align-self: center; margin-inline-start: 1rem }
    :host(:state(list)) [part="bar"] { grid-column: 1 / -1; margin-block: 0.375rem 0.25rem }
    @container (width < 30em) {
      :host(:state(list)) [part="choose"] { inline-size: 100% }
    }
    /* A small phone, or large words: the buttons go below the words. */
    @container (width < 18em) {
      :host(:state(list)) :is(.name, .state:has(span:not(:empty))) { grid-column: 1 / -1 }
      :host(:state(list)) .acts { grid-area: auto / 1 / auto / -1; margin-inline-start: -0.5rem; white-space: normal }
    }
`

export { everyStyles as everyLook, listStyles as list }

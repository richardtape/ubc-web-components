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
    /* The ring of the focus stays in the window too, when the page scrolls to it. */
    button, summary, li { scroll-margin-block: 0.75rem }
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
    .rows .paper { display: none }
    .name { font-weight: var(--ubc-upload-name-weight, 650); overflow-wrap: anywhere }
    .state { font-variant-numeric: tabular-nums; overflow-wrap: anywhere }
    .state b { font-weight: inherit }
    [data-state="stored"] .state b { color: var(--ubc-color-good); font-weight: 650 }
    [data-state="stored"] .state span, .state .note { display: block }
    :is([data-state="refused"], [data-state="failed"]) .state { color: var(--ubc-color-bad) }
    :is([data-state="refused"], [data-state="failed"]) .state b { font-weight: 700 }
    .size { color: var(--ubc-color-muted); font-size: var(--ubc-text-s) }
    /* On a phone, the button is as wide as the element. */
    @container (width < 30em) {
      [part="choose"] { inline-size: 100% }
    }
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
    /* A person holds files over it. */
    .over { outline: 3px dashed var(--ubc-color-action); outline-offset: 4px }
    /* The colours of the system for words are always clear. "Highlight" on its page is not. */
    @media (forced-colors: active) {
      progress { background: Canvas }
      ::-webkit-progress-value { background: CanvasText }
      ::-moz-progress-bar { background: CanvasText }
    }
`

/** One line for each file, in every layout but `sheets`. */
const rowStyles = `
    /* The state and the size are on one line. The words of a problem need all of it. */
    .rows [part="file"] {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-content: center;
      align-items: baseline;
      min-block-size: 4rem;
      padding-block: 0.625rem;
      border-block-end: 1px solid var(--ubc-upload-line, var(--ubc-color-line));
    }
    .rows .name { grid-column: 1 / 3 }
    .rows .state { grid-column: 1; margin-inline-end: 0.3em }
    .rows .state:has(span:not(:empty)) { grid-column: 1 / 3; margin-inline-end: 0 }
    .rows .acts { grid-area: 1 / 3 / span 2; align-self: center; margin-inline-start: 1rem; white-space: nowrap }
    .rows [part="bar"] { grid-column: 1 / -1; margin-block: 0.375rem 0.25rem }
    /* On a phone, two buttons leave too little room beside them. So they go below the words. */
    @container (width < 30em) {
      .rows [part="file"]:has(.again:not([hidden])) :is(.name, .state) { grid-column: 1 / -1 }
      .rows .acts:has(.again:not([hidden])) { grid-area: auto / 1 / auto / -1; margin-inline-start: -0.5rem; white-space: normal }
    }
    /* A small phone, or large words: one button goes below them too. */
    @container (width < 18em) {
      .rows :is(.name, .state:has(span:not(:empty))) { grid-column: 1 / -1 }
      .rows .acts { grid-area: auto / 1 / auto / -1; margin-inline-start: -0.5rem; white-space: normal }
    }
`

/** A button, and then the files. */
const listStyles = `
    .list .still [part="list"] { margin-block-start: 0 }
    .list [part="choose"] { margin-block-start: 0.75rem }
    .list [part="list"] { margin-block-start: 1rem; border-block-start: 1px solid var(--ubc-upload-line, var(--ubc-color-line)) }
`

/** A large place to drop files. Each file is a sheet of paper that fills. On a phone, the words are beside a small sheet. */
const sheetStyles = `
    .sheets [part="drop"] {
      margin-block-start: 0.75rem;
      padding: clamp(1rem, 3cqi, 1.75rem);
      border: 2px dashed var(--ubc-color-control);
      border-radius: calc(var(--ubc-radius) * 2);
      background: var(--ubc-color-surface);
    }
    /* A page that only shows files. */
    .sheets .still { border: 2px solid var(--ubc-color-line) }
    .sheets .empty { display: grid; place-content: center; justify-items: center; gap: 0.75rem; min-block-size: 22.5rem }
    :host([to]) .sheets .empty { min-block-size: 12rem }
    .none { margin: 0 0 0.5rem }
    .sheets .none { margin: 0; font-size: var(--ubc-text-l); font-weight: 700; text-align: center }
    .sheets [part="list"] { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(9.25rem, 100%), 1fr)); gap: 1.5rem 1.25rem }
    .sheets [part="list"]:not([hidden]) ~ [part="choose"] { margin-block-start: 1.25rem }
    .sheets [part="file"] { display: flex; flex-direction: column; align-items: flex-start; font-size: 0.9375rem; line-height: 1.35 }
    .sheets :is(.size, [part="bar"]) { display: none }
    .sheets .acts { margin-inline-start: -0.5rem }
    /* The edge is the colour of the whole sheet, and the paper lies on it. The corner is cut from both. */
    .paper {
      position: relative;
      flex: none;
      inline-size: 5.5rem;
      block-size: 7rem;
      margin-block-end: 0.625rem;
      background: var(--ubc-color-control);
      clip-path: polygon(0 0, 72% 0, 100% 22%, 100% 100%, 0 100%);
    }
    .paper * { position: absolute; inset: auto 2px 2px }
    .paper::before { content: ""; position: absolute; inset: 2px; background: var(--ubc-color-page); clip-path: inherit }
    .paper i { max-block-size: calc(100% - 4px); background: var(--ubc-color-action) }
    .paper b { inset: auto auto 0.5rem 0.5rem; padding: 0.0625rem 0.375rem; border-radius: 2px; background: var(--ubc-color-page); font-size: 0.875rem }
    [data-state="stored"] .paper { background: var(--ubc-color-good) }
    :is([data-state="refused"], [data-state="failed"]) .paper { background: var(--ubc-color-bad) }
    /* A line across it, so the colour is not the only sign. */
    :is([data-state="refused"], [data-state="failed"]) .paper::after { content: ""; position: absolute; inset: 45% 22% auto; border-block-start: 4px solid var(--ubc-color-bad) }
    @container (width < 30em) {
      .sheets .empty { min-block-size: 15rem }
      .sheets [part="list"] { grid-template-columns: minmax(0, 1fr); gap: 1rem }
      .sheets [part="file"] { display: grid; grid-template: auto auto 1fr / 3.5rem minmax(0, 1fr); column-gap: 0.875rem }
      .paper { grid-row: 1 / 4; inline-size: 3.5rem; block-size: 4.5rem; margin: 0 }
      .paper b { inset: auto auto 0.375rem 0.25rem; font-size: 0.75rem }
    }
    /* The browser takes the backgrounds away, so the sheet has a real edge. */
    @media (forced-colors: active) {
      .sheets .paper { border: 2px solid; clip-path: none }
      .paper i { background: CanvasText }
      .paper b { background: Canvas }
    }
`

/** One box: a sentence for all files, a bar with a part for each, the files with a problem, and the list on request. */
const lineStyles = `
    .line [part="drop"] { display: flex; flex-wrap: wrap; align-items: center; margin-block-start: 0.5rem; border: 2px solid var(--ubc-color-control); border-radius: var(--ubc-radius) }
    .line [part="drop"] > * { flex: 0 0 100%; min-inline-size: 0 }
    .line [part="summary"] { flex: 1 1 14rem; margin: 0; padding: 0.5rem 0 0.5rem 0.875rem; font-variant-numeric: tabular-nums; overflow-wrap: anywhere }
    [part="summary"] span span { unicode-bidi: plaintext }
    .done { color: var(--ubc-color-good); font-weight: 650 }
    .line [part="choose"] { flex: none; inline-size: auto; margin: 0.5rem 0.5rem 0.5rem 0.875rem }
    .line .error { margin: 0; padding: 0 0.875rem 0.75rem }
    .bars { display: flex; gap: 3px; padding: 0 0.875rem 0.75rem; overflow: hidden }
    .bars * { flex: 1; min-inline-size: 0; border-radius: 2px }
    .bars .not { border: 2px dashed var(--ubc-color-bad) }
    .trouble, details { border-block-start: 1px solid var(--ubc-color-line) }
    .trouble { display: grid; gap: 0.625rem; padding: 0.625rem 0.5rem 0.625rem 0.875rem }
    .trouble [part="file"] { min-block-size: 0; padding: 0 }
    summary { min-block-size: 2.75rem; padding: 0.625rem 0.875rem; color: var(--ubc-color-action); font-weight: 650; cursor: pointer }
    details [part="list"] { padding-inline: 0.875rem 0.5rem }
    .line [part="file"]:last-child, .trouble [part="file"] { border: 0 }
`

/** A place for each thing that the app asks for: its words, then its files, then its button. It changes the lines of `list`. */
const placesStyles = `
    .places [part="place"] { padding-block: 1.125rem; border-block-start: 2px solid var(--ubc-color-text) }
    .places [part="place"]:last-child { border-block-end: 2px solid var(--ubc-color-text) }
    .places [part="place"] > slot { display: block; margin-block-end: 0.5rem }
    .places [part="file"] { min-block-size: 0; padding-block: 0 0.5rem; border: 0 }
    .places [part="file"] + [part="file"] { border-block-start: 1px solid var(--ubc-upload-line, var(--ubc-color-line)); padding-block-start: 0.5rem }
    /* One file is stored, so there is no button. Its room stays, so the page does not move when the script comes or the button goes. */
    .places .kept { padding-block-end: var(--ubc-control-height, 3rem) }
    .places .none { color: var(--ubc-color-muted) }
    @container (width >= 40rem) {
      .places [part="place"] { display: grid; grid-template-columns: minmax(0, 15rem) minmax(0, 1fr); column-gap: 2rem }
      .places [part="place"] > slot { margin: 0 }
    }
`

const listLook = rowStyles + listStyles
export { everyStyles as everyLook, listLook as list, sheetStyles as sheets, lineStyles as line, placesStyles as places }

// The styles of ubc-speak: those of its tools, and those of the page around it. scripts/styles.ts makes a string small when its name ends in `Styles`.

/** The styles of ubc-speak. */
export const speakStyles = `
    :host { display: inline-flex; min-inline-size: 0; max-inline-size: 100% }
    :host(:state(listening)) { flex: 1 }
    .all { position: relative; display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 0.125rem 0.375rem; min-inline-size: 0 }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
      min-inline-size: 2.75rem;
      max-inline-size: 100%;
      min-block-size: 2.75rem;
      padding: 0.25rem 0.5rem;
      border: var(--ubc-control-edge-width, 2px) solid transparent; /* forced colours show it */
      border-radius: var(--_tool-radius, calc(var(--ubc-control-radius, var(--ubc-radius)) + 0.25rem));
      outline-offset: 1px;
      background: none;
      color: var(--ubc-color-text);
      font: inherit;
      font-weight: 650;
      line-height: 1.25;
      cursor: pointer;
    }
    @media (hover: hover) { button:hover { background: var(--ubc-color-surface) } }
    svg { flex: none; inline-size: 1.5rem; block-size: 1.5rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round }
    .listening .main { background: var(--ubc-color-bad); color: var(--ubc-color-page) }
    .listening .main:hover { border-color: var(--ubc-color-text) }
    .listening.line .main { background: var(--ubc-button-background, var(--ubc-color-action)); color: var(--ubc-button-text, var(--ubc-color-on-action)) }
    .working .main { background: none; font-weight: inherit; cursor: default }
    .listening .drop { margin-inline-end: auto }
    .listening.words .drop { margin-inline: auto 0 }
    .time { padding-inline: 0.25rem; font-weight: 650; font-variant-numeric: tabular-nums }
    .wave { display: flex; flex: 1 1 0; align-items: center; justify-content: end; gap: 3px; min-inline-size: 0; max-inline-size: 10.5rem; block-size: 1.75rem; overflow: hidden }
    .line .wave { max-inline-size: none }
    .tail { display: flex; flex: 1 1 0; justify-content: end; min-inline-size: 0; padding-inline: 0.5rem; overflow: hidden; line-height: 1.5; white-space: nowrap } /* long words are cut at their start */
    .tail::after { flex: 1 0 0; content: '' } /* a few words stand at the start */
    .wave i { flex: none; inline-size: 4px; block-size: 4px; min-block-size: 4px; border-radius: 2px; background: var(--ubc-color-action) }
    .spin { flex: none; inline-size: 1.25rem; block-size: 1.25rem; border: 3px solid var(--ubc-color-line); border-block-start-color: var(--ubc-color-action); border-radius: 50%; animation: turn 1s linear infinite }
    @keyframes turn { to { rotate: 360deg } }
    @media (prefers-reduced-motion: reduce) { .spin { animation: none } }
    @media (forced-colors: active) {
      .wave i { background: CanvasText }
      .spin { border-block-start-color: Highlight }
    }
`

/** While a person speaks, this element has the whole row. The styles of ubc-writing read these values. Its other tools go for that time. */
export const pageStyles = `
  ubc-writing:has(> ubc-speak:state(listening)) { --_writing-rest: none; --_writing-room: 1 1 0 }
  ubc-writing:has(> ubc-speak[slot="tools"]:state(listening)) { --_writing-end: none }
  ubc-writing:has(> ubc-speak[slot="tools-end"]:state(listening)) { --_writing-start: none }
  ubc-writing:has(> ubc-speak:state(listening)) > [slot^="tools"]:not(ubc-speak) { display: none !important }
  .ubc-spoken { scroll-margin-block-end: 0.5rem; overflow-wrap: anywhere }
  .ubc-spoken > span { margin-inline-end: 0.25rem }
  .ubc-spoken span span { unicode-bidi: isolate }
  .ubc-spoken button { min-block-size: 2.75rem; margin-block: 0; margin-inline: 0 0.5rem; padding: 0; border-color: transparent; background: none; color: var(--ubc-color-action); font-weight: 650; text-decoration: underline; text-underline-offset: 0.2em }
  .ubc-spoken button:hover { text-decoration-thickness: 2px }
  form:has(ubc-speak:state(locked)) button[aria-disabled="true"]:not([slot]) { opacity: 0.55; cursor: not-allowed } /* as a disabled button */
`

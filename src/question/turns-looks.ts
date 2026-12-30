// How the look "turns" looks: its styles, for a phone, a laptop and a projector.

export const styles = `
  ubc-question[data-look="turns"] {
    .ubc-face { container-type: inline-size; overflow-wrap: anywhere }
    .ubc-face * { min-inline-size: 0 }
    .ubc-hear { white-space: nowrap }
    .ubc-face small, .ubc-verb { font-size: max(min(24px, var(--ubc-stage-size, var(--ubc-text-m))), 0.875em) }
    .ubc-face small:not([data-mark], [data-answer]) { color: var(--ubc-color-muted); font-weight: 400 }

    /* What is answered. No boxes: a line between two, and a word that says what a press does. */
    .ubc-list { margin: 0; padding: 0; list-style: none }
    .ubc-list > li { max-inline-size: none; margin: 0 }
    .ubc-row, .ubc-rows > li {
      display: flex; align-items: baseline; gap: 0.25em 0.875em;
      inline-size: 100%; min-block-size: max(3rem, 2.6em); margin: 0; padding: 0.6em 0;
      border: 0; border-block-end: 1px solid var(--ubc-color-line); border-radius: 0;
      background: none; color: var(--ubc-color-text); font-weight: 400; line-height: 1.4; text-align: start;
    }
    .ubc-number { flex: none; min-inline-size: 2.4em; font-weight: 800; font-variant-numeric: tabular-nums; text-align: center }
    .ubc-words { flex: 1 }
    .ubc-given, ol .ubc-words, ol.ubc-rows span:not(.ubc-none) { font-weight: 650 }
    .ubc-verb { flex: none; margin-inline-start: auto; color: var(--ubc-color-action); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em }
    .ubc-row:hover .ubc-verb { text-decoration-thickness: 2px }
    .ubc-later .ubc-words { color: var(--ubc-color-muted) }
    &:has(.ubc-error) .ubc-later .ubc-verb { color: var(--ubc-color-bad) }
    .ubc-face svg { block-size: auto }
    li svg { inline-size: 3.5em }

    /* The closed view: a mark stands below its answer, and a wide page has the answer beside its line. */
    .ubc-rows > li { display: flow-root }
    ol.ubc-rows > li { padding-inline-start: 3.275em; .ubc-number { float: inline-start; margin-inline-start: -3.275em } }
    &:is([kind="order"], [kind="match"]) .ubc-rows > li > :is(span, .ubc-given) { display: block }

    /* One turn. Its choices look as those of ubc-choice. */
    .ubc-turn { scroll-margin-block: 1rem }
    .ubc-turn + .ubc-list { margin-block-start: 0.6em }
    .ubc-turn:not(:first-child, li) { padding-block-start: 1.25em }
    .ubc-ask { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 1em; margin: 0 0 0.6em; font-weight: 700; line-height: 1.3 }
    .ubc-picks { display: grid; gap: var(--ubc-choice-gap, 0.625rem) }
    .ubc-pick {
      position: relative; display: grid; align-content: center; min-block-size: max(3.5rem, 2.9em); margin: 0; padding-block: 0.75em;
      padding-inline: calc(var(--ubc-choice-padding, 1rem) + 2.2em) var(--ubc-choice-padding, 1rem);
      border: var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px)) solid var(--ubc-choice-edge, var(--ubc-control-edge, var(--ubc-color-control)));
      border-radius: var(--ubc-choice-radius, var(--ubc-control-radius, var(--ubc-radius)));
      background: var(--ubc-choice-background, var(--ubc-color-surface)); color: var(--ubc-color-text);
      font-weight: var(--ubc-choice-weight, 600); line-height: 1.35; text-align: start;
    }
    .ubc-pick::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: var(--ubc-choice-padding, 1rem); inline-size: 1.333em; block-size: 1.333em; margin-block: auto; border: 2px solid var(--ubc-color-control); border-radius: 50%; background: var(--ubc-color-page) }
    &:has(.ubc-error) .ubc-pick { border-color: var(--ubc-color-bad) }
    .ubc-pick:is([aria-pressed="true"], :active) {
      border-color: var(--ubc-choice-chosen-edge, var(--ubc-color-action)); background: var(--ubc-choice-chosen-background, var(--ubc-color-action)); color: var(--ubc-choice-chosen-text, var(--ubc-color-on-action));
      border-width: var(--ubc-choice-chosen-edge-width, var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))); font-weight: var(--ubc-choice-chosen-weight, var(--ubc-choice-weight, 600));
      small { color: inherit }
    }
    .ubc-pick[aria-pressed="true"]::before { border: 0.4em solid var(--ubc-choice-chosen-background, var(--ubc-color-action)); outline: 2px solid; outline-offset: -2px; background: currentColor }

    /* Match. A phone has the partners below the line. More room has them beside it. */
    &[kind="match"] {
      .ubc-row { flex-wrap: wrap }
      .ubc-words { flex-basis: 60% }
      .ubc-row .ubc-given { flex: 1 1 100%; order: 1 }
      .ubc-row:has(svg, img) { flex-wrap: nowrap; align-items: center; .ubc-words { flex: none } .ubc-given { flex: 1 1 auto; order: 0 } }
      li.ubc-turn { padding-block: 1em 1.25em; border-block-end: 1px solid var(--ubc-color-line) }
      li.ubc-turn:first-child { padding-block-start: 0 }
      .ubc-ask { flex-wrap: nowrap; font-size: 1.2em; small { flex: none; font-size: max(min(24px, var(--ubc-stage-size, var(--ubc-text-m))), 0.73em) } svg { inline-size: 5.5em } }
    }

    /* An empty blank has one width for every answer. */
    .ubc-sentence { margin: 0; font-size: 1.1em; line-height: 1.9 }
    .ubc-blank {
      min-inline-size: min(6em, 85%); max-inline-size: 85%; min-block-size: max(2.75rem, 2em); margin: 0.15em 0.1em; padding: 0.3em 0.6em; white-space: normal;
      border: 2px solid var(--ubc-color-control); background: var(--ubc-color-page); color: var(--ubc-color-text); line-height: 1.3; vertical-align: middle; scroll-margin-block: 1rem;
      &:is(span) { display: inline-block; border-color: var(--ubc-color-line); border-radius: var(--ubc-radius); text-align: center }
    }
    .ubc-glue { white-space: nowrap }
    .ubc-blank.ubc-small { min-inline-size: 2.75em }
    .ubc-empty { border-style: dashed; color: var(--ubc-color-muted); font-weight: 400 }
    .ubc-blank[aria-current] { border: 3px solid var(--ubc-color-action); background: var(--ubc-color-surface); color: var(--ubc-color-action) }
    .ubc-write { display: flex; gap: 0.625rem }
    .ubc-write input { flex: 1; inline-size: auto; max-inline-size: 16em; min-block-size: max(3.5rem, 2em); font-size: 1.2em; font-weight: 600 }
    .ubc-write input.ubc-small { max-inline-size: 4.5em; text-align: center }
    .ubc-write button { flex: none; margin: 0 }
    .ubc-tip { margin: 0.5em 0 0; color: var(--ubc-color-muted); font-size: 0.9em }

    /* A number, as large as the answer that it is. */
    &[kind="number"] p:where(:has(> input, > .ubc-given, > .ubc-none)) { margin: 0; font-size: 2em; font-weight: 700; line-height: 1.2 }
    &[kind="number"] p:has(> input) { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25em 0.4em }
    &[kind="number"] p:has(> input + input) { font-size: 1.667em }
    ::placeholder { font-weight: 400 }
    p > input { flex: 0 1 6em; min-inline-size: 0; min-block-size: max(3.5rem, 1.7em); padding: 0.15em 0.4em; font-weight: 700 }
    p > input:has(+ input) { flex: 1 1 8.5em; max-inline-size: 9.5em }
    p > input + input { flex-basis: 3.6em }
    .ubc-read { margin: 0.6em 0 0; color: var(--ubc-color-muted); &:empty { margin: 0 } }

    @container (width < 15rem) { /* a small phone with very large words */
      &[kind][kind] :is(.ubc-row, .ubc-ask, .ubc-write) { flex-wrap: wrap }
      .ubc-number { min-inline-size: 1.5em }
      .ubc-pick { padding-inline: 0.75em }
      .ubc-pick::before { display: none }
    }
    @container (width >= 34rem) {
      ul:is(.ubc-list, .ubc-rows) > li.ubc-turn, ul .ubc-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.9fr); column-gap: 1em }
      li.ubc-turn { align-items: start }
      ul .ubc-row > .ubc-given { padding-inline-end: 5em }
      ul .ubc-row > :is(.ubc-given, .ubc-verb) { grid-area: 1 / 2; justify-self: start }
      ul .ubc-row > .ubc-verb { justify-self: end }
      .ubc-pick:has(> small) { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 1em }
      ul .ubc-ask { flex-direction: column }
      &[kind="match"] .ubc-rows > li { padding-inline-start: 36%; > :first-child { float: inline-start; inline-size: 53%; margin-inline-start: -56.25% } }
      .ubc-short { grid-template-columns: repeat(auto-fit, minmax(min(100%, 8em), 1fr)) }
    }
  }
  /* A projector is wide and low. */
  ubc-stage ubc-question[data-look="turns"] {
    .ubc-row, .ubc-rows > li { min-block-size: 0; padding-block: 0.4em }
    .ubc-pick { min-block-size: 0; padding-block: 0.55em }
    .ubc-picks { gap: 0.4em }
    @container (width >= 60rem) {
      ul > li.ubc-turn:not(:has(.ubc-ask :is(svg, img))) { grid-template-columns: minmax(0, 1fr); .ubc-ask { flex-direction: row } }
      ul .ubc-picks { grid-template-columns: repeat(auto-fit, minmax(min(100%, 19em), 1fr)) }
      ul .ubc-turn:has(.ubc-ask :is(svg, img)) .ubc-picks { grid-template-columns: 1fr 1fr }
      .ubc-row svg { inline-size: 2.2em }
      &[kind="match"] .ubc-ask svg { inline-size: 4em }
    }
  }
  @media (forced-colors: active) { ubc-question[data-look="turns"] :is(.ubc-pick[aria-pressed="true"], .ubc-blank[aria-current]) { border: 4px solid Highlight } }
`

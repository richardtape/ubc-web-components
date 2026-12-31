// The styles of ubc-plot: the words around the picture, the marks in it, the layouts, a stage, and forced colours.
// scripts/styles.ts makes a string small when its name ends in `Styles`.
import { quietButton } from '../quiet.ts'

/** All styles in the shadow root of a plot. */
export const plotStyles = `
    :host { display: block; min-inline-size: 0; margin-block-end: var(--ubc-space-4); font-size: var(--ubc-stage-size, var(--ubc-text-m)); line-height: 1.5; overflow-wrap: anywhere }
    /* A container has no width of its own. In a row of other parts it asks for the second width. */
    .all { container-type: inline-size; contain-intrinsic-inline-size: min(30rem, 80vw); display: flex; flex-direction: column }
    p, ul, dl, dd { margin: 0; padding: 0 }
    .caption { margin-block-end: 0.5em }
    .caption, .x, .y, .none, dt, label { color: var(--ubc-color-muted) }
    .x, .y, .picture { font-size: 0.875em }
    .x { text-align: center }
    .key { display: flex; flex-wrap: wrap; gap: 0.25em 1.25em; margin-block-end: 0.5em; list-style: none; font-weight: 650 }
    .key li { display: flex; align-items: center; gap: 0.5em }
    .key svg { flex: none; inline-size: 2.125em; block-size: 1em }
    .key path { font-size: 14px } /* it is as large as the picture of 34 by 16 */

    /* The picture never changes the size of its box, or it would draw again and again. */
    .picture { position: relative; block-size: 21.4em }
    @container (width > 32.5em) { .picture { block-size: 28.5em } }
    .picture svg[role] { position: absolute; inset: 0; max-inline-size: 100%; direction: ltr }
    .probe { position: absolute; inline-size: 1em; block-size: var(--ubc-plot-point-size, 0.6em); visibility: hidden }
    .none { position: absolute; inset: 0; display: grid; place-content: center }
    text { fill: var(--ubc-color-muted) }
    .name, .count { fill: var(--ubc-color-text); font-weight: 700 }
    .name { paint-order: stroke; stroke: var(--ubc-color-page); stroke-width: 0.5em; stroke-linejoin: round } /* a line stops before the letters */
    .grid { stroke: var(--ubc-plot-grid, var(--ubc-color-line)) }
    .zero { stroke: var(--ubc-color-control) }
    .rule { stroke: var(--ubc-color-text) }
    .s1 { color: var(--ubc-plot-1, var(--ubc-color-action)) }
    .s2 { color: var(--ubc-plot-2, light-dark(#d4580a, #e76624)) }
    .s3 { color: var(--ubc-plot-3, light-dark(#00a088, #00a888)) }
    .s4 { color: var(--ubc-plot-4, light-dark(#8a3ffc, #c77dff)) }
    .bars { color: var(--ubc-plot-bar, var(--ubc-plot-1, var(--ubc-color-action))) }
    .mark, .bar { fill: currentColor }
    .line, .whisker, .box { fill: none; stroke: currentColor; stroke-width: 0.15em }
    .line { stroke-width: var(--ubc-plot-line-width, calc(1.5px + 0.07em)); stroke-linejoin: round }
    .clear .mark, .reader .line ~ .mark, .off :is(.mark, .bar) { fill-opacity: 0.45; stroke: currentColor; stroke-width: 0.11em } /* points that cover each other both show */
    .box { fill: color-mix(in oklab, currentColor 30%, var(--ubc-color-page)) }
    .middle { stroke: var(--ubc-color-text); stroke-width: 0.3em }
    /* In the reader the place has a full fill, and all else keeps its edge. */
    .off :is(.mark, .bar) { fill-opacity: 0.2 }
    .off .box { fill: var(--ubc-color-page) }
    .on .box { fill: currentColor }
    .on .middle { stroke: var(--ubc-color-page) }

    /* A small plot for each series, all on one scale. */
    .panels > .picture { display: grid; block-size: auto }
    .small { display: grid; gap: 1.25em 2em }
    .panel { display: flex; flex-direction: column; min-inline-size: 0; break-inside: avoid; color: var(--ubc-color-text) }
    .title { font-size: 1.285em; font-weight: 700 }
    .plot { position: relative; flex: 1 0 var(--high) }

    ${quietButton}
    .reader > .picture { block-size: 18.6em }
    @container (width > 32.5em) { .reader > .picture { block-size: 24.3em } }
    .read, dl { display: flex; flex-wrap: wrap; align-items: end; gap: 0.5em 1.75em }
    .read { min-block-size: 4.5em; margin-block-end: 0.75em }
    .now { min-inline-size: 4.5ch; font-size: 2.25em; font-weight: 800; line-height: 1.1 }
    dt { display: flex; align-items: center; gap: 0.375em }
    dt svg { flex: none; inline-size: 1.125em; block-size: 1em }
    dd { font-size: 1.375em; font-weight: 700; font-variant-numeric: tabular-nums }
    /* The longest words of all places hold the room. */
    .now, dd { display: grid }
    :is(.now, dd) > span, :is(.now, dd)::after { grid-area: 1 / 1 }
    :is(.now, dd)::after { content: attr(data-most); visibility: hidden }
    .slide { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75em; margin-block: 0.75em; direction: ltr } /* as the picture */
    .slide button { flex: none; min-inline-size: clamp(44px, 16cqi, 3rem); padding: 0; font-size: 1.375em }
    [aria-disabled="true"] { opacity: 0.55; cursor: not-allowed }
    @container (width < 20em) { label { order: -1; flex: 0 0 100% } }
    input { flex: 1; min-inline-size: 4em; min-block-size: max(44px, 2.75rem); margin: 0; accent-color: var(--ubc-color-action); cursor: pointer }

    .tip { position: absolute; z-index: 1; inline-size: max-content; max-inline-size: min(17rem, 90vw); padding: 0.5rem 0.75rem; border: 1px solid transparent; border-radius: var(--ubc-radius); background: var(--ubc-color-text); color: var(--ubc-color-page); line-height: 1.4 }
    .tip::before { content: ""; position: absolute; z-index: -1; inset: 0 -14px } /* the pointer can cross the space to the line */

    summary { display: flex; align-items: center; inline-size: fit-content; min-block-size: max(44px, 2.75rem); margin-block-start: 0.5em; color: var(--ubc-color-action); font-weight: 700; cursor: pointer }
    summary::-webkit-details-marker { display: none }
    summary::before { content: ""; inline-size: 0.4em; block-size: 0.6em; margin-inline-end: 0.6em; background: currentColor; clip-path: polygon(0 0, 100% 50%, 0 100%); forced-color-adjust: none }
    [open] > summary::before { rotate: 90deg }
    .numbers { overflow-x: auto }
    table { margin-block-end: 1em; border-collapse: collapse; overflow-wrap: normal; font-variant-numeric: tabular-nums }
    th, td { padding: 0.5em 0.75em; border-block-end: 1px solid var(--ubc-color-line); text-align: end }
    :first-child:is(th, td) { padding-inline-start: 0; text-align: start }

    /* The words stop at a size for the back row, and the picture gets the rest of the height. */
    :host(:state(stage)) { flex: 1 0 auto; display: flex; flex-direction: column; margin: 0; font-size: min(var(--ubc-stage-size, var(--ubc-text-m)), max(24px, 3.4vh)); line-height: 1.25 }
    :host(:state(stage)) :is(.all, .picture) { flex: 1 0 auto }
    :host(:state(stage)) .picture { block-size: auto; min-block-size: 11em }
    :host(:state(stage)) :is(.picture, .x, .y, .caption) { font-size: 1em }
    :host(:state(stage)) .caption { order: 1 }
    :host(:state(stage)) :is(.read, .slide) { min-block-size: 0; margin-block: 0.25em }

    @media (forced-colors: active) {
      .s1, .s2, .s3, .s4, .bars { color: CanvasText }
      .rule, .middle, .grid { stroke: CanvasText }
      .grid { stroke-dasharray: 1 3 }
      text, .name, .count { fill: CanvasText }
      .name { stroke: Canvas }
      .box, .off .box { fill: Canvas }
      .on .middle { stroke: Canvas }
    }
  `

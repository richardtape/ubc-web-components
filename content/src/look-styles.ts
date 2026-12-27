// The three looks of an equation. A look is a set of private values, and only the rules of `parts` read them. They inherit, also into
// a shadow root, so `look` on one equation and `data-formulas` around many use the same rules, and the nearest one wins.
//
// The sizes are in em of the words around the equation. So a number and its column grow on a projector, and are small in small words.

const lines = {
  areas: '"n eq"',
  columns: 'minmax(3.25em, max-content) minmax(4em, 1fr)',
  'columns-small': 'minmax(3em, max-content) minmax(4em, 1fr)',
  'columns-bare': 'minmax(3em, max-content) minmax(4em, 1fr)', // a small window, and no number
  'columns-wrong': 'minmax(3.25em, max-content) minmax(4em, 1fr)', // a message for wrong LaTeX, which starts at the left
  'columns-paper': 'minmax(3.25em, max-content) minmax(4em, 1fr)',
  size: '1.08em',
  'size-small': '1.08em',
  side: '0px',
  room: '0', // auto puts the box in the middle. The room before the maths is as wide as the one after it, so the maths is there too
  width: 'none',
  space: '0.85rem', // above and below
  ground: '0%', // how much there is of --ubc-color-surface
  padding: '0px',
  'padding-small': '0px',
  edge: '0px', // in forced colours, where a ground does not show
  'number-side': 'start',
  'number-width': '5em',
  'number-gap': '0px 0.25em',
  'number-gap-small': '0px 0.25em',
  'number-below': '0px',
  open: '""',
  close: '""',
  word: 'absolute',
  'word-clip': 'inset(50%)', // "Equation" is always there, and here only a screen reader finds it
}
type Look = Record<keyof typeof lines, string>

const textbook: Look = {
  // The two sides are equal, so the maths is in the middle. When it is wide, it takes the empty side first. There is always 1em before
  // the number, or 43.8 (2.3) looks like a product.
  ...lines,
  areas: '". eq n"',
  columns: 'minmax(0px, 1fr) minmax(4em, max-content) minmax(max-content, 1fr)',
  'columns-small': '0px minmax(4em, 1fr) minmax(2.75em, max-content)',
  'columns-bare': '0px minmax(4em, 1fr) 0px',
  'columns-wrong': '0px minmax(4em, 1fr) minmax(2.75em, max-content)',
  'columns-paper': 'minmax(0px, 1fr) max-content minmax(max-content, 1fr)', // with no script, wide maths goes over the edge there, and not over its number
  size: '1.2em',
  'size-small': '1.1em',
  side: 'auto',
  room: '0.75',
  width: '42.5rem',
  space: '1.75rem',
  'number-side': 'end',
  'number-gap': '1em 0px',
  'number-gap-small': '0.25em 0px',
  open: '"("',
  close: '")"',
}

const board: Look = {
  ...lines,
  areas: '"n" "eq"',
  columns: 'minmax(4em, 1fr)',
  'columns-small': 'minmax(4em, 1fr)',
  'columns-bare': 'minmax(4em, 1fr)',
  'columns-wrong': 'minmax(4em, 1fr)',
  'columns-paper': 'minmax(4em, 1fr)',
  size: '1.5em',
  'size-small': '1.3em',
  width: '48rem',
  space: '1.75rem',
  ground: '100%',
  padding: '1.1em 1.5em 1.25em',
  'padding-small': '1em',
  edge: '1px',
  'number-width': 'none',
  'number-gap': '0px',
  'number-gap-small': '0px',
  'number-below': '0.25em',
  word: 'static',
  'word-clip': 'none',
}

const each = Object.entries({ lines, textbook, board }).map(
  ([name, look]) =>
    [
      name,
      Object.entries(look)
        .map(([part, value]) => `--_formula-${part}: ${value}`)
        .join('; '),
    ] as const,
)
/** Reads a value of the look. With no look anywhere, it is `lines`. */
const of = (part: keyof Look) => `var(--_formula-${part}, ${lines[part]})`
/** On a stage it is larger. Maths that is too wide there gets a size in px from fit.ts, and on paper from more.ts. */
const size = (small: '' | '-small') =>
  `min((var(--ubc-formula-size, ${of(`size${small}`)})) * var(--_formula-scale, 1), var(--_formula-fit, 9999px))`
/** The words on the ground of a look. With no ground they have the colour around them. */
const words = `color-mix(in oklab, var(--ubc-color-text, currentColor) ${of('ground')}, currentColor)`
/** Any colour that nothing shows through: a mask looks only at that. */
const solid = 'CanvasText'

export const lookStyles: { host: string; parts: string; page: string } = {
  // `~=` finds "Board " too.
  // The colour of the words comes with the ground. It is on the element, so a rule of an app for the element wins.
  host: `
    :host([block]:not([block="false" i], [block="0"])) {
      display: block; margin-block: var(--_formula-around, ${of('space')});
      color: ${words};
    }
    ${each.map(([name, values]) => `:host([look~="${name}" i]) { ${values} }`).join('\n    ')}
  `,

  // The column of the maths is never under 4em. With 0 as the least, a table or a flex row could make the maths 0 px wide.
  parts: `
    .ubc-line math { font-size: 1em }
    .ubc-equation {
      box-sizing: border-box; position: relative; display: grid; align-items: center;
      grid-template-areas: ${of('areas')}; grid-template-columns: ${of('columns')};
      max-inline-size: var(--_formula-most, ${of('width')}); padding: ${of('padding')};
      border-radius: var(--ubc-radius, 0.25rem);
      background: var(--ubc-formula-ground, color-mix(in oklab, var(--ubc-color-surface, transparent) ${of('ground')}, transparent));
    }
    /* With no ground of its own, the number has the colour of the words around it, which can be any. */
    .ubc-number {
      box-sizing: content-box; grid-area: n; justify-self: ${of('number-side')}; max-inline-size: ${of('number-width')};
      margin-block-end: ${of('number-below')}; padding-inline: ${of('number-gap')};
      color: color-mix(in oklab, var(--ubc-color-muted, currentColor) ${of('ground')}, currentColor); font-variant-numeric: tabular-nums; line-height: 1.25; overflow-wrap: anywhere; unicode-bidi: plaintext;
    }
    .ubc-number::before { content: ${of('open')} / "" }
    .ubc-number::after { content: ${of('close')} / "" }
    .ubc-word { position: ${of('word')}; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: ${of('word-clip')}; white-space: pre }
    .ubc-equation > .ubc-scroll {
      grid-area: eq; justify-self: start; box-sizing: border-box; margin-inline: ${of('side')}; overflow: auto hidden; direction: ltr;
      display: flex;
    }
    /* The room before the maths. It goes away first, when there is little. */
    .ubc-equation > .ubc-scroll::before { content: ""; flex: 0 1 auto; inline-size: calc(${of('room')} * ${size('')}) }
    /* Firefox and Safari draw a sum with limits, a long arrow or a wide accent up to 0.62em wider than they say. So a line has room at its end. */
    .ubc-line { display: block; flex: none; inline-size: max-content; padding: 0.35em 0.75em 0.35em 0; font-size: ${size('')} }
    .ubc-equation > .ubc-problem { grid-area: eq; min-inline-size: 0; text-align: start }
    @media (width >= 40rem) { .ubc-equation:has(> .ubc-problem) { grid-template-columns: ${of('columns-wrong')} } }
    @media (width < 40rem) {
      .ubc-equation { grid-template-columns: ${of('columns-small')}; padding: ${of('padding-small')} }
      .ubc-equation:not(:has(> .ubc-number)) { grid-template-columns: ${of('columns-bare')} }
      .ubc-number { padding-inline: ${of('number-gap-small')} }
      .ubc-equation > .ubc-scroll::before { inline-size: calc(${of('room')} * ${size('-small')}) }
      .ubc-line { font-size: ${size('-small')} }
    }

    /* The side that hides more fades. The box is always from left to right, as maths is, so its start is the left. */
    .ubc-equation > .ubc-scroll[data-more] {
      --_formula-fade: min(2.5rem, 25%);
      mask-image: linear-gradient(to right, transparent, ${solid} var(--_formula-start, 0px), ${solid} calc(100% - var(--_formula-end, 0px)), transparent);
    }
    .ubc-equation > :is([data-more="start"], [data-more="both"]) { --_formula-start: var(--_formula-fade) }
    .ubc-equation > :is([data-more="end"], [data-more="both"]) { --_formula-end: var(--_formula-fade) }

    /* A mask would cut the ring, so the ring is around all of the equation. */
    .ubc-equation > .ubc-scroll:focus-visible { outline: none }
    .ubc-equation:has(> .ubc-scroll:focus-visible) { outline: 3px solid var(--ubc-color-focus, currentColor); outline-offset: 3px }
    @media (forced-colors: active) {
      .ubc-equation { border: ${of('edge')} solid CanvasText }
    }
    /* A fade is a change of colour, so in forced colours a line stands at the side that hides more. It is over the box and not in it: a
       browser puts a ground behind words there, and that would cut a line under the maths. A box that scrolls is as wide as its column. */
    @media screen and (forced-colors: active) {
      .ubc-equation > .ubc-scroll[data-more] { mask-image: none }
      .ubc-equation:has(> .ubc-scroll)::after { content: ""; grid-area: eq; align-self: stretch; position: relative; pointer-events: none; border: 0 solid CanvasText }
      .ubc-equation:has(> :is([data-more="start"], [data-more="both"]))::after { border-left-width: 3px }
      .ubc-equation:has(> :is([data-more="end"], [data-more="both"]))::after { border-right-width: 3px }
    }
    /* Paper cannot scroll. more.ts makes wide maths smaller there, and with no script it goes over the edge. Its own line is the wall then. */
    @media print {
      .ubc-equation:has(> .ubc-scroll) { grid-template-columns: ${of('columns-paper')} }
      .ubc-equation > .ubc-scroll:is(*, [data-more]) { overflow: visible; mask-image: none }
      .ubc-equation > .ubc-scroll > .ubc-line { --_formula-fit: var(--_formula-paper, 9999px); clip-path: inset(0) }
    }
  `,

  // Before the script runs, content.css gives an element with a drawing the colour around it. The last rule is stronger, for the ground of `board`.
  page: `
    ${each.map(([name, values]) => `[data-formulas~="${name}" i] { ${values} }`).join('\n    ')}
    /* In a small window ubc-stage shows its page as on a phone, so its maths is not larger there. These are the sizes of stage.ts. */
    ubc-stage { --_formula-scale: 1; --_formula-most: none }
    @media (width >= 48rem) and (height >= 30rem) { ubc-stage { --_formula-scale: 1.75 } }
    :where(ubc-stage) > [slot="aside"] { --_formula-scale: 1; --_formula-around: 0px } /* a line at the bottom, and the stage gives it little height */
    ubc-formula[block]:not([block="false" i], [block="0"]):not(:defined):has(*) { color: ${words} }
  `,
}

// The three looks of an equation. A look is a set of private values, and only the rules of `parts` read them. They inherit, also into
// a shadow root, so `look` on one equation and `data-formulas` around many use the same rules, and the nearest one wins.
//
// The sizes are in em of the words around the equation. So a number and its column grow on a projector, and are small in small words.

const lines = {
  areas: '"n eq ."', before: '3.25em', 'before-small': '3em', after: '0px', 'after-small': '0px', // the columns beside the maths
  size: '1.08em', 'size-small': '1.08em',
  least: '1', // on a projector, how much of its size the maths keeps when the words are at their smallest
  side: '0px', // auto puts the maths in the middle
  width: 'none',
  space: '0.85rem', // above and below
  ground: '0%', // how much there is of --ubc-color-surface
  padding: '0px', 'padding-small': '0px',
  edge: '0px', // in forced colours, where a ground does not show
  'number-side': 'start', 'number-width': '5em', 'number-gap': '0px 0.25em', 'number-below': '0px',
  open: '""', close: '""',
  word: 'absolute', 'word-clip': 'inset(50%)', // "Equation" is always there, and here only a screen reader finds it
  problem: 'eq', // the column where a message starts
}
type Look = Record<keyof typeof lines, string>

const textbook: Look = {
  ...lines, areas: '". eq n"', before: '4em', 'before-small': '0px', after: '4em', 'after-small': '2.75em', size: '1.2em', 'size-small': '1.1em', least: '0.9',
  side: 'auto', width: '42.5rem', space: '1.75rem', 'number-side': 'end', 'number-gap': '0.25em 0px', open: '"("', close: '")"', problem: '1',
}

const board: Look = {
  ...lines, areas: '". n ." ". eq ."', before: '0px', 'before-small': '0px', size: '1.5em', 'size-small': '1.3em', least: '0.72', width: '48rem', space: '1.75rem',
  ground: '100%', padding: '1.1em 1.5em 1.25em', 'padding-small': '1em', edge: '1px',
  'number-width': 'none', 'number-gap': '0px', 'number-below': '0.25em', word: 'static', 'word-clip': 'none',
}

const each = Object.entries({ lines, textbook, board }).map(([name, look]) =>
  [name, Object.entries(look).map(([part, value]) => `--_formula-${part}: ${value}`).join('; ')] as const)
/** Reads a value of the look. With no look anywhere, it is `lines`. */
const of = (part: keyof Look) => `var(--_formula-${part}, ${lines[part]})`
const columns = (small: '' | '-small') =>
  `minmax(${of(`before${small}`)}, max-content) minmax(4em, 1fr) minmax(${of(`after${small}`)}, max-content)`
const size = (small: '' | '-small') => `var(--ubc-formula-size, ${of(`size${small}`)})`
// The smallest words of ubc-stage are 24 px. There the maths is `least` times its size. For each px more of the words it grows 8 px, up to
// the scale. So wide maths gets the room first, and the words grow when it is large. Outside a stage, `free` is so long that only the scale counts.
const grown = `min(1em * var(--_formula-scale, 1), 24px * ${of('least')} + 8 * (1em - 24px) + var(--_formula-free, 9999px))`
/** Any colour that nothing shows through: a mask looks only at that. */
const solid = 'CanvasText'

export const lookStyles: { host: string; parts: string; page: string } = {
  // `~=` finds "Board " too.
  // The colour of the words comes with the ground. It is on the element, so a rule of an app for the element wins.
  host: `
    :host([block]:not([block="false" i], [block="0"])) { 
      display: block; margin-block: ${of('space')};
      color: color-mix(in oklab, var(--ubc-color-text, currentColor) ${of('ground')}, currentColor);
    }
    ${each.map(([name, values]) => `:host([look~="${name}" i]) { ${values} }`).join('\n    ')}
  `,

  // The column of the maths is never under 4em. With 0 as the least, a table or a flex row could make the maths 0 px wide.
  parts: `
    math { color: inherit; font-size: 1.08em }
    .ubc-line math { font-size: ${size('')} }
    .ubc-equation {
      box-sizing: border-box; position: relative; display: grid; align-items: center;
      grid-template-areas: ${of('areas')}; grid-template-columns: ${columns('')};
      max-inline-size: var(--_formula-most, ${of('width')}); padding: ${of('padding')};
      border-radius: var(--ubc-radius, 0.25rem);
      background: var(--ubc-formula-ground, color-mix(in oklab, var(--ubc-color-surface, transparent) ${of('ground')}, transparent));
    }
    /* With no ground of its own, the number is a quieter form of the words around it: they can have any colour. */
    .ubc-number {
      grid-area: n; justify-self: ${of('number-side')}; max-inline-size: ${of('number-width')};
      margin-block-end: ${of('number-below')}; padding-inline: ${of('number-gap')};
      color: color-mix(in oklab, var(--ubc-color-muted, currentColor) ${of('ground')}, color-mix(in oklab, currentColor 78%, transparent)); font-variant-numeric: tabular-nums; line-height: 1.25; overflow-wrap: anywhere; unicode-bidi: plaintext;
    }
    .ubc-number::before { content: ${of('open')} / "" }
    .ubc-number::after { content: ${of('close')} / "" }
    .ubc-word { position: ${of('word')}; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: ${of('word-clip')}; white-space: pre }
    .ubc-equation > .ubc-scroll {
      grid-area: eq; justify-self: start; box-sizing: border-box; margin-inline: ${of('side')}; overflow: auto hidden; direction: ltr;
      display: flex; flex-wrap: wrap; row-gap: var(--_formula-gap, 0px);
    }
    .ubc-equation > .ubc-scroll::before { content: "" } /* see ubc-stage below */
    .ubc-line { display: block; flex: none; inline-size: max-content; padding-block: 0.45em; font-size: ${grown} }
    .ubc-equation > .ubc-problem { grid-area: eq; grid-column-start: ${of('problem')}; min-inline-size: 0; text-align: start }
    @media (width < 40rem) {
      .ubc-equation { grid-template-columns: ${columns('-small')}; padding: ${of('padding-small')} }
      .ubc-equation:not(:has(> .ubc-number)) { --_formula-after-small: 0px }
      .ubc-line math { font-size: ${size('-small')} }
    }

    /* The side that hides more fades. The box is always from left to right, as maths is, so its start is the left. */
    .ubc-equation > [data-more] {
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
    @media print, (forced-colors: active) { .ubc-equation > [data-more] { mask-image: none } }
  `,

  // Nobody scrolls an equation on a projector, so the stage must find a size where the maths fits. But it only sees what is too tall, or
  // what is outside its box, and this box hides its sides. So the box has an empty part before the maths. Maths that is wider than the
  // box goes below it, and the gap between the two is very tall: the stage takes a smaller size. With the smallest words there is no gap,
  // and maths that is still too wide scrolls in its box. The two limits are those of a small window in the styles of ubc-stage.
  page: `
    ${each.map(([name, values]) => `[data-formulas~="${name}" i] { ${values} }`).join('\n    ')}
    ubc-stage { --_formula-scale: 1.75; --_formula-most: none }
    @media (width >= 48rem) and (height >= 30rem) { ubc-stage { --_formula-free: 0px; --_formula-gap: max(0px, (1em - 24.5px) * 9999) } }
  `,
}

// The three looks of a molecule, on the HTML that draw.ts and molecule.ts make. A look is a set of private values, and only the rules
// below read them. They inherit, also into a shadow root, so `look` on one molecule and `data-molecules` around many use the same rules,
// and the nearest one wins.
//
// 1em of `.ubc-mol-pic` is the length of one bond. In the drawing itself, a bond is 24 units long and a letter is 14 units high.
import type { Block } from './styles.ts'

const figure = {
  size: '1.7rem', // the length of a bond
  line: '1.25px',
  weight: '400',
  letters: '1', // in units of the drawing
  tint: '0%', // how much a mark has the colour of --ubc-color-warn. With 0% it is a bare band with an edge
  flow: 'column nowrap',
  align: 'stretch',
  justify: 'flex-start',
  gap: '0.75rem',
  picture: 'none',
  words: 'none',
  'words-most': 'none', // the drawing and the words beside it, as flex
  middle: '0px', // auto puts the drawing in the middle
  space: '0px', // above and below the drawing
  around: '1.75rem', // above and below all of it
  ground: '0%', // how much there is of --ubc-color-surface
  padding: '0px',
  edge: '0px',
  side: 'block',
  'side-edge': '0px',
  'side-space': '0px',
  radius: '0',
  outline: '0px', // corners, as a part of --ubc-radius, and an edge in forced colours, where a ground does not show
  text: 'start',
  'text-side': '0px',
  'name-order': '0',
  'name-size': '1em',
  'name-weight': '700',
  'name-line': 'inherit',
  sum: 'inline',
  'sum-size': '1em',
  'sum-space': '0px',
  'describe-space': '0px',
  'list-size': '1em',
  'list-line': 'inherit',
  'list-edge': '0px',
  'list-space': '0px',
  open: '0', // 1 opens a short list. The element reads it
  // The same on a stage
  'stage-flow': 'row nowrap',
  'stage-justify': 'flex-start',
  'stage-edge': '0px',
  'stage-space': '0px',
  'stage-padding': '0px',
}
type Look = Record<keyof typeof figure, string>

const board: Look = {
  ...figure,
  size: '2.5rem',
  line: '2px',
  weight: '700',
  letters: '1.06',
  tint: '100%',
  gap: '0px',
  middle: 'auto',
  space: '1rem',
  ground: '100%',
  padding: '1.5rem',
  side: 'contents',
  radius: '1',
  outline: '1px',
  text: 'center',
  'text-side': 'auto',
  'name-order': '-1',
  'name-size': 'var(--ubc-text-l, 1.375rem)',
  'name-weight': '800',
  'list-edge': '1px',
  'list-space': '0.75rem',
  'stage-flow': 'row-reverse nowrap',
  'stage-justify': 'center',
  'stage-padding': '0px 3vw',
}

const beside: Look = {
  ...figure,
  size: '1.9rem',
  line: '1.6px',
  weight: '600',
  tint: '100%',
  flow: 'row wrap',
  align: 'flex-start',
  gap: '1.25rem 2rem',
  picture: '1 1 17rem',
  words: '1.15 1 17rem',
  middle: 'auto',
  padding: '1.25rem 0px',
  edge: '2px',
  'name-size': 'var(--ubc-text-l, 1.375rem)',
  'name-line': '1.2',
  sum: 'block',
  'sum-size': 'var(--ubc-text-m, 1rem)',
  'sum-space': '0.25rem',
  'describe-space': '0.5rem',
  'list-size': 'var(--ubc-text-s, 0.875rem)',
  'list-line': '1.45',
  open: '1',
  'stage-justify': 'center',
  'stage-edge': '3px',
  'stage-space': '3vw',
}

/** The same for the answers of a ubc-choice that are molecules. `initial` means that the answer has the look of all other answers. */
const pair = {
  size: '1.7rem',
  'size-small': '1.36rem', // the length of a bond, and in a small window
  most: 'initial', // the width of the question
  column: 'calc((100% - 0.625rem) / 2 - 0.1px)',
  gap: '0.625rem', // the least width of an answer. Two in a row
  least: '9rem',
  above: '2rem',
  below: '2rem',
  before: '2.375rem', // the height, and the space above, below, and for the circle
  clear: '0.75rem + 1.4em', // the letter, on a stage
  place: 'block',
  letter: 'absolute',
  'letter-side': 'end', // in one answer
  picture: 'none',
  words: 'none',
  align: 'stretch',
  middle: '0px', // in the molecule
  circle: '0px',
  'circle-end': '0px',
  'circle-side': 'auto', // where it stands: in the middle
  ground: '100%', // how much there is of the background of an answer
  fill: '100%', // how much there is of the colour of a chosen one
  ink: 'currentColor',
  hollow: 'none',
  dashes: '6 4', // on that, a drawing has one colour, and a mark is only a ring in dashes
  text: 'start', // an answer in words
  edge: 'initial',
  'chosen-edge': 'initial',
  radius: 'initial',
}
type Answers = Record<keyof typeof pair, string>

const four = (): Answers => ({
  ...pair,
  size: '2.125rem',
  'size-small': '2rem',
  most: 'none',
  gap: '0.75rem',
  // Four in a row when the question is 38rem wide or more, and two when it is not
  column: 'clamp((100% - 2.25rem) / 4 - 0.1px, (38rem - 100%) * 999, (100% - 0.75rem) / 2 - 0.1px)',
  least: '12rem',
  above: '3rem',
  below: '1rem',
  before: '0rem',
  middle: 'auto',
  circle: '0.85rem',
  'circle-end': 'auto',
  'circle-side': '0px',
  ground: '0%',
  fill: '0%',
  ink: 'initial',
  hollow: 'initial',
  dashes: 'initial',
  text: 'center',
  'chosen-edge': '5px',
})

const rows = (): Answers => ({
  ...pair,
  size: '1.9rem',
  'size-small': '1.9rem',
  column: '100%',
  gap: '0px',
  least: '6.5rem',
  above: '1rem',
  below: '1rem',
  clear: '0rem',
  place: 'grid',
  letter: 'static',
  'letter-side': 'start',
  picture: '0 1 auto',
  words: '1 1 8rem',
  align: 'center',
  ground: '0%',
  edge: '0 0 1px 0',
  'chosen-edge': '0 0 1px 0',
  radius: '0px',
})

const write = (set: Record<string, string>, prefix = '') =>
  Object.entries(set)
    .map(([part, value]) => `--_ubc-mol-${prefix}${part}: ${value}`)
    .join('; ')
const each = Object.entries({ figure, board, beside }).map(([name, look]) => ({ name, look: write(look) }))

/** What no place changes. */
const fixed: (keyof Look)[] = [
  'line',
  'weight',
  'letters',
  'tint',
  'name-order',
  'name-weight',
  'name-line',
  'sum',
  'sum-space',
  'describe-space',
  'list-size',
  'list-line',
  'list-edge',
  'list-space',
  'open',
]
/** Reads a value of the look. A place, such as a label or a stage, can write its own value over it. With no look anywhere, it is `figure`. */
const of = (part: keyof Look) => {
  const value = `var(--_ubc-mol-${part}, ${figure[part]})`
  return fixed.includes(part) ? value : `var(--_ubc-mol-in-${part}, ${value})`
}
/** Reads a value for an answer. With no look anywhere, and with `initial`, it is `other`. */
const answer = (part: keyof Answers, other = pair[part]) => `var(--_ubc-mol-answer-${part}, ${other})`

/** The least length of a bond. A letter is then 12px high. The letters of `stereo` are smaller, so a drawing with them has its own. */
const least = 'var(--_ubc-mol-least, max(20.6px, 1.2875rem))'
/** The ground of a mark: the hue of --ubc-color-warn, and quiet enough for letters on it. */
const warn = 'var(--ubc-color-warn, currentColor)'
const tint = `light-dark(oklch(from ${warn} 0.94 0.07 calc(h + 28)), oklch(from ${warn} 0.4 0.075 h))`
const page = 'var(--ubc-color-page, Canvas)'
const chosen = 'var(--ubc-choice-chosen-background, var(--ubc-color-action, Highlight))'
/** On a chosen answer the drawing has one colour, whatever its own colours are. */
const ink = (color: string) => `var(--_ubc-mol-ink, ${color})`
/** Where the ring of a mark has the colour of the bonds, dashes say that it is no bond. A dashed bond has short lines side by side, and these stand one behind the other. */
const dashes = '6 4'
const line = ink('var(--ubc-molecule-line, currentColor)')
/** Any other element than carbon, by the name of its colour. The letter is always there, so the colour says nothing new. */
const elements = { bad: ['O'], action: ['N'], warn: ['S', 'P'], good: ['F', 'Cl', 'Br', 'I'] }

const drawing = `
    .ubc-mol-pic {
      direction: ltr; /* or each letter starts at its other side, and leaves its atom */
      margin-inline: ${of('middle')}; font-family: Arial, Helvetica, "Liberation Sans", sans-serif; letter-spacing: normal; word-spacing: normal;
      font-size: max(${least}, var(--ubc-molecule-size, ${of('size')})); stroke-linecap: round; stroke-linejoin: round;
    }
    .ubc-mol-lines { stroke: ${line}; stroke-width: var(--ubc-molecule-line-width, ${of('line')}) }
    .ubc-mol-lines :is(polygon, circle) { fill: ${line} }
    .ubc-mol-lines circle { stroke: none }
    .ubc-mol-letters text { fill: ${ink('var(--ubc-molecule-label, currentColor)')}; font-weight: ${of('weight')}; transform-box: fill-box; transform-origin: center; scale: ${of('letters')} }
    .ubc-mol-letters .ubc-mol-stereo { font-weight: 400; scale: none }
    ${Object.entries(elements)
      .map(
        ([color, names]) =>
          `.ubc-mol-letters :is(${names.map((name) => `.ubc-mol-${name}`).join(', ')}) { fill: ${ink(`var(--ubc-color-${color}, currentColor)`)} }`,
      )
      .join('\n    ')}
    /* A mark is one closed line around the band, and its ground is what is in that line. So there is no second line inside a ring of atoms,
       where it looks like bonds. Nothing shows the two wide lines, edge and mark, so molecule.ts can leave them out. */
    .ubc-mol-edge, .ubc-mol-mark { display: none }
    .ubc-mol-ring {
      fill: var(--_ubc-mol-hollow, var(--ubc-molecule-mark, color-mix(in oklab, ${tint} ${of('tint')}, ${page}))); stroke-dasharray: var(--_ubc-mol-dashes, none); stroke-linecap: butt;
      stroke: ${ink(`var(--ubc-molecule-mark-edge, color-mix(in oklab, ${warn} ${of('tint')}, var(--ubc-color-control, currentColor)))`)};
    }

    /* A drawing that is too wide shrinks, until its letters are 12px high. Then it scrolls. The width of the drawing in bonds is in its own
       attribute, such as width="8.17em". Above 28 bonds it has the least size from the start. */
    .ubc-drawing:has(.ubc-mol-stereo) { --_ubc-mol-least: max(26.2px, 1.6375rem) }
    .ubc-scroll > .ubc-drawing { inline-size: auto; min-inline-size: var(--_ubc-mol-in-room, calc(var(--_ubc-mol-bonds, 0) * ${least})) }
    .ubc-drawing .ubc-mol-pic, .ubc-scroll .ubc-drawing .ubc-mol-pic { max-inline-size: var(--_ubc-mol-in-most, max(100%, var(--_ubc-mol-bonds, 0) * ${least})) }
    /* An answer asks for the width of letters of 12px, and takes less when there is no more. This box has no height. */
    .ubc-drawing::before { content: ""; display: block; block-size: 0; inline-size: calc(var(--_ubc-mol-in-wish, 0) * var(--_ubc-mol-bonds, 28) * ${least}); max-inline-size: 100% }
    ${Array.from({ length: 28 }, (_, n) => `.ubc-drawing:has(> [width^="${n}."], > [width="${n + 1}em"]) { --_ubc-mol-bonds: ${n + 1} }`).join('\n    ')}
    .ubc-scroll > .ubc-drawing:has(> .ubc-mol-very-wide) { min-inline-size: var(--_ubc-mol-in-room, max-content) }
    .ubc-drawing .ubc-mol-very-wide, .ubc-scroll .ubc-drawing .ubc-mol-very-wide { font-size: var(--_ubc-mol-in-wide, ${least}); max-inline-size: var(--_ubc-mol-in-most, none) }
`

export const moleculeStyles: Block = {
  // `~=` finds "Board " too. The colour of the words comes with the ground.
  host: `
    :host { min-inline-size: 0; margin-block: ${of('around')}; color: color-mix(in oklab, var(--ubc-color-text, currentColor) ${of('ground')}, currentColor) }
    ${each.map(({ name, look }) => `:host([look~="${name}" i]) { ${look} }`).join('\n    ')}
  `,

  parts: `
    .ubc-molecule-all {
      box-sizing: border-box; display: flex; flex-flow: ${of('flow')}; align-items: ${of('align')}; justify-content: ${of('justify')}; gap: ${of('gap')};
      min-inline-size: 0; padding: ${of('padding')}; border-block: ${of('edge')} solid; border-radius: calc(${of('radius')} * var(--ubc-radius, 0.25rem));
      background: var(--_ubc-mol-in-back, var(--ubc-molecule-ground, color-mix(in oklab, var(--ubc-color-surface, transparent) ${of('ground')}, transparent)));
    }
    .ubc-molecule-all > .ubc-scroll { flex: ${of('picture')}; box-sizing: border-box; min-inline-size: 0; padding-block: ${of('space')} }
    .ubc-molecule-all > .ubc-scroll:has(.ubc-mol-wide) { flex-basis: 100% }
    .ubc-side { display: ${of('side')}; flex: ${of('words')}; box-sizing: border-box; min-inline-size: 0; max-inline-size: ${of('words-most')}; padding-inline-start: ${of('side-space')}; border-inline-start: ${of('side-edge')} solid }
    .ubc-caption { order: ${of('name-order')}; max-inline-size: none; margin: 0; font-size: ${of('name-size')}; line-height: ${of('name-line')}; text-align: ${of('text')}; overflow-wrap: break-word }
    .ubc-name { font-weight: ${of('name-weight')} }
    .ubc-sum { display: ${of('sum')}; inline-size: fit-content; direction: ltr; unicode-bidi: isolate; margin-block-start: ${of('sum-space')}; font-size: ${of('sum-size')}; font-weight: 400; color: ${ink('var(--ubc-color-muted, currentColor)')} }
    .ubc-molecule-all :is(sub, sup) { line-height: 0 }
    .ubc-describe { margin: ${of('describe-space')} ${of('text-side')} 0; text-align: ${of('text')} }
    .ubc-note { inline-size: fit-content; max-inline-size: 68ch; margin: 0.5rem ${of('text-side')} 0; padding-inline-start: 0.75rem; border-inline-start: 3px solid ${warn}; font-weight: 600; overflow-wrap: anywhere }
    .ubc-words { margin-block-start: ${of('list-space')}; border-block-start: ${of('list-edge')} solid var(--ubc-color-line, currentColor) }
    .ubc-made { margin: 0; color: var(--ubc-color-muted, currentColor); font-size: var(--ubc-text-s, 0.875rem) }
    .ubc-words ol { padding-inline-start: 1.75em; font-size: ${of('list-size')}; line-height: ${of('list-line')} }
${drawing}
    /* Paper cannot scroll, so there a drawing always shrinks to fit. */
    @media print { .ubc-molecule-all { --_ubc-mol-in-most: 100%; --_ubc-mol-in-room: 0px } }
    @media (forced-colors: active) {
      .ubc-molecule-all { outline: ${of('outline')} solid CanvasText; outline-offset: -1px }
      .ubc-mol-lines, .ubc-mol-ring { stroke: currentColor }
      .ubc-mol-ring { fill: none; stroke-dasharray: ${dashes} }
      .ubc-mol-lines :is(polygon, circle), .ubc-mol-pic .ubc-mol-letters text { fill: currentColor }
    }
  `,
}

/** These are only in content.css: they are for elements around the molecule. It is a function, so the build leaves them out of molecule.js. */
export function moleculePage(): string {
  /** The words of a stage. The stage writes this value for its content. */
  const words = 'var(--ubc-stage-size, var(--ubc-text-m, 1rem))'
  const onStage = `max(1.25 * ${words}, 14vmin - 4 * (var(--ubc-text-stage, 4.5rem) / 1.6 - ${words}))`
  const choice = 'ubc-choice:not([kind="rating"], [layout]):has(label > ubc-molecule)'
  /** All answers of a group that has a molecule, so one in words looks like its neighbours. Each of these is stronger than the rule of theme.css for the same thing, so the order of the two files does not count. */
  const answers = `${choice} fieldset:has(> label > ubc-molecule)`
  const label = `${answers} > label:has(> input:is([type="radio"], [type="checkbox"]))`
  const letter = `${answers}:has(> label > :is(b, strong) + ubc-molecule) > label > input + :is(b, strong)`
  const chosenLabel = `${label}:has(> input:checked):not(:has(> :is([data-mark], .ubc-why)))`
  const width = 'var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))'
  const ground = `color-mix(in oklab, var(--ubc-choice-background, var(--ubc-color-surface)) ${answer('ground')}, transparent)`
  const all: Record<string, Answers> = { figure: pair, board: four(), beside: rows() }
  const looks = each.map((one) => ({ ...one, answers: write(all[one.name]!, 'answer-') }))
  return `
    ${looks
      .map(
        ({ name, look, answers }) => `[data-molecules~="${name}" i] { ${look}; ${answers} }
    ubc-molecule[look~="${name}" i], ubc-choice:has(label > ubc-molecule[look~="${name}" i]) { ${answers} }`,
      )
      .join('\n    ')}
    :where(:root) { --_ubc-mol-answer-ink: ${pair.ink}; --_ubc-mol-answer-hollow: ${pair.hollow}; --_ubc-mol-answer-dashes: ${pair.dashes} }

    /* Before the script runs, a rule of content.css gives an element with a drawing the colour around it. This one is stronger. */
    ubc-molecule:not(:defined):has(.ubc-molecule-all > .ubc-scroll) { color: color-mix(in oklab, var(--ubc-color-text, currentColor) ${of('ground')}, currentColor) }

    /* In a label or a button the drawing is bare: the ground and the space are those of the label. It never scrolls there, because a keyboard
       cannot reach it. So it always shrinks to fit, also when its letters become small. */
    :is(label, button, a, summary) ubc-molecule {
      --_ubc-mol-in-around: 0px; --_ubc-mol-in-padding: 0px; --_ubc-mol-in-space: 0px; --_ubc-mol-in-edge: 0px; --_ubc-mol-in-outline: 0px; --_ubc-mol-in-radius: 0;
      --_ubc-mol-in-ground: 0%; --_ubc-mol-in-back: transparent; --_ubc-mol-in-most: 100%; --_ubc-mol-in-room: 0px;
    }
    /* A main button and a chosen answer have a ground of their own. */
    button:not(.quiet) ubc-molecule, ubc-choice label:has(input:checked):not(:has([data-mark], .ubc-why)) ubc-molecule { --_ubc-mol-ink: currentColor; --_ubc-mol-hollow: none; --_ubc-mol-dashes: ${dashes} }
    ubc-choice fieldset > ubc-molecule { --_ubc-mol-in-around: 0px 1.25rem }
    /* All that is on a card stands in its middle, so the drawing and its name do too. */
    ubc-flashcards ubc-molecule { --_ubc-mol-in-middle: auto; --_ubc-mol-in-text: center; --_ubc-mol-in-text-side: auto }

    /* The answers of a ubc-choice. The letter is a <b> before the molecule. */
    ${choice} { max-inline-size: ${answer('most', '40rem')} }
    ${answers} { display: grid; grid-template-columns: repeat(auto-fit, minmax(${answer('column')}, 1fr)); gap: ${answer('gap')} }
    ${answers} > :not(label) { grid-column: 1 / -1 }
    /* With an explanation, each answer has a row of its own, or nobody knows which answer it explains. */
    ${answers}:has(> [data-explains="choice"]) { grid-template-columns: minmax(0px, 1fr) }
    ${choice}:has([data-explains="choice"]) { max-inline-size: 40rem }
    /* In a small window, an answer that needs more width takes a row of its own. */
    @media (width < 40rem) {
      ${answers} { display: flex; flex-wrap: wrap }
      ${answers} > * { flex: 1 1 100%; max-inline-size: 100% }
      ${answers} > label { flex-basis: ${answer('column')} }
      ${answers}:has(> [data-explains="choice"]) > label { flex-basis: 100% }
    }
    ${label} {
      align-content: center; align-items: center; min-block-size: ${answer('least')}; margin: 0;
      padding-block: ${answer('above')} ${answer('below')}; padding-inline: calc(var(--ubc-choice-padding, 1rem) + ${answer('before')}) var(--ubc-choice-padding, 1rem);
      border-radius: ${answer('radius', 'var(--ubc-choice-radius, var(--ubc-control-radius, var(--ubc-radius)))')};
      background: ${ground};
    }
    ${label}::after { border-width: ${answer('edge', width)} }
    ${label}:has(> ubc-molecule) { display: ${answer('place')}; grid-template-columns: auto minmax(0px, 1fr) }
    ${label}:not(:has(> ubc-molecule)) { text-align: ${answer('text')} }
    ${label} > :not(input, b, strong) { grid-column: -2 / -1; min-inline-size: 0 }
    ${label} > input { inset-block: ${answer('circle')} ${answer('circle-end')}; margin-block: ${answer('circle-side')} }
    ${letter} { display: inline-block; position: ${answer('letter')}; inset-block-start: 0.75rem; inset-inline-end: 1rem; min-inline-size: 2rem; font-weight: 800; text-align: ${answer('letter-side')} }
    ${label} > ubc-molecule {
      --_ubc-mol-in-wish: 1; --_ubc-mol-in-size: ${answer('size')}; --_ubc-mol-in-middle: ${answer('middle')};
      --_ubc-mol-in-picture: ${answer('picture')}; --_ubc-mol-in-words: ${answer('words')}; --_ubc-mol-in-align: ${answer('align')};
    }
    @media (width < 40rem) {
      ${label} > ubc-molecule { --_ubc-mol-in-size: ${answer('size-small')} }
      ${letter} { min-inline-size: 1.25rem } /* or the letters of a drawing can be under 12px at 320px */
    }
    /* A chosen answer. One with a mark, or one that is gone, keeps its own colours. */
    ${chosenLabel} {
      background: color-mix(in oklab, ${chosen} ${answer('fill')}, transparent);
      color: color-mix(in oklab, var(--ubc-choice-chosen-text, var(--ubc-color-on-action)) ${answer('fill')}, var(--ubc-color-text));
    }
    ${chosenLabel}::after { border-width: ${answer('chosen-edge', `var(--ubc-choice-chosen-edge-width, ${width})`)} }
    ${chosenLabel} > ubc-molecule { --_ubc-mol-ink: var(--_ubc-mol-answer-ink); --_ubc-mol-hollow: var(--_ubc-mol-answer-hollow); --_ubc-mol-dashes: var(--_ubc-mol-answer-dashes) }
    /* Our widths are stronger than the edge that theme.css gives a chosen answer there. */
    @media (forced-colors: active) { ${label}:has(> input:checked)::after, ${chosenLabel}::after { border-width: 4px } }

    /* On a stage, the drawing takes the room that is free. The stage tries sizes for its words. For each pixel that they lose, a bond loses
       four, so the words stay large and the drawing gives way. */
    ubc-stage ubc-molecule:not(:is(label, button, a) *) {
      --_ubc-mol-in-around: 0px; --_ubc-mol-in-most: 100%; --_ubc-mol-in-room: 0px;
      --_ubc-mol-in-size: ${onStage}; --_ubc-mol-in-wide: ${onStage};
      --_ubc-mol-in-name-size: 1em; --_ubc-mol-in-sum-size: 1em; --_ubc-mol-in-edge: 0px;
    }
    /* Answers on a stage. The words are 24px or more, and so are the letters of a drawing, when it fits. */
    ubc-stage ${choice} { max-inline-size: none; margin-block-end: 0 }
    ubc-stage ${label} { font-size: max(24px, 0.75 * ${words}); padding-block-start: max(${answer('above')}, ${answer('clear')}) }
    ubc-stage ${label} > ubc-molecule { --_ubc-mol-in-size: max(42px, 1.75 * ${words}) }
    ubc-stage > [slot] ubc-molecule, ubc-stage > ubc-molecule[slot] { --_ubc-mol-in-size: 1.25em }
    ubc-stage > ubc-molecule:not([slot]) { flex: 1 0 auto; display: flex }
    ubc-stage > ubc-molecule:not([slot]) > .ubc-molecule-all { flex: 1 1 auto }
    @media (width >= 48rem) and (height >= 30rem) {
      ubc-stage > ubc-molecule:not([slot]) {
        --_ubc-mol-in-flow: var(--_ubc-mol-stage-flow, row nowrap); --_ubc-mol-in-justify: var(--_ubc-mol-stage-justify, flex-start); --_ubc-mol-in-align: center; --_ubc-mol-in-gap: 6vw;
        --_ubc-mol-in-picture: 0 1 auto; --_ubc-mol-in-words: 0 1 auto; --_ubc-mol-in-words-most: 14em; --_ubc-mol-in-side: block; --_ubc-mol-in-text: start; --_ubc-mol-in-text-side: 0px;
        --_ubc-mol-in-side-edge: var(--_ubc-mol-stage-edge, 0px); --_ubc-mol-in-side-space: var(--_ubc-mol-stage-space, 0px);
        --_ubc-mol-in-around: 0px 4vh; --_ubc-mol-in-padding: var(--_ubc-mol-stage-padding, 0px); --_ubc-mol-in-space: 3vh;
      }
    }
  `
}

/** For the shadow root. It comes with the renderer: molecule.ts writes `export { styles } from './molecule-styles.ts'`. The span is the one that
 * holds the drawing there. Without it, the parts stand in the element itself, as they do in a drawing of the server. */
export const styles: string =
  moleculeStyles.host +
  moleculeStyles.parts +
  `
    span:not([hidden]):has(> .ubc-molecule-all) { display: contents }
    span > .ubc-molecule-all { flex: 1 1 auto }
  `

// The rules of a ubc-choice whose answers are molecules, in content.css. They are for the labels of the choice, and not for the molecule,
// so they have a file of their own: the reference of ubc-molecule gets the named values of molecule-styles.ts, and not these.
import { write } from './molecule-styles.ts'

/** The private values for the answers of a ubc-choice that are molecules, in the look `figure`. `initial` means that the answer has the look of all other answers. */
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

/** Reads a value for an answer. With no look anywhere, and with `initial`, it is `other`. */
const answer = (part: keyof Answers, other = pair[part]) => `var(--_ubc-mol-answer-${part}, ${other})`

const chosen = 'var(--ubc-choice-chosen-background, var(--ubc-color-action, Highlight))'

const choice = 'ubc-choice:not([kind="rating"], [layout]):has(label > ubc-molecule)'
/** All answers of a group that has a molecule, so one in words looks like its neighbours. Each of these is stronger than the rule of theme.css for the same thing, so the order of the two files does not count. */
const answers = `${choice} fieldset:has(> label > ubc-molecule)`
const label = `${answers} > label:has(> input:is([type="radio"], [type="checkbox"]))`
const letter = `${answers}:has(> label > :is(b, strong) + ubc-molecule) > label > input + :is(b, strong)`
const chosenLabel = `${label}:has(> input:checked):not(:has(> :is([data-mark], .ubc-why)))`
const width = 'var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))'
const ground = `color-mix(in oklab, var(--ubc-choice-background, var(--ubc-color-surface)) ${answer('ground')}, transparent)`

/** What moleculePage puts in its places. */
export type AnswerRules = {
  /** The private values of each look, by its name. */
  looks: Record<string, string>
  /** The colours of a chosen answer with no look anywhere. */
  defaults: string
  rules: string
  onStage: string
}

/** `words` is the size of the words on a stage. */
export function moleculeAnswers(words: string): AnswerRules {
  return {
    looks: Object.fromEntries(
      Object.entries({ figure: pair, board: four(), beside: rows() }).map(([name, set]) => [
        name,
        write(set, 'answer-'),
      ]),
    ),
    defaults: `:where(:root) { --_ubc-mol-answer-ink: ${pair.ink}; --_ubc-mol-answer-hollow: ${pair.hollow}; --_ubc-mol-answer-dashes: ${pair.dashes} }`,
    rules: `    /* The answers of a ubc-choice. The letter is a <b> before the molecule. */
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
    @media (forced-colors: active) { ${label}:has(> input:checked)::after, ${chosenLabel}::after { border-width: 4px } }`,
    onStage: `    ubc-stage ${choice} { max-inline-size: none; margin-block-end: 0 }
    ubc-stage ${label} { font-size: max(24px, 0.75 * ${words}); padding-block-start: max(${answer('above')}, ${answer('clear')}) }
    ubc-stage ${label} > ubc-molecule { --_ubc-mol-in-size: max(42px, 1.75 * ${words}) }`,
  }
}

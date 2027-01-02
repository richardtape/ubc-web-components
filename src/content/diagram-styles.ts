// The three looks of a diagram. They are not in content.js: the renderer of diagrams exports `styles`, and the build writes all in content.css.
//
// A look is a set of private values, and only the rules of `parts` read them. They inherit, also into a shadow root. So `look` on one
// diagram and `data-diagrams` around many use the same rules, and the nearest one wins. A value never holds a colour: it says how much
// there is of one. So a part of the page that is dark, or has another brand colour, keeps its own colours in each look.
//
// The renderer paints by role, such as fill="var(--_dia-box)", and 16 units of a drawing are 1em of the words around it.
import type { Block } from './styles.ts'

const figure = {
  solid: '0%', // how much the boxes are filled with the colour of words
  ink: '0%', // how much the edges have the colour of words, and not the colour of controls
  ground: '0%', // how much there is of --ubc-color-surface behind the drawing
  thick: '1.5px',
  thicker: '4px', // the lines, and the edge of a box that is important or current
  corner: '6px',
  'arrow-weight': '400',
  size: '1em', // of the drawing, when there is much room
  padding: '0px', // around the drawing
  columns: 'minmax(0, 1fr)',
  gap: '0px',
  last: '1', // 1 puts the name and the words after the drawing, with a line above them
  'name-size': '1em',
  'name-weight': '700',
  'name-letters': 'normal',
  'name-space': '0px',
  number: 'none',
  disc: 'none',
  list: 'decimal',
  'list-start': '1.9em',
  'list-space': '0.3em',
  'item-start': '0px',
  'item-space': '0px',
  'item-line': '0px',
}
type Look = Record<keyof typeof figure, string>

const key: Look = {
  ...figure,
  ink: '100%',
  ground: '100%',
  corner: '0px',
  padding: '1em',
  // Two columns from 44em on, and never three, because each is more than a third.
  columns: 'repeat(auto-fit, minmax(min(100%, max(21em, 34%)), 1fr))',
  gap: '0.8em 2em',
  last: '0',
  'name-size': '1.15em',
  number: 'inline',
  disc: 'grid',
  list: '""',
  'list-start': '0px',
  'list-space': '0px',
  'item-start': '2.4em',
  'item-space': '0.45em',
  'item-line': '1px',
}

const board: Look = {
  ...figure,
  solid: '100%',
  ink: '100%',
  thick: '3px',
  thicker: '7px',
  corner: '3px',
  'arrow-weight': '700',
  size: '1.12em',
  last: '0',
  'name-size': 'clamp(1.4em, 3.6cqi, 2.4em)',
  'name-weight': '800',
  'name-letters': '-0.02em',
  'name-space': '0.6em',
  gap: '0.5em',
}

/** `--_dia-open` tells the element that the list starts open. src/elements/diagram.ts reads it. */
const each = Object.entries({ figure, key, board }).map(
  ([name, look]) =>
    [
      name,
      `--_dia-open: ${name === 'key' ? 1 : 0}; ${Object.entries(look)
        .map(([part, value]) => `--_dia-look-${part}: ${value}`)
        .join('; ')}`,
    ] as const,
)
/** Reads a value of the look. With no look anywhere, it is `figure`. */
const of = (part: keyof Look) => `var(--_dia-look-${part}, ${figure[part]})`
const mix = (color: string, part: 'solid' | 'ink' | 'ground', other: string) =>
  `color-mix(in oklab, ${color} ${of(part)}, ${other})`
const v = (name: string) => `var(--_dia-${name})`

/** The widths, in em, at which another drawing shows. The renderer writes them in `ubc-dia-from-30` and `ubc-dia-below-30`. */
const widths = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60]
/** Of the drawings, only the written one shows. For fit="scroll", and on a stage. */
const onlyWritten = '--_dia-written: block; --_dia-other: none'

export const diagramBlock: Block & { page: string } = {
  // `~=` finds "Board " too.
  host: `
    :host(:not([brief])) { margin-block: 0 1.25em }
    :host([fit~="scroll" i]) { ${onlyWritten} }
    ${each.map(([name, values]) => `:host([look~="${name}" i]) { ${values} }`).join('\n    ')}
  `,

  parts: `
    /* The element has a span around the drawing, and a server has none. */
    span:not([hidden]):has(> .ubc-diagram-all) { display: contents }

    /* The colours of the page, then the roles that a drawing is painted with. */
    .ubc-diagram-all {
      --_dia-ink: var(--ubc-color-text, CanvasText); --_dia-paper: var(--ubc-color-page, Canvas);
      --_dia-control: var(--ubc-color-control, CanvasText); --_dia-area: color-mix(in oklab, var(--ubc-color-surface, Canvas) ${of('solid')}, transparent);
      --_dia-soft: var(--ubc-color-muted, CanvasText); --_dia-bad: var(--ubc-color-bad, CanvasText);
      --_dia-action: var(--ubc-color-action, CanvasText); --_dia-on-action: var(--ubc-color-on-action, Canvas);
      --_dia-box: var(--ubc-diagram-box, ${mix(v('ink'), 'solid', v('paper'))});
      --_dia-box-text: var(--ubc-diagram-box-text, ${mix(v('paper'), 'solid', v('ink'))});
      --_dia-edge: var(--ubc-diagram-edge, ${mix(v('ink'), 'ink', v('control'))});
      --_dia-line: var(--ubc-diagram-line, ${v('ink')});
      --_dia-text: var(--ubc-diagram-text, ${v('ink')});
      --_dia-ground: var(--ubc-diagram-background, ${mix('var(--ubc-color-surface, Canvas)', 'ground', v('paper'))});
      --_dia-group: var(--ubc-diagram-group, ${v('control')});
      --_dia-note: ${v('ground')}; --_dia-note-edge: ${v('edge')}; --_dia-number-text: ${v('paper')};
      --_dia-thick: var(--ubc-diagram-line-width, ${of('thick')});
      /* What only some boxes have. In board, a question, a warning and the current box are not solid. */
      --_dia-open-box: ${mix(v('paper'), 'solid', v('box'))}; --_dia-open-text: ${mix(v('ink'), 'solid', v('box-text'))};
      --_dia-inner: ${mix(v('paper'), 'solid', v('edge'))}; --_dia-strong: ${mix(v('control'), 'solid', v('line'))};
      --_dia-now: ${mix(v('paper'), 'solid', v('action'))}; --_dia-now-text: ${mix(v('ink'), 'solid', v('on-action'))};
    }

    /* A box that is asked for its width takes none from what is inside. In a button or a flex row it would be 0 px wide, so it says 15em, which fits a phone. */
    .ubc-diagram-all, .ubc-diagram-all > .ubc-scroll { container: ubc-dia / inline-size; contain-intrinsic-inline-size: 15em; flex: 1 1 0; min-block-size: 0; min-inline-size: 0 }
    .ubc-diagram-all {
      container-name: ubc-dia ubc-dia-all; display: var(--_dia-display, grid); flex-direction: column;
      grid-template-columns: minmax(0, 1fr); align-items: var(--_dia-align, start); gap: ${of('gap')}; text-align: start;
    }
    .ubc-diagram-all:has(> .ubc-side) { grid-template-columns: ${of('columns')} }

    /* The name comes first in the HTML. In figure it shows after the drawing, but not when the words come first. */
    .ubc-diagram-all > :is(.ubc-caption, .ubc-side) {
      --_dia-after: ${of('last')};
      order: var(--_dia-after); box-sizing: border-box; min-inline-size: 0; margin-block: calc(var(--_dia-after) * 1em) 0;
      padding-block-start: calc(var(--_dia-after) * 0.6em); border-block-start: calc(var(--_dia-after) * 1px) solid var(--ubc-color-line, currentColor);
    }
    .ubc-diagram-all:has(> .ubc-side + .ubc-scroll) > :is(.ubc-caption, .ubc-side) { --_dia-after: 0 }
    .ubc-diagram-all > .ubc-caption {
      grid-column: 1 / -1; margin-block-end: ${of('name-space')}; font-size: ${of('name-size')}; font-weight: ${of('name-weight')};
      letter-spacing: ${of('name-letters')}; line-height: 1.2; overflow-wrap: anywhere; max-inline-size: none;
    }
    .ubc-diagram-all > .ubc-caption ~ .ubc-side { margin-block-start: 0; padding-block-start: 0; border-block-start-width: 0 }
    .ubc-side > :first-child { margin-block-start: 0 }
    .ubc-side > .ubc-describe { padding-block-start: 0.25em }
    .ubc-side :is(.ubc-note, .ubc-made) { margin-block: 0.25em; color: var(--ubc-color-muted, currentColor); font-size: 0.9em; overflow-wrap: anywhere }

    /* The drawing */
    .ubc-diagram-all > .ubc-scroll { box-sizing: border-box; position: relative; min-block-size: var(--_dia-least, 0px); padding: ${of('padding')}; background: ${v('ground')} }
    @container ubc-dia-all (width >= 44em) { .ubc-diagram-all > .ubc-scroll { font-size: ${of('size')} } }
    .ubc-diagram-all .ubc-drawing { inline-size: var(--_dia-wide, max-content); min-inline-size: var(--_dia-room, 100%); position: var(--_dia-position, static); inset: ${of('padding')} }
    .ubc-scroll .ubc-drawing .ubc-dia-pic { max-inline-size: var(--_dia-full, none); max-block-size: var(--_dia-full, none) }
    .ubc-drawing .ubc-dia-pic {
      position: var(--_dia-position, static); inset: 0; margin-inline: auto; direction: ltr; forced-color-adjust: none;
      min-inline-size: var(--_dia-full, 0px); min-block-size: var(--_dia-full, 0px);
      font-family: Arimo, Arial, "Liberation Sans", Helvetica, sans-serif; font-style: normal; font-weight: 400; font-variant: normal; text-transform: none; letter-spacing: normal; word-spacing: normal;
    }
    /* Mermaid measured the words in these fonts, at 16 units. Each box has room for more space between letters, so a person can set it. */
    .ubc-dia-pic text { forced-color-adjust: none }
    /* A line can cross the words of a message and the name of a group. So they have their ground around them. */
    .ubc-dia-pic :is(.ubc-dia-messageText, .ubc-dia-cluster-label) { stroke: ${v('ground')}; stroke-width: 5px; stroke-linejoin: round; paint-order: stroke }
    .ubc-dia-pic .ubc-dia-cluster-label { stroke: ${mix('var(--ubc-color-surface, Canvas)', 'solid', v('ground'))} }

    /* One drawing shows at each width. */
    .ubc-drawing .ubc-dia-pic { --_dia-out: none; display: var(--_dia-other, block) }
    .ubc-drawing .ubc-dia-written { --_dia-out: var(--_dia-written, none); display: block }
    .ubc-drawing .ubc-dia-too-wide { display: ${v('out')} }
${widths
  .map(
    (n) => `    @container ubc-dia (width < ${n}em) { .ubc-drawing .ubc-dia-from-${n} { display: ${v('out')} } }
    @container ubc-dia (width >= ${n}em) { .ubc-drawing .ubc-dia-below-${n} { display: ${v('out')} } }`,
  )
  .join('\n')}

    /* The boxes. A mark changes a role for its own box, so it reaches each shape. */
    .ubc-dia-node { fill: ${v('box-text')} }
    .ubc-dia-node [fill="none"]:not([stroke="none"]) { stroke: ${v('inner')}; stroke-width: var(--_dia-inner-thick, 1.5px) }
    .ubc-dia-node > rect:not(.ubc-dia-outer-path, .ubc-dia-fork-join), rect.ubc-dia-actor { rx: ${of('corner')}; ry: ${of('corner')} }
    /* The end of states is a ring with a dot. In board, with a solid ring, it looked like the start. */
    .ubc-dia-node > .ubc-dia-state-end { fill: ${v('paper')} }
    .ubc-dia-edgeLabel text { font-weight: ${of('arrow-weight')} }
    .ubc-dia-question { --_dia-box: ${v('open-box')}; --_dia-box-text: ${v('open-text')}; --_dia-inner: ${v('open-text')} }

    /* Each mark has an edge or a sign of its own, and the list says it. A group shows it on its edge. */
    .ubc-dia-clusters > :is(.ubc-dia-important, .ubc-dia-warning, .ubc-dia-quiet) > rect { stroke: ${v('edge')}; stroke-width: ${v('thick')} }
    :is(.ubc-dia-node, .ubc-dia-clusters > g).ubc-dia-important { --_dia-edge: ${v('strong')}; --_dia-thick: ${of('thicker')} }
    :is(.ubc-dia-node, .ubc-dia-clusters > g).ubc-dia-warning {
      --_dia-box: ${v('open-box')}; --_dia-box-text: ${v('open-text')}; --_dia-inner: ${v('open-text')}; --_dia-edge: ${v('bad')}; --_dia-thick: 3px; stroke-dasharray: 8 4;
    }
    :is(.ubc-dia-node, .ubc-dia-clusters > g).ubc-dia-quiet {
      --_dia-box: transparent; --_dia-box-text: ${v('soft')}; --_dia-inner: ${v('soft')}; --_dia-edge: ${v('soft')}; --_dia-thick: 1.5px; stroke-dasharray: 2 4;
    }
    .ubc-dia-node.ubc-dia-current {
      --_dia-box: ${v('now')}; --_dia-box-text: ${v('now-text')}; --_dia-inner: ${v('now-text')}; --_dia-edge: ${v('action')}; --_dia-thick: ${of('thicker')}; stroke-dasharray: none;
    }
    .ubc-dia-node.ubc-dia-important.ubc-dia-current { --_dia-edge: ${v('strong')} }
    /* A comment between braces has no box, so its lines stand on the ground. */
    .ubc-dia-node.ubc-dia-node:not(:has([fill="var(--_dia-box)"])) { --_dia-inner: ${v('edge')}; --_dia-inner-thick: ${v('thick')} }
    .ubc-dia-alert circle { fill: ${v('bad')} }
    .ubc-dia-here rect, .ubc-dia-number circle, .ubc-dia-sequenceNumberCircle { fill: ${v('ink')} }
    .ubc-dia-pic :is(.ubc-dia-alert text, .ubc-dia-here text, .ubc-dia-number text, .ubc-dia-sequenceNumber) { fill: ${v('paper')}; font-weight: 700 }
    .ubc-dia-number, .ubc-dia-sequenceNumber, .ubc-dia-sequenceNumberCircle { display: ${of('number')} }

    /* The list in words. In key, each number is the one of its box. */
    .ubc-side :is(h4, h5, h6) { margin: 1em 0 0.25em; font-size: 1em; line-height: 1.3 }
    .ubc-side p { margin-block: 0.5em; overflow-wrap: anywhere }
    .ubc-side :is(ol, ul) { margin-block: 0.5em; padding-inline-start: ${of('list-start')}; list-style-type: ${of('list')} }
    .ubc-side li :is(ol, ul) { padding-inline-start: 1.2em }
    .ubc-side li { position: relative; margin-block: ${of('list-space')}; break-inside: avoid }
    /* An item with no number shows none. With the value none, Safari does not say that it is a list. */
    .ubc-side :is(.ubc-dia-plain, li:not([value])) { list-style-type: "" }
    .ubc-side li[value] { padding-block: ${of('item-space')}; padding-inline-start: ${of('item-start')}; border-block-start: ${of('item-line')} solid var(--ubc-color-line, currentColor) }
    .ubc-side li[value]::before {
      content: attr(value); display: ${of('disc')}; place-items: center; position: absolute; inset-block-start: 0.6em; inset-inline-start: 0;
      box-sizing: border-box; min-inline-size: 1.85em; block-size: 1.85em; padding-inline: 0.2em; border: 1px solid transparent; border-radius: 1em;
      background: ${v('ink')}; color: ${v('paper')}; font-size: 0.85em; font-weight: 700; line-height: 1; print-color-adjust: exact;
    }
    .ubc-dia-ref { display: ${of('number')}; font-weight: 700 }

    /* The source, for a diagram that we cannot write as a list. */
    .ubc-side .ubc-dia-source { font-family: var(--ubc-code-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); overflow-wrap: anywhere; white-space: pre-wrap }

    @media (forced-colors: active) {
      .ubc-diagram-all {
        --_dia-ink: CanvasText; --_dia-paper: Canvas; --_dia-control: CanvasText; --_dia-soft: CanvasText; --_dia-bad: CanvasText;
        --_dia-box: Canvas; --_dia-box-text: CanvasText; --_dia-edge: CanvasText; --_dia-line: CanvasText; --_dia-text: CanvasText;
        --_dia-ground: Canvas; --_dia-group: CanvasText; --_dia-area: Canvas;
        --_dia-open-box: Canvas; --_dia-open-text: CanvasText; --_dia-inner: CanvasText; --_dia-strong: CanvasText;
        --_dia-action: CanvasText; --_dia-now: Canvas; --_dia-now-text: CanvasText;
      }
    }
    /* Paper does not scroll. A drawing is not taller than a page, or the edge of the paper cuts it. In print, 100vh is the height of a page. */
    @media print {
      .ubc-diagram-all > .ubc-scroll > .ubc-drawing { inline-size: auto }
      .ubc-scroll .ubc-drawing .ubc-dia-pic { max-inline-size: 100%; max-block-size: min(var(--_dia-full, 100vh), 100vh - 11em) }
      /* In a grid, Chrome leaves the name alone on the page before the drawing. */
      .ubc-diagram-all { display: flex; align-items: stretch }
      .ubc-diagram-all > .ubc-scroll { flex: 1 0 auto; break-inside: avoid }
      .ubc-diagram-all > .ubc-caption { break-after: avoid }
    }
  `,

  // On a stage in a window with room, the drawing fills what the question leaves. The stage gives the size of the words, and the drawing has its own.
  page: `
    ${each.map(([name, values]) => `[data-diagrams~="${name}" i] { ${values} }`).join('\n    ')}
    @media (width >= 48rem) and (height >= 30rem) {
      ubc-stage:defined > ubc-diagram:not([slot]) {
        ${onlyWritten};
        --_dia-display: flex; --_dia-align: stretch; --_dia-position: absolute; --_dia-least: 6em; --_dia-full: 100%; --_dia-wide: auto; --_dia-room: 0px;
        display: flex; flex-direction: column; flex: 1 1 0; min-block-size: 10em; margin: 0;
      }
      /* On a card there, the card is as high as what is on it. So the drawing has a height of its own, and all of it is in sight. */
      ubc-stage:defined ubc-flashcards ubc-diagram {
        ${onlyWritten};
        --_dia-position: absolute; --_dia-least: 40vh; --_dia-full: 100%; --_dia-wide: auto; --_dia-room: 0px;
      }
    }
  `,
}

/** What the renderer of diagrams exports as its `styles`. */
export const diagramStyles: string = diagramBlock.host + diagramBlock.parts

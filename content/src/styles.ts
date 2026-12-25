// The looks of the elements, written once. A drawing from the server stands in the page, and a drawing made in the browser
// stands in a shadow root. page-styles.ts makes content.css from these rules for the page. For the shadow roots, only `host` is in
// content.js, which must stay small. `parts` comes with draw.ts, before the first drawing. The rules of maths are in formula-styles.ts.

/**
 * One block for each kind. `host` has the rules of the element itself: write `:host`, or `:host([block])`. `parts` has the rules of
 * what is inside. Read colours and sizes from named values, with a fallback, and never write a fixed colour.
 */
export type Block = { host: string; parts: string }

const molecule: Block = {
  host: `
    :host { display: block }
  `,
  parts: `
  `,
}

const diagram: Block = {
  host: `
    :host { display: block }
  `,
  parts: `
  `,
}

export const blocks = { molecule, diagram }

/** The maths font, as content.css and content.js both name it. */
export const mathsFont = 'STIX Two Math'

/** It has a name of its own, or content.js would hold `parts` too, which it does not use. */
const sharedHost = `
    :host { position: relative }
  `

/** What every kind has: the box that scrolls, the words, and the message for a wrong source. */
export const shared: Block = {
  host: sharedHost,
  parts: `
    /* The wall: nothing of a drawing paints, or takes a click, outside its own box. safe.ts refuses the tricks that we know, and this holds
       for all others. In a line, maths can go half an em outside its box, for an accent or an italic letter. A clip moves nothing. A box
       around the maths does: the words after it stood up to 145 px further in Firefox and Safari. */
    .ubc-scroll { display: block; max-inline-size: 100%; overflow: auto hidden }
    .ubc-drawing { overflow: clip }
    .ubc-scroll > .ubc-drawing { inline-size: max-content; min-inline-size: 100% }
    math:not(:is(.ubc-scroll, .ubc-line) > math) { clip-path: inset(-0.5em) }
    /* In Firefox, maths in a line has the box of one line of words, and only its child has the real size. */
    @supports (-moz-appearance: none) {
      math:not(:is(.ubc-scroll, .ubc-line) > math) { clip-path: none }
      math:not(:is(.ubc-scroll, .ubc-line) > math) > * { clip-path: inset(-0.5em) }
    }
    .ubc-describe, .ubc-words :is(summary, ol, ul, dl), .ubc-source.ubc-alone { overflow-x: clip }
    .ubc-drawing svg { display: block; max-inline-size: 100%; block-size: auto }
    .ubc-scroll .ubc-drawing svg { max-inline-size: none }
    .ubc-voice { position: absolute; inline-size: 1px; block-size: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
    .ubc-describe, .ubc-made { margin-block: var(--ubc-space-2, 0.5rem) }
    .ubc-words summary { min-block-size: 2.75rem; align-content: center; cursor: pointer; overflow-wrap: anywhere }
    .ubc-words ol { margin-block: var(--ubc-space-2, 0.5rem); padding-inline-start: 1.5em }
    .ubc-words, .ubc-describe, .ubc-problem { overflow-wrap: anywhere }
    /* As theme.css has code in a line. It does not reach a shadow root, and the message there must look the same. */
    .ubc-source { font-family: var(--ubc-code-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); font-size: 0.875em; direction: ltr; unicode-bidi: isolate }
    .ubc-source.ubc-alone {
      display: block; margin-block-start: var(--ubc-space-2, 0.5rem); padding: var(--ubc-space-3, 0.75rem);
      border: 1px solid var(--ubc-color-line, currentColor); white-space: pre-wrap;
    }
    @media (forced-colors: active) { .ubc-source.ubc-alone { border-color: CanvasText } }
  `,
}

/** The rules that a shadow root has from the start: for a source that waits, and for our message when draw.ts does not load. */
export const firstStyles = (block?: Block): string => sharedHost + (block?.host ?? '') + `
    .ubc-problem { overflow-wrap: anywhere }
    .ubc-waiting { font-family: var(--ubc-code-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); overflow-wrap: anywhere }
  `

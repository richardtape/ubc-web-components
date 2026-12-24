// The looks of the three elements, written once. A drawing from the server stands in the page, and a drawing made in the browser
// stands in a shadow root. The build makes content.css from these rules for the page, and content.js puts them in the shadow roots.
import type { Kind } from './safe.ts'

/**
 * One block for each kind. `host` has the rules of the element itself: write `:host`, or `:host([block])`. `parts` has the rules of
 * what is inside. Read colours and sizes from named values, with a fallback, and never write a fixed colour.
 */
type Block = { host: string; parts: string }

const formula: Block = {
  host: `
    :host([block]:not([block="false" i], [block="0"])) { display: block; margin-block: var(--ubc-space-4, 1rem) }
  `,
  parts: `
    math { color: inherit }
  `,
}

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

export const blocks: Record<Kind, Block> = { formula, molecule, diagram }

/** What every kind has: the box that scrolls, the words, and the message for a wrong source. */
const shared: Block = {
  host: `
    :host { position: relative }
  `,
  parts: `
    .ubc-scroll { display: block; max-inline-size: 100%; overflow-x: auto }
    .ubc-drawing svg { display: block; max-inline-size: 100%; block-size: auto }
    .ubc-scroll .ubc-drawing svg { max-inline-size: none }
    .ubc-voice { position: absolute; inline-size: 1px; block-size: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
    .ubc-describe, .ubc-made { margin-block: var(--ubc-space-2, 0.5rem) }
    .ubc-words summary { min-block-size: 2.75rem; align-content: center; cursor: pointer; overflow-wrap: anywhere }
    .ubc-words ol { margin-block: var(--ubc-space-2, 0.5rem); padding-inline-start: 1.5em }
    .ubc-words, .ubc-describe, .ubc-problem { overflow-wrap: anywhere }
    .ubc-source { font-family: var(--ubc-code-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace) }
    .ubc-source.ubc-alone {
      display: block; margin-block-start: var(--ubc-space-2, 0.5rem); padding: var(--ubc-space-3, 0.75rem);
      border: 1px solid var(--ubc-color-line, currentColor); white-space: pre-wrap;
    }
    @media (forced-colors: active) { .ubc-source.ubc-alone { border-color: CanvasText } }
  `,
}

/** The rules for the shadow root of one kind. */
export const shadowStyles = (kind: Kind): string => shared.host + blocks[kind].host + shared.parts + blocks[kind].parts + `
    .ubc-waiting { font-family: var(--ubc-code-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); overflow-wrap: anywhere }
  `

/** The rules for the page, as content.css. They are in the layer of the core, so an app's own rule wins. */
export function pageStyles(): string {
  const kinds = Object.keys(blocks) as Kind[]
  const all = `:where(${kinds.map((kind) => `ubc-${kind}`).join(', ')})`
  const hostOf = (rules: string, tag: string) => rules.replace(/:host\(([^{]*)\)(?=\s*\{)/g, `${tag}$1`).replaceAll(':host', tag)
  return `/* Made by scripts/build.ts from src/styles.ts. Do not edit it. */
@layer ubc {
  ${hostOf(shared.host, all)}
  ${kinds.map((kind) => hostOf(blocks[kind].host, `ubc-${kind}`)).join('\n')}
  ${all} { ${shared.parts} }
  ${kinds.map((kind) => `:where(ubc-${kind}) { ${blocks[kind].parts} }`).join('\n')}
  /* Before the script loads, and when it never does: a source is code. A drawing of the server is not, whatever theme.css says of a source. */
  ${all}:not(:defined) { font-family: var(--ubc-code-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); overflow-wrap: anywhere; white-space: pre-wrap }
  :is(${kinds.map((kind) => `ubc-${kind}`).join(', ')}, ubc-formula[block]):not(:defined):has(*) {
    max-inline-size: none; padding: 0; border: 0; background: none; color: inherit; font-family: inherit; white-space: normal;
  }
}
`
}

// Makes content.css, for the drawings of a server. Only the build uses this file.
import { diagramBlock } from './diagram-styles.ts'
import { formulaBlock } from './formula-styles.ts'
import { moleculeAnswers } from './molecule-answers.ts'
import { moleculePage, moleculeStyles } from './molecule-styles.ts'
import type { Kind } from './safe.ts'
import { blocks as others, mathsFont, shared, type Block } from './styles.ts'

const blocks: Record<Kind, Block> = {
  formula: formulaBlock,
  molecule: { host: others.molecule.host + moleculeStyles.host, parts: others.molecule.parts + moleculeStyles.parts },
  diagram: { host: others.diagram.host + diagramBlock.host, parts: others.diagram.parts + diagramBlock.parts },
}

/** The rules for the page, as content.css. They are in the layer of the core, so an app's own rule wins. `font` is the file of the maths font, beside it. */
export function pageStyles(font: string): string {
  const kinds = Object.keys(blocks) as Kind[]
  const all = `:where(${kinds.map((kind) => `ubc-${kind}`).join(', ')})`
  const hostOf = (rules: string, tag: string) =>
    rules.replace(/:host\(([^{]*)\)(?=\s*\{)/g, `${tag}$1`).replaceAll(':host', tag)
  return `/* Made by scripts/build.ts, from src/content/page-styles.ts. Do not edit it. */
@layer ubc {
  /* So the script sees that the page has these rules: drawings/stylesheet.ts. */
  :root { --_ubc-content: 1 }
  /* A browser asks for the file only when maths uses it. Until it comes, the maths shows in another font. */
  @font-face { font-family: "${mathsFont}"; src: url("${font}") format("woff2"); font-display: swap }
  ${hostOf(shared.host, all)}
  ${kinds.map((kind) => hostOf(blocks[kind].host, `ubc-${kind}`)).join('\n')}
  ${all} { ${shared.parts} }
  ${kinds.map((kind) => `:where(ubc-${kind}) { ${blocks[kind].parts} }`).join('\n')}
  ${formulaBlock.page}
  ${moleculePage(moleculeAnswers)}
  ${diagramBlock.page}
  /* Before the script loads, and when it never does: a source is code. A drawing of the server is not, whatever theme.css says of a source. */
  ${all}:not(:defined) { font-family: var(--ubc-code-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); overflow-wrap: anywhere; white-space: pre-wrap }
  :is(${kinds.map((kind) => `ubc-${kind}`).join(', ')}, ubc-formula[block]):not(:defined):has(*) {
    max-inline-size: none; padding: 0; border: 0; background: none; color: inherit; font-family: inherit; white-space: normal;
  }
}
`
}

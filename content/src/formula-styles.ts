// All rules for maths, joined in one place. They are not in content.js: the renderer of maths exports `host` and `parts` as its `styles`,
// and the build writes everything in content.css.
import type { Block } from './styles.ts'

/** `page` has the rules that are only for content.css. */
export const formulaBlock: Block & { page: string } = {
  // `lookStyles` of look-styles.ts goes in each of the three, and `mathStyles` of math-styles.ts goes in `parts`, before it.
  host: `
    :host([block]:not([block="false" i], [block="0"])) { display: block; margin-block: var(--ubc-space-4, 1rem) }
  `,
  parts: `
    math { color: inherit; font-family: "STIX Two Math", math }
  `,
  page: `
  `,
}

// Maths and chemical equations from LaTeX, as MathML. Temml reads the LaTeX. We take out what a page must not have, and give each
// inline style a class of math-styles.ts. After any change here, or a new version of Temml, look at each equation of the tests:
// a lost sign gives a wrong equation that looks right.
// This file runs the steps in order, and formula/ has each of them.
import type { Drawing, Mistake, Renderer } from './draw.ts'
import { commands } from './formula/commands.ts'
import { hasInk, textOf, type Node } from './formula/mathml.ts'
import { countParts, isNewLine, most } from './formula/parts.ts'
import { prepare } from './formula/prepare.ts'
import { hides, oneSign, reasonOf } from './formula/reasons.ts'
import type { Part } from './formula/signs.ts'
import { margin, Walk } from './formula/walk.ts'
import { Wrong } from './physics.ts'
import { make, read } from './temml.ts'

/** content.js gives these to each shadow root with maths. */
export { mathStyles as styles } from './math-styles.ts'

const count = (text: string, what: RegExp) => text.match(what)?.length ?? 0

/** The MathML that Temml makes of a source, after the checks of what it read. It throws for a source that does not work. */
function readMath(own: string, options: object, block: boolean): Node {
  // Temml refuses `align` in a line of words, and it can draw it.
  const found = read(own, { ...options, displayMode: true }) as Part[]
  // A new line makes a row here, and nowhere else.
  const rows: Part[][] = [[]]
  for (const part of found)
    if (isNewLine(part)) rows.push([])
    else rows.at(-1)!.push(part)
  const full = rows.filter((row) => row.length)
  countParts(full, { left: most })
  const math = make(
    full.flatMap((row, i) => (i ? [{ type: 'cr', newLine: true }, ...row] : row)),
    own,
    options,
  ) as Node
  const table = math.children?.[0]?.children?.[0]
  if (!block && table?.style) delete table.style.width // `multline` is as wide as its page
  if (block && full.length > 1) Object.assign(table!, { attributes: { displaystyle: 'true' }, classes: ['jot'] })
  return math
}

const render: Renderer = (source, { block }): Drawing | Mistake => {
  const { own, number, hasHidden, mistake } = prepare(source)
  const itsNumber = number ? { number } : {}
  const wrong = (mistake: string): Mistake => ({ mistake, ...itsNumber })
  const warnings = new Set<string>()
  const options = {
    displayMode: block,
    throwOnError: true,
    annotate: true,
    trust: false,
    strict: false,
    maxExpand: 1000,
    maxSize: [20, 20],
    macros: commands(warnings),
  }
  if (mistake) return wrong(mistake)
  let math: Node
  try {
    math = readMath(own, options, block)
  } catch (error) {
    const reason = reasonOf(error, own)
    return wrong(hasHidden && /^(?:a .* has no .*)?$/.test(reason) ? `it ${hides}` : reason)
  }
  const walk = new Walk(block ? 0 : margin)
  walk.warnings = warnings
  if (hasHidden) walk.warnings.add(`${hides}.`)
  try {
    walk.makeAlone(math, { depth: 0, fractions: 0, size: 1, raised: 0, isHidden: false, parent: '', isNarrow: false })
  } catch (error) {
    // Any other one is a mistake of ours. `draw` keeps it from the reader, and a test must see it.
    if (error instanceof Wrong) return wrong(error.mistake)
    throw error
  }
  if (!hasInk(math)) return wrong('there is nothing to draw')
  // Temml loses the line of `\not` before a digit and before some letters.
  if (count(own, /\\not(?![a-zA-Z])/g) > count(textOf(math), /\u0338/g)) return wrong(oneSign)
  // notAllowed knows one code for each sign, and Temml writes another one for this.
  return { html: math.toMarkup().replaceAll('&#x27;', '&#39;'), warnings: [...walk.warnings], ...itsNumber }
}
export default render

// The parts of Temml that we need, from its source files: the reader, the writer, and two of its additions: chemistry and
// the short names of Wikipedia, such as `\R`. The one for physics draws wrong equations, and physics.ts is there for it. Its published file also has what writes in a page, counts equations and looks
// for maths in a text, and those cost 3 KB. A build takes this file; Node alone cannot.
import { before } from './temml-global.ts' // first: the additions need it
import 'temml/contrib/mhchem/mhchem.js'
import 'temml/contrib/texvc/texvc.js'
import buildMathML from 'temml/src/buildMathML.js'
import { StyleLevel } from 'temml/src/constants.js'
import parseTree from 'temml/src/parseTree.js'
import Settings from 'temml/src/Settings.js'
import Style from 'temml/src/Style.js'

const all = globalThis as { temml?: unknown }
if (before === undefined) delete all.temml
else all.temml = before

/** What Temml reads in a source. */
export const read = (source: string, options: object): unknown => parseTree(source, new Settings(options))

/** The MathML of what `read` gave, as a tree, in the same way as Temml's own `renderToMathMLTree`. */
export function make(tree: unknown, source: string, options: object): unknown {
  const settings = new Settings(options)
  const { displayMode, maxSize, strict } = settings
  return buildMathML(
    tree,
    source,
    new Style({ level: displayMode ? StyleLevel.DISPLAY : StyleLevel.TEXT, maxSize, strict }),
    settings,
  )
}

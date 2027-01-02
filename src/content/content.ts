// The script of a page with maths, a molecule or a diagram, built as content/content.js. What the three elements share is in drawings/.
// It takes only types from draw.ts and safe.ts: they are a file of their own, which loads with the first source. So a page with only
// drawings of the server loads no renderer.
import { define } from '../base.ts'
import { UbcDiagram } from '../elements/diagram.ts'
import { UbcFormula } from '../elements/formula.ts'
import { UbcMolecule } from '../elements/molecule.ts'

define(UbcFormula, UbcMolecule, UbcDiagram)

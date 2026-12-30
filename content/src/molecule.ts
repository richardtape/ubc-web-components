// Molecules from SMILES, as SVG and words. OpenChemLib gives each atom its place and draws the lines, and we never move a line of it.
// We write its SVG again with no style, add the band and the letters of `stereo`, and move the sign of a charge that stands on a line.
//
// A wrong drawing that looks right is the worst fault here. So smiles.ts reads the source on its own, and the `check…` functions of
// molecule/ compare the drawing with it: each atom, hydrogen, charge, bond, letter, wedge, and side of a double bond. When one is not the same, there is no
// drawing. After any change here, or a new version of the library, look at each molecule of the tests.
export { styles } from './molecule-styles.ts'
import type { Drawing, Mistake, Renderer } from './draw.ts'
import { formulaOf, noteOf, wordsOf, type Shown } from './molecule-words.ts'
import { lettersOf, ringsOf } from './molecule/from-library.ts'
import { layOut, withAll } from './molecule/layout.ts'
import { markOf } from './molecule/mark.ts'
import { makePlaces, type FindPlaces } from './molecule/places.ts'
import { Different, placeOf } from './molecule/shared.ts'
import { svgOf } from './molecule/svg.ts'
import type { Layout } from './molecule/try-out.ts'
import { calledOf, readSmiles, type Smiles } from './smiles.ts'

/** What this renderer reads of the settings that `draw` gives. */
type Options = Partial<Pick<Parameters<Renderer>[1], 'mark' | 'hydrogens' | 'stereo' | 'colors'>>

/** With its hydrogens. More are hard to read, and 300 take half of the quarter of a second that a drawing can have. */
const mostDrawn = 150

export default function render(given: string, options: Options = {}): Drawing | Mistake {
  // An indented line in the HTML. And the library loses the plain hydrogen of HD, so that one gets its mass.
  // And [HH] is one hydrogen with another one, which the list needs as two atoms.
  const source = given
    .trim()
    .replace(/(^|\.)\[([23]?)HH\](?=\.|$)/g, '$1[$2H][H]')
    .replace(/(^|\.)\[H\](-?\[[23]H\])(?=\.|$)/g, '$1[1H]$2')
    .replace(/(^|\.)(\[[23]H\]-?)\[H\](?=\.|$)/g, '$1$2[1H]')
  const smiles = readSmiles(source)
  if ('mistake' in smiles) return smiles
  try {
    return draw(source, smiles, options)
  } catch (error) {
    if (error instanceof Different) return { mistake: error.mistake }
    throw error // draw.ts says "It has a mistake."
  }
}

function draw(
  source: string,
  smiles: Smiles,
  { mark = '', hydrogens = false, stereo = false, colors = false }: Options,
): Drawing {
  const { atoms } = smiles
  const findPlaces = makePlaces(source, smiles)
  const warnings: string[] = []
  const layout = addHydrogens(findPlaces, smiles, layOut(findPlaces, smiles), hydrogens, warnings)
  const { molecule, raw, labels, dots, joined, hydrogenOf } = layout
  warnings.push(...layout.warnings)
  warnOfShape(atoms, layout, warnings)

  const marked = markOf(mark, atoms.length, warnings)
  const letters = stereo ? lettersOf(source, smiles, molecule) : []
  const none = stereo ? atoms.flatMap(({ turn }, at) => (turn && !letters[at] ? [calledOf(atoms, at)] : [])) : []
  if (none.length) warnings.push(`has no (R) or (S) at ${none.slice(0, 5).join(', ')}. The drawing shows its shape.`)
  const shown: Shown[] = atoms.map((_, at) => ({
    dots: dots[at]!,
    letter: letters[at] ?? '',
    isMarked: marked.has(at),
    hydrogen:
      hydrogenOf(at)
        .map((bond) => placeOf(molecule, bond))
        .find(Boolean) ?? '',
  }))
  const lettered = stereo ? joined : joined.map((each) => ({ ...each, letter: '' }))
  const formula = formulaOf(smiles)
  const note = noteOf(smiles, joined, dots)
  return {
    html: svgOf(raw, labels, molecule, shown, lettered, marked, colors, atoms.length),
    words: wordsOf(smiles, shown, lettered, ringsOf(molecule, atoms.length)),
    madeName: `Molecule, ${formulaOf(smiles, true)}`,
    formula,
    atoms: atoms.length,
    ...(note && { note }),
    warnings,
  }
}

/** The drawing with all hydrogens when `hydrogens` asks for it and it can, and else the one that it has, with a warning. */
function addHydrogens(
  findPlaces: FindPlaces,
  smiles: Smiles,
  layout: Layout,
  hydrogens: boolean,
  warnings: string[],
): Layout {
  const { atoms } = smiles
  const all = atoms.reduce((sum, each) => sum + each.hydrogens, atoms.length)
  if (hydrogens && all > mostDrawn)
    warnings.push(`has ${all} atoms with its hydrogens, and we draw at most ${mostDrawn}. So hydrogens does nothing.`)
  else if (hydrogens && all > atoms.length) {
    const full = withAll(findPlaces, smiles, layout)
    if (full) return full
    warnings.push(
      'has hydrogens that we cannot all draw and keep the drawing right and clear. So hydrogens does nothing.',
    )
  }
  return layout
}

/** Warns when atoms stand on other parts, or bonds cross. */
function warnOfShape(atoms: Smiles['atoms'], { crowded, crossings }: Layout, warnings: string[]) {
  if (crowded.length)
    warnings.push(
      `has ${crowded
        .slice(0, 5)
        .map((at) => calledOf(atoms, at))
        .join(', ')} on top of another part of the drawing. Look at it before you use it.`,
    )

  if (crossings) warnings.push('has bonds that cross. It can be hard to read. Look at it before you use it.')
}

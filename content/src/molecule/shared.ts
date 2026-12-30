// What the parts of the drawing of a molecule share: the refusal, the sizes and the sums with places.
import { Molecule } from 'openchemlib'
import type { Place } from '../molecule-words.ts'
import type { Smiles } from '../smiles.ts'

/** The library or our own code made something else than the source says. */
export class Different {
  mistake: string
  constructor(mistake = 'the drawing does not agree with the source, so we do not show it') {
    this.mistake = mistake
  }
}
/** A letter covers a bond. Letters are wider than high, so another direction can help. */
export class Hidden extends Different {}
/** Throws `Different`. So there is no drawing. */
export const different = (mistake?: string): never => {
  throw new Different(mistake)
}

/** The minus sign. A hyphen is too short for a charge. */
export const minus = '\u2212'

/** The length of a bond in the units of the drawing, and so 1em on the page. */
export const unit = 24

const { cBondTypeUp: up, cBondTypeDown: down } = Molecule

/** One name for the bond between two atoms, in either direction. */
export const keyOf = (a: number, b: number) => (a < b ? `${a} ${b}` : `${b} ${a}`)

/** A place in the drawing, as x and y. */
export type Point = [number, number]

/** Whether a bond is a wedge to the front or behind. */
export const placeOf = (molecule: Molecule, bond: number): Place => {
  const type = molecule.getBondType(bond)
  if (type === up) return 'front'
  return type === down ? 'behind' : ''
}

/** The atoms around one, the first in the list first. */
export const besideOf = (molecule: Molecule, at: number, not = -1) =>
  Array.from({ length: molecule.getAllConnAtoms(at) }, (_, i) => molecule.getConnAtom(at, i))
    .filter((each) => each !== not)
    .sort((a, b) => a - b)

/** How far an atom is from the line through a and b. It is under 0 on one side. */
export const sideOf = (places: readonly Point[], a: number, b: number) => (at: number | Point) => {
  const [[ax, ay], [bx, by], [x, y]] = [places[a]!, places[b]!, typeof at === 'number' ? places[at]! : at]
  return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / (Math.hypot(bx - ax, by - ay) || 1)
}

/** From a point to the nearest place of a line. */
export function farFrom([x, y]: Point, [[ax, ay], [bx, by]]: readonly [Point, Point]): number {
  const along = Math.min(
    1,
    Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)),
  )
  return Math.hypot(ax + (bx - ax) * along - x, ay + (by - ay) * along - y)
}

/** This end of a double bond has one hydrogen and nothing else, and the hydrogen is drawn. */
export const isOnlyHydrogen = ({ atoms }: Smiles, molecule: Molecule, end: number) =>
  atoms[end]!.joins.length === 1 && atoms[end]!.hydrogens === 1 && molecule.getAllConnAtoms(end) === 2

/** A number for the SVG, with two places at most. */
export const short = (value: number) => String(+value.toFixed(2))

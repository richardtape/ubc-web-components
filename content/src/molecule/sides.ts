// The sides of a double bond: what the signs / and \ say, and what the drawing shows.
import { Molecule } from 'openchemlib'
import type { Joined, Sides } from '../molecule-words.ts'
import { calledOf, isAbove, own, type Smiles } from '../smiles.ts'
import { besideOf, different, isOnlyHydrogen, keyOf, sideOf, unit, type Point } from './shared.ts'

const { cBondTypeCross: cross } = Molecule

type Sign = Smiles['bonds'][number]

/** In `CC=N`, nobody knows on which side the hydrogen of the nitrogen is, and the library draws it on one. So that bond gets crossed lines.
 * An atom with two double bonds and nothing else is straight, as in `N=[N+]=[N-]`. There the sides mean nothing. */
export function crossUnknown(smiles: Smiles, molecule: Molecule, bonds: readonly number[]) {
  const { atoms } = smiles
  molecule.ensureHelperArrays(Molecule.cHelperRings)
  const doubles = bonds.filter((bond) => molecule.getBondOrder(bond) === 2 && !molecule.isAromaticBond(bond))
  const isFlat = (end: number) =>
    /^[CNO]$/.test(atoms[end]!.symbol) && atoms[end]!.joins.length + atoms[end]!.hydrogens < 4
  const doublesAt = (at: number) =>
    doubles.filter((bond) => [0, 1].some((end) => molecule.getBondAtom(end as 0 | 1, bond) === at)).length
  for (const bond of doubles) {
    const [from, to] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
    if ([from, to].some((end) => doublesAt(end) > 1 && atoms[end]!.joins.length === 2)) continue
    if (![from, to].some((end) => isOnlyHydrogen(smiles, molecule, end)) || ![from, to].every(isFlat)) continue
    const ranks = ranksOf(molecule)
    if (
      [
        [from, to],
        [to, from],
      ].every(([end, next]) => isOnlyHydrogen(smiles, molecule, end!) || isShapedAt(smiles, ranks, end!, next!))
    )
      molecule.setBondType(bond, cross)
  }
}

/** The bond with a sign / or \ at one end of a double bond. */
export const signAt = ({ bonds }: Smiles, end: number, next: number) =>
  bonds.find(
    (each) => each.side && keyOf(each.from, each.to) !== keyOf(end, next) && (each.from === end || each.to === end),
  )

/** Whether an atom at one end is above it, as the sign there says. The atom without a sign is on the other side. */
export const isGivenAbove = (sign: Smiles['bonds'][number], end: number, atom: number) =>
  isAbove(sign, end) === (sign.from === atom || sign.to === atom)

/** Whether the two parts at an end of a double bond are not the same, so that its sides mean something. */
export function isShapedAt({ atoms, bonds }: Smiles, ranks: readonly number[], end: number, next: number): boolean {
  const { symbol, hydrogens, joins } = atoms[end]!
  const others = joins.filter((each) => each !== own && each !== next)
  if (others.length < 2) return others.length === 1 && (hydrogens === 1 || symbol !== 'C') // the other part can be a pair of electrons
  if (others.length > 2 || ranks[others[0]!] !== ranks[others[1]!]) return true
  // They have the same atoms and bonds. They are the same when nothing in them has a shape of its own.
  const parts = new Set(others)
  for (const at of parts) for (const other of atoms[at]!.joins) if (other !== own && other !== end) parts.add(other)
  return [...parts].some(
    (at) =>
      atoms[at]!.turn ||
      bonds.some(({ from, to, side }) => side && from !== end && to !== end && (from === at || to === at)),
  )
}

/** What the signs / and \ say about a double bond, against the drawing. */
export function checkSides(
  smiles: Smiles,
  molecule: Molecule,
  { from, to, order, isAromatic, sides }: Joined,
  places: readonly Point[],
  warnings: string[],
) {
  const [first, second] = [signAt(smiles, from, to), signAt(smiles, to, from)]
  if (order !== 2 || (!first && !second && typeof sides !== 'object')) return
  const called = `the double bond of ${calledOf(smiles.atoms, from)} and ${calledOf(smiles.atoms, to)}`
  if (typeof sides === 'object') checkDrawnSides([from, to], [first, second], sides)
  else if (first && second) {
    if (sides) different()
    const ranks = ranksOf(molecule)
    if (!isAromatic && isShapedAt(smiles, ranks, from, to) && isShapedAt(smiles, ranks, to, from))
      checkSigns(smiles, [from, to], [first, second], places, called)
    warnings.push(`has / or \\ at ${called}, where they change nothing.`)
  } else if (sides) warnings.push(`has / or \\ at only one end of ${called}, so its sides are not known.`)
}

/** The sides that the library drew are those of the signs. */
function checkDrawnSides([from, to]: [number, number], [first, second]: (Sign | undefined)[], sides: Sides) {
  if (!first || !second) return different()
  if ((isGivenAbove(first, from, sides.atoms[0]) === isGivenAbove(second, to, sides.atoms[1])) !== sides.isSame)
    different()
}

/** The signs of a double bond that the library drew with no sides of its own, against the places. */
function checkSigns(
  smiles: Smiles,
  [from, to]: [number, number],
  [first, second]: [Sign, Sign],
  places: readonly Point[],
  called: string,
) {
  // The library does not look at the signs in a small ring.
  const side = sideOf(places, from, to)
  const [a, b] = [first.from === from ? first.to : first.from, second.from === to ? second.to : second.from]
  const isSame = side(a) > 0 === side(b) > 0
  const ring = ringAround(smiles, from, to)
  if ((isAbove(first, from) === isAbove(second, to)) !== isSame)
    different(
      ring && ring < 8
        ? `${called} is trans in a ring of ${ring} atoms, and we cannot draw that`
        : `we cannot draw the sides of ${called}`,
    )
}

/** The numbers of each molecule that we asked for. It takes the library long, and each double bond asks. Only the kind of a bond changes later, and it changes no number. */
const knownRanks = new WeakMap<Molecule, number[]>()

/** A number for each atom. Two atoms with the same number have the same atoms and bonds around them, all the way. */
export function ranksOf(molecule: Molecule): number[] {
  let ranks = knownRanks.get(molecule)
  if (!ranks) {
    const copy = molecule.getCompactCopy()
    copy.ensureHelperArrays(Molecule.cHelperSymmetrySimple)
    ranks = Array.from({ length: molecule.getAllAtoms() }, (_, at) => copy.getSymmetryRank(at))
    knownRanks.set(molecule, ranks)
  }
  return ranks
}

/** The number of atoms in the smallest ring with this bond. 0 when there is none. */
function ringAround({ atoms }: Smiles, from: number, to: number): number {
  const steps = new Map([[from, 1]])
  for (const [at, far] of steps)
    for (const next of atoms[at]!.joins)
      if (next !== own && !steps.has(next) && !(at === from && next === to)) steps.set(next, far + 1)
  return steps.get(to) ?? 0
}

/** The sides of the first atom at each end, as the drawing shows them. */
export function sidesOf(
  molecule: Molecule,
  places: readonly Point[],
  from: number,
  next: number,
  to: number,
  before: number,
): Sides | undefined {
  const side = sideOf(places, from, to)
  const ends = [besideOf(molecule, from, next), besideOf(molecule, to, before)]
  const [first, second] = ends.map((each) => each[0])
  if (first === undefined || second === undefined) return undefined
  // Under a tenth of a bond, a person cannot see the side. And two parts on one side are not a drawing of a double bond.
  for (const end of ends)
    if (end.some((at) => Math.abs(side(at)) < unit / 10) || (end.length > 1 && side(end[0]!) > 0 === side(end[1]!) > 0))
      different()
  return { atoms: [first, second], isSame: side(first) > 0 === side(second) > 0 }
}

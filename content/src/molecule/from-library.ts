// What the library says about a molecule: its bonds, its small rings, and which atoms are (R) or (S).
import { Molecule } from 'openchemlib'
import type { Joined } from '../molecule-words.ts'
import { readSmiles, type Smiles } from '../smiles.ts'
import { checkAtoms } from './atoms.ts'
import { parse } from './places.ts'
import { sidesOf } from './sides.ts'
import { different, placeOf, type Point } from './shared.ts'

const { cBondTypeCross: cross } = Molecule

/**
 * The (R) and (S) of each atom. An atom that is different only because its two sides mirror each other, as in the middle of ribitol, has
 * (r) or (s). Its letter is the same in the mirror, and the library writes a capital one. So we ask it for the mirror too.
 */
export function lettersOf(source: string, { atoms }: Smiles, molecule: Molecule): string[] {
  const capitals = (of: Molecule) =>
    atoms.map(
      (_, at) =>
        ({ [Molecule.cAtomCIPParityRorM]: 'R', [Molecule.cAtomCIPParitySorP]: 'S' })[of.getAtomCIPParity(at)] ?? '',
    )
  const letters = capitals(molecule)
  if (letters.filter(Boolean).length < 3) return letters
  const turned = source.replace(/@@?/g, (turn) => (turn === '@' ? '@@' : '@'))
  const mirror = parse(turned)
  const read = readSmiles(turned)
  if ('mistake' in read) return different()
  checkAtoms(read, mirror)
  return capitals(mirror).map((letter, at) => (letter === letters[at] ? letter.toLowerCase() : letters[at]!))
}

/** A bond of the drawing, with its wedge, its sides and its (E) or (Z). */
export function joinedOf(molecule: Molecule, bond: number, places: readonly Point[]): Joined {
  const [from, to] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
  const joined: Joined = {
    from,
    to,
    order: molecule.getBondOrder(bond),
    isAromatic: molecule.isAromaticBond(bond),
    place: placeOf(molecule, bond),
    letter: '',
  }
  if (joined.order !== 2 || joined.isAromatic) return joined
  if (molecule.getBondType(bond) === cross) return { ...joined, sides: 'unknown' }
  const ring = molecule.getBondRingSize(bond)
  const parity = molecule.getBondParity(bond)
  if ((parity !== Molecule.cBondParityEor1 && parity !== Molecule.cBondParityZor2) || (ring && ring < 8)) return joined
  const sides = sidesOf(molecule, places, from, to, to, from)
  const letter =
    { [Molecule.cBondCIPParityEorP]: 'E', [Molecule.cBondCIPParityZorM]: 'Z' }[molecule.getBondCIPParity(bond)] ?? ''
  return sides ? { ...joined, letter, sides } : joined
}

/** The small rings, each as its atoms. */
export function ringsOf(molecule: Molecule, count: number): number[][] {
  const rings = molecule.getRingSet()
  return Array.from({ length: rings.getSize() }, (_, ring) => rings.getRingAtoms(ring)).filter((ring) =>
    ring.every((at) => at < count),
  )
}

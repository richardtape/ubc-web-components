// Whether the wedges around an atom show the turn that the source says with @ or @@.
import type { Molecule } from 'openchemlib'
import { calledOf, own, type Smiles } from '../smiles.ts'
import { different, placeOf, type Point } from './shared.ts'

type Vector = [number, number, number]

/** What the source says about the atoms around `at`, against the places and the wedges of the drawing. */
export function checkTurn(
  { atoms }: Smiles,
  molecule: Molecule,
  at: number,
  places: readonly Point[],
  hydrogens: number[],
  warnings: string[],
) {
  const { turn, joins } = atoms[at]!
  const wedges = new Map<number, number>()
  for (let i = 0; i < molecule.getAllConnAtoms(at); i++) {
    const bond = molecule.getConnBond(at, i)
    if (molecule.getBondAtom(0, bond) !== at) continue
    const place = placeOf(molecule, bond)
    if (place) wedges.set(molecule.getBondAtom(1, bond), place === 'front' ? 1 : -1)
  }
  if (!turn) return wedges.size ? different() : undefined
  if (!wedges.size) return void warnings.push(`has @ at ${calledOf(atoms, at)}, where it changes nothing.`)
  const [x, y] = places[at]!
  const away = (other: number): [number, number, number] => {
    const [ox, oy] = places[other]!
    const long = Math.hypot(ox - x, oy - y) || 1
    return [(ox - x) / long, (y - oy) / long, wedges.get(other) ?? 0] // up is positive, as in mathematics
  }
  const known = joins.map((each) => {
    if (each !== own) return away(each)
    return hydrogens.length ? away(molecule.getBondAtom(1, hydrogens[0]!)) : undefined
  })
  // A hydrogen or a pair of electrons that is not drawn is opposite to the three others.
  const rest = known
    .filter((each) => !!each)
    .reduce((sum, each) => [sum[0] - each[0], sum[1] - each[1], sum[2] - each[2]], [0, 0, 0])
  const [a, b, c, d] = known.map((each) => each ?? rest) as [Vector, Vector, Vector, Vector]
  const [p, q, r] = [b, c, d].map((each) => [each[0] - a[0], each[1] - a[1], each[2] - a[2]]) as [
    Vector,
    Vector,
    Vector,
  ]
  const volume =
    p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])
  // Seen from the first, the others go anticlockwise for @.
  if (Math.abs(volume) < 0.05 || volume < 0 !== (turn === '@')) different()
}

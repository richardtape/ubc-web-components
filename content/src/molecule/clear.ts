// Whether a person can read the drawing: hidden bonds, bonds that cross, and atoms or letters that stand on others.
import type { Molecule } from 'openchemlib'
import { boxOf, touches } from './boxes.ts'
import type { Label, Raw } from './letters.ts'
import { farFrom, sideOf, type Point } from './shared.ts'

/** The least length of a bond that a person sees between two letters. */
export const leastSeen = 3
/** How much of the line between two atoms has ink on it. The short lines of a dashed bond stand across it, so this looks at how far they go. */
export function seenOf({ at, ink }: Raw, from: number, to: number): number {
  const [[ax, ay], [bx, by]] = [at[from]!, at[to]!]
  const long = Math.hypot(bx - ax, by - ay) || 1
  const side = sideOf(at, from, to)
  const along = ([x, y]: Point) => ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long
  // A line can end a little beyond the atom. One that has its middle there is of the next bond.
  const seen = ink
    .filter((points) => points.every((each) => Math.abs(side(each)) < 6))
    .map((points) => points.map(along))
    .filter((all) => {
      const middle = (Math.max(...all) + Math.min(...all)) / 2
      return middle > 0 && middle < long
    })
    .flat()
    .map((each) => Math.min(long, Math.max(0, each)))
  return seen.length ? Math.max(...seen) - Math.min(...seen) : 0
}

/** The number of pairs of bonds that cross. */
export function crossingsOf(molecule: Molecule, places: readonly Point[]): number {
  const bonds = Array.from(
    { length: molecule.getAllBonds() },
    (_, bond) => [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)] as const,
  )
  const turn = (a: number, b: number, c: number) =>
    (places[b]![0] - places[a]![0]) * (places[c]![1] - places[a]![1]) -
    (places[b]![1] - places[a]![1]) * (places[c]![0] - places[a]![0])
  let count = 0
  for (const [i, [a, b]] of bonds.entries())
    for (const [c, d] of bonds.slice(0, i)) {
      if (
        a !== c &&
        a !== d &&
        b !== c &&
        b !== d &&
        turn(a, b, c) * turn(a, b, d) < 0 &&
        turn(c, d, a) * turn(c, d, b) < 0
      )
        count++
    }
  return count
}

/** Atoms that stand on another atom, or on a bond that is not theirs. There the drawing shows a bond that is not in the molecule. */
export function crowdedIn(molecule: Molecule, places: readonly Point[], lettered: ReadonlySet<number>): number[] {
  const bonds = Array.from(
    { length: molecule.getAllBonds() },
    (_, bond) => [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)] as const,
  )
  return places.flatMap(([x, y], at) => {
    if (
      places.some(
        ([ox, oy], other) =>
          other !== at && Math.hypot(x - ox, y - oy) < (lettered.has(at) && lettered.has(other) ? 10 : 5),
      )
    )
      return [at]
    return bonds.some(([a, b]) => {
      if (a === at || b === at) return false
      return farFrom([x, y], [places[a]!, places[b]!]) < (lettered.has(at) ? 6 : 3)
    })
      ? [at]
      : []
  })
}

/** Atoms with letters that stand on the letters of another atom. The sign of a charge is not here, because it goes to a free place later. */
export function coveredIn({ texts }: Raw, labels: readonly Label[], room: number): number[] {
  const all = texts.flatMap((each, i) =>
    labels[i]!.what === 'charge' ? [] : [{ atom: labels[i]!.atom, box: boxOf(each) }],
  )
  return all.flatMap(({ atom, box }) =>
    all.some((other) => other.atom !== atom && touches(box, other.box, room)) ? [atom] : [],
  )
}

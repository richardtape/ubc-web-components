// The band of `mark`: where it goes, and whether a box stands on the line around it.
import type { Molecule } from 'openchemlib'
import type { Joined } from '../molecule-words.ts'
import type { Box } from './boxes.ts'
import type { Label } from './letters.ts'
import { farFrom, short, type Point } from './shared.ts'

/** How wide the band of a mark is, in the units of the drawing. */
export const bandWidth = 25
/** The band: the path, the ends of its parts, and its parts. */
export type Band = { path: string; reach: Point[]; parts: (readonly [Point, Point])[] }

/** The atoms beside each atom. */
export function aroundOf(molecule: Molecule, atoms: number): number[][] {
  const around = Array.from({ length: atoms }, (): number[] => [])
  for (let bond = 0; bond < molecule.getAllBonds(); bond++) {
    const [a, b] = [molecule.getBondAtom(0, bond), molecule.getBondAtom(1, bond)]
    around[a]!.push(b)
    around[b]!.push(a)
  }
  return around
}

/** The band goes along the bonds between marked atoms, and to their hydrogens. `count` is the number of atoms of the source. */
export function bandOf(
  at: readonly Point[],
  around: readonly number[][],
  joined: readonly Joined[],
  marked: ReadonlySet<number>,
  labels: readonly Label[],
  boxes: readonly Box[],
  count: number,
): Band {
  let path = ''
  const reach: Point[] = []
  const parts: (readonly [Point, Point])[] = []
  if (marked.size) {
    const go = (points: Point[]) => {
      path += points.map((each, i) => `${i ? 'L' : 'M'}${each.map(short).join(' ')}`).join('')
      reach.push(...points)
      parts.push([points[0]!, points[1]!])
    }
    for (const { from, to } of joined) if (marked.has(from) && marked.has(to)) go([at[from]!, at[to]!])
    for (const each of marked) {
      const [x, y] = at[each]!
      go([
        [x, y],
        [x + 0.01, y],
      ])
      for (const other of around[each]!) if (other >= count) go([[x, y], at[other]!])
    }
    for (const [i, { atom, what }] of labels.entries())
      if ((what === 'hydrogen' || what === 'count') && marked.has(atom)) {
        const { left, right, top, bottom } = boxes[i]!
        go([at[atom]!, [(left + right) / 2, (top + bottom) / 2]])
      }
  }
  return { path, reach, parts }
}

/** Whether the line around the band goes through a box: a part of the box is inside the band, and a part is outside. */
export function isOnRing(parts: Band['parts'], { left, top, right, bottom }: Box): boolean {
  const near = parts.filter((part) => farFrom([(left + right) / 2, (top + bottom) / 2], part) < bandWidth)
  if (!near.length) return false
  const far = [left, (left + right) / 2, right].flatMap((x) =>
    [top, (top + bottom) / 2, bottom].map((y) => Math.min(...near.map((part) => farFrom([x, y], part)))),
  )
  return Math.min(...far) < bandWidth / 2 + 1 && Math.max(...far) > bandWidth / 2 - 2.5
}

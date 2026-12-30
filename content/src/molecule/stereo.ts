// The places of the letters of `stereo`.
import type { Joined, Shown } from '../molecule-words.ts'
import { isOnRing, type Band } from './band.ts'
import { bestPlace, boxOf, type Box } from './boxes.ts'
import type { Raw, Text } from './letters.ts'
import type { Point } from './shared.ts'

/** The middle of each gap between bonds, the widest first, as angles. */
function gapsOf(at: readonly Point[], around: readonly number[], atom: number): number[] {
  const angles = around
    .map((other) => Math.atan2(at[other]![1] - at[atom]![1], at[other]![0] - at[atom]![0]))
    .sort((a, b) => a - b)
  // The middle of each gap between bonds, the widest first.
  const gaps = angles
    .map((angle, i) => {
      const next = angles[i + 1] ?? angles[0]! + 2 * Math.PI
      return { wide: next - angle, middle: (angle + next) / 2 }
    })
    .sort((a, b) => b.wide - a.wide)
  return gaps.flatMap(({ wide, middle }) => [0, 0.15, -0.15].map((turn) => middle + turn * wide))
}

const step = (from: Point, angle: number, far: number): Point => [
  from[0] + Math.cos(angle) * far,
  from[1] + Math.sin(angle) * far,
]

/** The places around a point, the good directions first, then all others. */
function placesAround(from: Point, angles: number[]): Point[] {
  const round = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12)
  return [[12, 14, 16], angles, [12, 14, 16, 18, 20, 22], round].reduce<Point[]>(
    (all, each, i, lists) =>
      i % 2 ? [...all, ...lists[i - 1]!.flatMap((long) => each.map((angle) => step(from, angle, long)))] : all,
    [],
  )
}

/** The letters of (R), (S), (E) and (Z), each where it is clear. It adds their boxes to `boxes`. */
export function stereoOf(
  raw: Raw,
  around: readonly number[][],
  shown: readonly Shown[],
  joined: readonly Joined[],
  boxes: Box[],
  parts: Band['parts'],
): Text[] {
  const { at } = raw
  const letters: Text[] = []
  // What can have a letter: an atom, or the middle of a double bond.
  const middleOf = ({ from, to }: Joined): Point => [(at[from]![0] + at[to]![0]) / 2, (at[from]![1] + at[to]![1]) / 2]
  const owners = [
    ...shown.flatMap(({ letter }, atom) => (letter ? [at[atom]!] : [])),
    ...joined.filter(({ letter }) => letter).map(middleOf),
  ]
  /** A letter is nearer to its own place than to any other that has one. */
  const write = (text: string, from: Point, angles: number[]) => {
    const far = ([x, y]: Point, [ox, oy]: Point) => Math.hypot(x - ox, y - oy)
    const places = placesAround(from, angles)
    const own = places.filter((place) =>
      owners.every((other) => other === from || far(other, from) < 0.1 || far(place, from) + 4 < far(place, other)),
    )
    const letter = bestPlace(
      raw,
      (own.length ? own : places).map(([x, y]) => ({ x, y: y + 4, size: 11, text, isCentred: true })),
      boxes,
      undefined,
      (box) => isOnRing(parts, box),
    )
    letters.push(letter)
    boxes.push(boxOf(letter))
  }
  for (const [atom, { letter }] of shown.entries())
    if (letter) write(`(${letter})`, at[atom]!, gapsOf(at, around[atom]!, atom))
  for (const bond of joined)
    if (bond.letter) {
      const angle = Math.atan2(at[bond.to]![1] - at[bond.from]![1], at[bond.to]![0] - at[bond.from]![0]) + Math.PI / 2
      write(`(${bond.letter})`, middleOf(bond), [angle, angle + Math.PI])
    }
  return letters
}

// The space that each letter takes, and how much of the drawing a box covers.
import type { Text } from './letters.ts'
import { minus, type Point } from './shared.ts'

/** The space that a letter takes. */
export type Box = { left: number; top: number; right: number; bottom: number }

/** The widths of letters in Arial, for a size of 1. All others are 0.56. */
const widths = [
  [/[CHNRDKU]/, 0.72],
  [/[OGQ]/, 0.78],
  [/[ABEPSVXY]/, 0.67],
  [/[FTZ]/, 0.61],
  [/[Mm]/, 0.83],
  [/W/, 0.94],
  [/[Iiltf]/, 0.28],
  [/[()r]/, 0.33],
  [/[+\u2212]/, 0.58],
] as const
const widthOf = (text: string) =>
  [...text].reduce((sum, each) => sum + (widths.find(([letter]) => letter.test(each))?.[1] ?? 0.56), 0)
/** The box of a letter, from the widths of Arial. */
export const boxOf = ({ x, y, size, text, isCentred }: Text): Box => {
  const width = widthOf(text) * size
  const left = isCentred ? x - width / 2 : x
  // A plus and a minus are lower than a letter.
  return {
    left,
    right: left + width,
    top: y - (/^[+\u2212]$/.test(text) ? 0.56 : 0.73) * size,
    bottom: y - (text === '+' ? 0.08 : text === minus ? 0.25 : 0) * size,
  }
}

/** Whether two boxes are closer than `room`. */
export const touches = (a: Box, b: Box, room = 0.4) =>
  a.left < b.right + room && b.left < a.right + room && a.top < b.bottom + room && b.top < a.bottom + room

/** The space between a box and the nearest of some others. */
export const nearest = (box: Box, others: readonly Box[]) =>
  others.reduce(
    (least, each) =>
      Math.min(
        least,
        Math.hypot(
          Math.max(0, box.left - each.right, each.left - box.right),
          Math.max(0, box.top - each.bottom, each.top - box.bottom),
        ),
      ),
    Infinity,
  )

/** How much of the ink and of the letters a box covers. `room` is half a line, and a little. */
export function coverOf(
  box: Box,
  ink: readonly Point[][],
  letters: readonly Box[],
  dots: readonly Point[],
  room = 1.3,
): number {
  let cover = letters.filter((each) => touches(box, each)).length * 10
  const isIn = (x: number, y: number) =>
    x > box.left - room && x < box.right + room && y > box.top - room && y < box.bottom + room
  for (const points of ink)
    for (const [i, [x, y]] of points.entries()) {
      const [fromX, fromY] = points[i - 1] ?? [x, y]
      if (
        Math.max(x, fromX) < box.left - room ||
        Math.min(x, fromX) > box.right + room ||
        Math.max(y, fromY) < box.top - room ||
        Math.min(y, fromY) > box.bottom + room
      )
        continue
      const steps = Math.ceil(Math.hypot(x - fromX, y - fromY)) || 1
      for (let step = 0; step <= steps; step++)
        if (isIn(fromX + ((x - fromX) * step) / steps, fromY + ((y - fromY) * step) / steps)) cover++
    }
  return cover + dots.filter(([x, y]) => isIn(x, y)).length * 5
}

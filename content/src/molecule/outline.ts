// The line around the band of `mark`, as paths.
import { farFrom, type Point } from './shared.ts'

/** A piece of a contour. `points` are only for the area. */
type Piece = { from: Point; to: Point; line: string; points: Point[] }
type Part = readonly [Point, Point]

const write = (point: Point) => point.map((each) => Math.round(each * 10) / 10).join(' ')

/** The line around a band that is `radius` wide on each side of these parts. Each part has two sides and two round ends. What is inside another part goes.
 * It has no contour inside a ring of atoms: that one looks like more bonds. Each contour is closed, so the styles can fill it.
 * It is more than one path when it is long, because safe.ts takes at most 20,000 characters in one. */
export function ringOf(all: readonly Part[], radius: number): string[] {
  const isDot = ([a, b]: Part) => Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.1
  const lines = all.filter((each) => !isDot(each))
  const parts = [
    ...lines,
    ...all.filter(
      (dot) =>
        isDot(dot) && !lines.some((line) => line.some(([x, y]) => Math.hypot(x - dot[0][0], y - dot[0][1]) < 0.1)),
    ),
  ]
  /** The pieces of the contours, all in one direction. */
  const pieces: Piece[] = []
  for (const i of parts.keys()) addPieces(parts, i, radius, pieces)
  return contoursOf(pieces)
}

/** The pieces of the sides and ends of one part that are not inside another part. */
function addPieces(parts: readonly Part[], i: number, radius: number, pieces: Piece[]) {
  const [a, b] = parts[i]!
  const near = parts.flatMap((part, at) =>
    at !== i &&
    [0, 1].every(
      (axis) =>
        Math.min(part[0][axis]!, part[1][axis]!) - Math.max(a[axis]!, b[axis]!) < 2 * radius + 1 &&
        Math.min(a[axis]!, b[axis]!) - Math.max(part[0][axis]!, part[1][axis]!) < 2 * radius + 1,
    )
      ? [{ part, isBefore: at < i }]
      : [],
  )
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
  const around = (from: Point, turn: number): Point => [
    from[0] + Math.cos(angle + turn) * radius,
    from[1] + Math.sin(angle + turn) * radius,
  ]
  const side =
    (from: Point, to: Point) =>
    (t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
  const half = Math.PI / 2
  // Where two ends are the same circle, only the first part draws it.
  const isOut = (point: Point) =>
    near.every(({ part, isBefore }) => farFrom(point, part) > radius + (isBefore ? 0.02 : -0.02))
  for (const [at, steps, isRound] of [
    [side(around(a, half), around(b, half)), 60, false],
    [(t: number) => around(b, half - t * Math.PI), 24, true],
    [side(around(b, -half), around(a, -half)), 60, false],
    [(t: number) => around(a, -half - t * Math.PI), 24, true],
  ] as const)
    for (const run of runsOf(at, steps, isOut)) {
      const [from, to] = [run[0]!, run.at(-1)!]
      pieces.push({ from, to, line: `${isRound ? `A${radius} ${radius} 0 0 0 ` : 'L'}${write(to)}`, points: run })
    }
}

/** The stretches of a side or end, from 0 to 1, that are outside all other parts. */
function runsOf(at: (t: number) => Point, steps: number, isOut: (point: Point) => boolean): Point[][] {
  /** The place between two steps where it goes into another part. */
  const edge = (out: number, inside: number) => {
    for (let i = 0; i < 6; i++) {
      const middle = (out + inside) / 2
      if (isOut(at(middle))) out = middle
      else inside = middle
    }
    return out
  }
  const runs: Point[][] = []
  let run: Point[] = []
  const end = () => {
    if (run.length > 1) runs.push(run)
    run = []
  }
  for (let step = 0; step <= steps; step++) {
    const [t, before] = [step / steps, (step - 1) / steps]
    if (isOut(at(t))) {
      if (!run.length && step) run.push(at(edge(t, before)))
      run.push(at(t))
    } else if (run.length) {
      run.push(at(edge(before, t)))
      end()
    }
  }
  end()
  return runs
}

/** Joins the pieces to closed contours, and leaves out those inside the band. */
function contoursOf(pieces: Piece[]): string[] {
  const ring = ['']
  const far = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])
  for (let first = pieces.shift(); first; first = pieces.shift()) {
    const contour = [first]
    // The next piece begins where the last one ends. The contour is closed when nothing begins nearer than its own first point.
    for (;;) {
      const { to } = contour.at(-1)!
      let next = -1
      let least = far(to, first.from)
      for (const [at, { from }] of pieces.entries())
        if (far(to, from) < least) {
          next = at
          least = far(to, from)
        }
      if (next < 0) break
      contour.push(...pieces.splice(next, 1))
    }
    // A contour inside the band goes the other way round, so its area has the other sign.
    const points = contour.flatMap((each) => each.points)
    const area = points.reduce((sum, [x, y], at) => {
      const [nextX, nextY] = points[(at + 1) % points.length]!
      return sum + x * nextY - nextX * y
    }, 0)
    if (area > 0) continue
    if (ring.at(-1)!.length > 9000) ring.push('')
    ring[ring.length - 1] += `M${write(first.from)}${contour.map(({ line }) => line).join('')}Z`
  }
  return ring
}

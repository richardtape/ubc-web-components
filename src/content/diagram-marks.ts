// Where the marks of a box stand: its number, the tag "Here", and the "!" of a warning. No mark covers words or another mark. When the
// place that people expect is not free, the mark moves outward, and then to another side of the box.

export type Rect = { x: number; y: number; right: number; bottom: number }
/** A box that gets marks. `points` are the corners of its shape. */
export type Spot = {
  rect: Rect
  points: readonly (readonly [number, number])[]
  number: number
  isHere: boolean
  isAlert: boolean
}
export type Mark = { kind: 'number' | 'here' | 'alert'; rect: Rect; says: string }

export const join = (a: Rect, b: Rect): Rect => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
})
/** The size of what two of them share. `room` is what must stay free between them. */
const shared = (a: Rect, b: Rect, room = 0) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x) + room) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) + room)
const holds = (a: Rect, b: Rect) => a.x <= b.x && a.y <= b.y && a.right >= b.right && a.bottom >= b.bottom

const radius = 11
const tag = { width: 42, height: 20 }

/** Where the edge of a shape is, on the way from its middle to a corner of the rectangle around it. A rectangle gives that corner. */
function onEdge({ rect, points }: Spot, corner: readonly [number, number]): readonly [number, number] {
  const [mx, my] = [(rect.x + rect.right) / 2, (rect.y + rect.bottom) / 2]
  const [dx, dy] = [corner[0] - mx, corner[1] - my]
  let far = 0
  points.forEach(([ax, ay], at) => {
    const [bx, by] = points[(at + 1) % points.length]!
    const across = dx * (by - ay) - dy * (bx - ax)
    if (Math.abs(across) < 1e-9) return
    const along = ((ax - mx) * (by - ay) - (ay - my) * (bx - ax)) / across
    const share = ((ax - mx) * dy - (ay - my) * dx) / across
    if (along > far && along <= 1.0001 && share >= -1e-6 && share <= 1 + 1e-6) far = along
  })
  return far ? [mx + dx * far, my + dy * far] : corner
}

const disc = (x: number, y: number): Rect => ({ x: x - radius, y: y - radius, right: x + radius, bottom: y + radius })
/** Places for a disc, the best first. `side` is -1 for the left. */
function discs(spot: Spot, side: -1 | 1): Rect[] {
  const { x, y, right, bottom } = spot.rect
  const [edge, other] = side < 0 ? [x, right] : [right, x]
  const [top, low, far, deep] = [
    onEdge(spot, [edge, y]),
    onEdge(spot, [edge, bottom]),
    onEdge(spot, [other, y]),
    onEdge(spot, [other, bottom]),
  ]
  const steps = [0, 4, 8, 12]
  return [
    ...steps.map((by) => disc(top[0] + side * by, top[1] - by * 0.75)),
    ...steps.map((by) => disc(top[0], top[1] - by)),
    ...steps.map((by) => disc(edge + side * by, (y + bottom) / 2)),
    ...steps.map((by) => disc(low[0] + side * by, low[1] + by * 0.75)),
    ...steps.map((by) => disc(far[0] - side * by, far[1] - by * 0.75)),
    ...steps.map((by) => disc(deep[0] - side * by, deep[1] + by * 0.75)),
  ]
}
/** Places for the tag "Here". */
function tags(spot: Spot): Rect[] {
  const { x, y, right, bottom } = spot.rect
  const at = (left: number, top: number): Rect => ({
    x: left,
    y: top,
    right: left + tag.width,
    bottom: top + tag.height,
  })
  const { width, height } = tag
  const [mx, my] = [(x + right) / 2, (y + bottom) / 2]
  // On a diamond or a circle, the corner of the rectangle is far from the shape.
  const [edge, top] = onEdge(spot, [right, y])
  const isCorner = right - edge < 6
  return [
    ...(isCorner ? [] : [2, 6, 10].map((by) => at(edge + by - 6, top - height - by + 4))),
    ...[right - width + 8, right - width - 14, right - 14, x + 14, x - 8, mx - width / 2].flatMap((left) =>
      [y - height + 7, y - height + 3, y - height - 1].map((top) => at(left, top)),
    ),
    ...[right - width + 8, x - 8, mx - width / 2].flatMap((left) =>
      [bottom - 7, bottom - 3, bottom + 1].map((top) => at(left, top)),
    ),
    ...[right - 6, right + 2, x - width + 6, x - width - 2].map((left) => at(left, my - height / 2)),
  ]
}

/** The places of all marks, for each box. */
export function placeMarks(
  spots: readonly Spot[],
  {
    words,
    arrows,
    routes,
  }: { words: readonly Rect[]; arrows: readonly Rect[]; routes: readonly (readonly (readonly [number, number])[])[] },
): Mark[][] {
  const taken: Rect[] = []
  const lines = routes.flatMap((route) =>
    route.slice(1).map(([x, y], at): Rect => {
      const [fromX, fromY] = route[at]!
      return { x: Math.min(x, fromX), y: Math.min(y, fromY), right: Math.max(x, fromX), bottom: Math.max(y, fromY) }
    }),
  )
  const near = (all: readonly Rect[], { x, y, right, bottom }: Rect) =>
    all.filter((each) => shared(each, { x: x - 60, y: y - 40, right: right + 60, bottom: bottom + 40 }, 1) > 0)
  const best = (spot: Spot, places: Rect[]): Rect => {
    const solid = near(words, spot.rect).concat(near(taken, spot.rect))
    const [heads, paths] = [near(arrows, spot.rect), near(lines, spot.rect)]
    const others = near(
      spots.map((each) => each.rect),
      spot.rect,
    ).filter((each) => !holds(each, spot.rect))
    const count = (all: Rect[], place: Rect, room: number) => all.filter((each) => shared(each, place, room) > 0).length
    let least = Infinity
    let found = places[0]!
    places.forEach((place, at) => {
      const cost =
        at +
        count(solid, place, 2) * 1000 +
        count(heads, place, 0) * 60 +
        count(others, place, 0) * 20 +
        (count(paths, place, 0.5) ? 10 : 0)
      if (cost < least) [least, found] = [cost, place]
    })
    taken.push(found)
    return found
  }
  const marks: Mark[][] = spots.map(() => [])
  // The few come first, because they have fewer free places.
  spots.forEach((spot, at) => {
    if (spot.isHere) marks[at]!.push({ kind: 'here', rect: best(spot, tags(spot)), says: 'Here' })
  })
  spots.forEach((spot, at) => {
    if (spot.isAlert) marks[at]!.push({ kind: 'alert', rect: best(spot, discs(spot, 1)), says: '!' })
  })
  spots.forEach((spot, at) =>
    marks[at]!.unshift({ kind: 'number', rect: best(spot, discs(spot, -1)), says: String(spot.number) }),
  )
  return marks
}

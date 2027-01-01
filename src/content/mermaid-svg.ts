// What Mermaid writes, made into what a page can have. It reads the SVG of Mermaid as a tree, gives each colour its role, takes away
// what `notAllowed` refuses, and puts the marks on the boxes. After an update of Mermaid, look here: a colour with no role is a failed test.
import { tableMeasurer } from '@mermaid-js/core/text/runtime'
import { join, placeMarks, type Mark, type Rect, type Spot } from './diagram-marks.ts'
import { escape, unescape } from './safe.ts'

type Part = { name: string; at: Map<string, string>; in: (Part | string)[] }
type Point = readonly [x: number, y: number]
const isPart = (each: Part | string): each is Part => typeof each !== 'string'

// ---- The roles of the colours

/** The role of each colour of Mermaid in our five types. `diagram.spec.ts` compares this with the tables of Mermaid. */
export const roles: Record<string, string> = {}
for (const [role, names] of Object.entries({
  box: 'mainBkg stateBkg actorBkg rowOdd rowEven labelBoxBkgColor activationBkgColor',
  'box-text':
    'nodeTextColor stateLabelColor primaryTextColor actorTextColor classText erRowOddTextColor erRowEvenTextColor labelTextColor',
  edge: 'nodeBorder actorBorder labelBoxBorderColor actorLineColor activationBorderColor',
  line: 'lineColor arrowheadColor signalColor transitionColor flowchartSymbolColor',
  text: 'textColor titleColor loopTextColor signalTextColor noteTextColor compositeTitleColor transitionLabelColor flowchartEdgeLabelColor stateEdgeLabelColor classEdgeLabelColor erEdgeLabelColor',
  ground:
    'background edgeLabelBackground flowchartEdgeLabelBackground stateEdgeLabelBackground classEdgeLabelBackground erEdgeLabelBackground erMarkerFill',
  area: 'clusterBkg rectBkgColor compositeBackground compositeTitleBackground altBackground canvasBkg canvasNodeBkg',
  group: 'clusterBorder',
  note: 'noteBkgColor',
  'note-edge': 'noteBorderColor',
  'number-text': 'sequenceNumberColor',
}))
  for (const each of names.split(' ')) roles[each] = role

const paint = (role: string) => `var(--_dia-${role})`
const thick = 'var(--_dia-thick)'

// ---- Reading and writing

const tag = /<(\/?)([\w:]+)((?: [\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g
function parse(svg: string): Part {
  const root: Part = { name: '', at: new Map(), in: [] }
  const open = [root]
  for (const [, end, name = '', written = '', closed, words] of svg.matchAll(tag)) {
    const inside = open.at(-1)!
    if (words) inside.in.push(unescape(words))
    else if (end) open.pop()
    else {
      const part: Part = { name, at: new Map(), in: [] }
      for (const [, each = '', value = ''] of written.matchAll(/ ([\w:-]+)="([^"]*)"/g))
        part.at.set(each, unescape(value))
      inside.in.push(part)
      if (!closed) open.push(part)
    }
  }
  return root.in.find(isPart)!
}

/** The attributes that stay: the place, the size and the paint of a shape. */
const kept = new Set(
  'class d points x y x1 x2 y1 y2 cx cy r rx ry width height transform fill stroke stroke-width stroke-dasharray stroke-linecap stroke-linejoin text-anchor font-weight font-style font-size text-decoration'.split(
    ' ',
  ),
)
const write = (part: Part): string => {
  const attributes = [...part.at].map(([each, value]) => ` ${each}="${escape(value)}"`).join('')
  const inside = part.in.map((each) => (isPart(each) ? write(each) : escape(each))).join('')
  return inside ? `<${part.name}${attributes}>${inside}</${part.name}>` : `<${part.name}${attributes}/>`
}

// ---- Places and sizes

const numbers = (value = '') => (value.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
const shift = ({ x, y, right, bottom }: Rect, [dx, dy]: Point): Rect => ({
  x: x + dx,
  y: y + dy,
  right: right + dx,
  bottom: bottom + dy,
})
const around = (points: readonly Point[]): Rect | undefined => {
  if (!points.length) return
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)]
  return { x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) }
}
/** The points of a path. Mermaid writes only capital letters. The end of a curve counts, and not its middle. */
function cornersOf(d: string): Point[] {
  const out: Point[] = []
  let [x, y] = [0, 0]
  for (const [, command = '', values] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const all = numbers(values)
    const step = { A: 7, C: 6, Q: 4, S: 4, H: 1, V: 1 }[command] ?? 2
    for (let at = 0; at + step <= all.length; at += step) {
      if (command === 'H') x = all[at]!
      else if (command === 'V') y = all[at]!
      else [x, y] = [all[at + step - 2]!, all[at + step - 1]!]
      out.push([x, y])
    }
  }
  return out
}
/** The corners of a shape, in the place of its group. */
function pointsOf({ name, at }: Part): Point[] {
  const of = (each: string) => Number(at.get(each) ?? 0)
  if (name === 'rect') {
    const [x, y, right, bottom] = [of('x'), of('y'), of('x') + of('width'), of('y') + of('height')]
    return [
      [x, y],
      [right, y],
      [right, bottom],
      [x, bottom],
    ]
  }
  if (name === 'circle' || name === 'ellipse') {
    const [rx, ry] = name === 'circle' ? [of('r'), of('r')] : [of('rx'), of('ry')]
    return Array.from(
      { length: 16 },
      (_, i) => [of('cx') + rx * Math.cos((i * Math.PI) / 8), of('cy') + ry * Math.sin((i * Math.PI) / 8)] as const,
    )
  }
  if (name === 'line')
    return [
      [of('x1'), of('y1')],
      [of('x2'), of('y2')],
    ]
  if (name === 'path') return cornersOf(at.get('d') ?? '')
  const all = numbers(at.get('points'))
  return Array.from({ length: all.length >> 1 }, (_, i) => [all[i * 2]!, all[i * 2 + 1]!] as const)
}

/** Characters that a font draws many times wider than Mermaid's table says, in em. */
const wide: Record<string, number> = {
  '\ufdfd': 10,
  '\ufdfa': 4,
  '\ufdfb': 2,
  '\u2e3a': 2,
  '\u2e3b': 3,
  '\ua9c5': 3,
  '\u0bf5': 3,
}
/** The width of words, from Mermaid's table. */
export const widthOf: typeof tableMeasurer.width = (text, font, style) =>
  (text.match(/[\ufdfa\ufdfb\ufdfd\u2e3a\u2e3b\ua9c5\u0bf5]/g) ?? []).reduce(
    (sum, each) => sum + wide[each]! * font.size,
    tableMeasurer.width(text, font, style),
  ) +
  // Firefox draws an emoji wider than the table says.
  (text.match(/\p{Extended_Pictographic}/gu)?.length ?? 0) * 0.3 * font.size

/** The room for the text spacing of WCAG 1.4.12, that a person can set. mermaid.ts adds it to each line. */
export const roomOf = (text: string, size: number) =>
  size * (0.12 * [...text].length + 0.16 * (text.match(/\s/g)?.length ?? 0))

/** The font that Mermaid measures with. The styles must draw with one of these, or words do not fit in their boxes. */
const family = 'Arimo, Arial, "Liberation Sans", Helvetica, sans-serif'
/** The lines of a `text`, and where each stands. */
function linesOf(text: Part): { words: string; rect: Rect }[] {
  const size = Number(text.at.get('font-size') ?? 16)
  const lines: { x: number; y: number; runs: [string, number][] }[] = []
  const walk = (part: Part, given: number) => {
    const style =
      given | (part.at.get('font-weight') === 'bold' ? 1 : 0) | (part.at.get('font-style') === 'italic' ? 2 : 0)
    if (part.at.has('y') || !lines.length)
      lines.push({ x: Number(part.at.get('x') ?? 0), y: Number(part.at.get('y') ?? 0), runs: [] })
    for (const each of part.in)
      if (isPart(each)) walk(each, style)
      else lines.at(-1)!.runs.push([each, style])
  }
  walk(text, 0)
  const anchor = text.at.get('text-anchor')
  return lines
    .filter(({ runs }) => runs.length)
    .map(({ x, y, runs }) => {
      const wide = runs.reduce((sum, [words, style]) => sum + widthOf(words, { family, size, weight: 400 }, style), 0)
      const left = anchor === 'middle' ? x - wide / 2 : anchor === 'end' ? x - wide : x
      return {
        words: runs.map(([words]) => words).join(''),
        rect: { x: left, y: y - size * 0.78, right: left + wide, bottom: y + size * 0.22 },
      }
    })
}

// ---- The drawing

/** A box that has a number. `id` is the `data-id` that Mermaid gives its group. */
export type Marked = {
  id: string
  name: string
  number: number
  marks: readonly string[]
  isHere: boolean
  isQuestion: boolean
}
export type Picture = {
  /** What stands in the `svg`. */
  inside: string
  x: number
  y: number
  width: number
  height: number
  /** Each line of words in it. The words of the marks are not there. */
  lines: string[]
  /** The names that a shape does not show. */
  silent: string[]
  /** The number of its tags. */
  parts: number
}
const shapes = /^(?:rect|circle|ellipse|polygon|path)$/
/** The outline of a box is its first shape. Some boxes have it in a group. */
const firstShape = (part: Part): Part | undefined => {
  for (const each of part.in)
    if (isPart(each)) {
      const found = shapes.test(each.name) ? each : firstShape(each)
      if (found) return found
    }
  return
}
/** What is around a part. `ground` has the filled shapes of the same box. */
type Around = { place: Point; ground: Rect[]; isBox: boolean }

/** What Mermaid wrote, as a drawing of ours. `unknown` gets each colour that has no role. */
export function rewrite(svg: string, boxes: readonly Marked[], unknown: (name: string) => void = () => {}): Picture {
  const root = parse(svg)
  const variables = new Map(
    (root.at.get('style') ?? '')
      .split(';')
      .map((each) => [each.slice(0, each.indexOf(':')), each.slice(each.indexOf(':') + 1)]),
  )
  /** The name that a page could set for this value: `mainBkg`. A value with no name stays as it is. */
  const nameOf = (value: string) =>
    /--mermaid-(\w+)/.exec(variables.get(/^var\((--_\w+)\)$/.exec(value)?.[1] ?? '') ?? value)?.[1] ?? value
  const byId = new Map(boxes.map((each) => [each.id, each]))
  const [lines, silent, words, arrows, routes, spots]: [string[], string[], Rect[], Rect[], Point[][], Spot[]] = [
    [],
    [],
    [],
    [],
    [],
    [],
  ]
  const owners: { part: Part; place: Point }[] = []
  /** The names of groups. They come last, because an arrow can cross one. */
  const titles: Part[] = []
  let parts = 2

  const colour = (value: string, isFill: boolean) => {
    if (value === 'none') return value
    const name = nameOf(value)
    const role = Object.hasOwn(roles, name) ? roles[name] : undefined
    if (!role) unknown(name)
    return paint(role ?? (isFill ? 'ground' : 'line'))
  }
  /** The attributes of a part, as ours. */
  const ownOf = (at: Map<string, string>, names: string[]) => {
    const own = new Map<string, string>()
    for (const [each, value] of at) {
      if (!kept.has(each)) continue
      const name = nameOf(value)
      if (each === 'class') {
        if (names.length) own.set('class', names.map((one) => `ubc-dia-${one}`).join(' '))
      } else if (each === 'fill' || each === 'stroke') own.set(each, colour(value, each === 'fill'))
      // The words have the size of the drawing, but the numbers beside a line between classes are smaller.
      else if (each === 'font-size') {
        if (name !== 'fontSize') own.set(each, name === 'classTerminalFontSize' ? '14' : value)
      } else if (each === 'stroke-width')
        own.set(
          each,
          name === 'strokeWidth' || names.some((one) => /^messageLine/.test(one))
            ? thick
            : // A thick arrow is thicker than the others in each look.
              name === '3.5'
              ? 'calc(var(--_dia-thick) + 2px)'
              : name === 'clusterStrokeWidth'
                ? '1.5'
                : value,
        )
      else own.set(each, value)
    }
    return own
  }

  const visit = (part: Part, given: Around): (Part | string)[] => {
    // `draw` writes the name. So a screen reader never gets two.
    if (/^(?:title|desc|style)$/.test(part.name)) return []
    parts++
    const { at } = part
    const names = (at.get('class') ?? '').split(/\s+/).filter((each) => /^[\w-]+$/.test(each))
    const is = (name: string) => names.includes(name)
    const [dx = 0, dy = 0] = numbers(/^translate\(([^)]*)\)$/.exec(at.get('transform') ?? '')?.[1])
    const place: Point = [given.place[0] + dx, given.place[1] + dy]
    const own = ownOf(at, names)
    const made: Part = { name: part.name, at: own, in: [] }
    const isGroup = is('node') || is('statediagram-cluster')
    const box = isGroup ? byId.get(at.get('data-id') ?? '') : undefined
    const inside: Around =
      isGroup || is('participant') || is('fragment') || is('edgeTerminals')
        ? { place, ground: [], isBox: true }
        : { ...given, place }

    if (shapes.test(part.name)) {
      let points = pointsOf(part)
      const [first, , , fourth, last] = points
      // The words of a flag touch its cut, when a person has more space between letters.
      if (
        points.length === 5 &&
        given.isBox &&
        part.name === 'polygon' &&
        first![0] === fourth![0] &&
        last![0] > first![0]
      ) {
        points = [...points.slice(0, 4), [last![0] - 3, last![1]]]
        own.set('points', points.map((each) => each.map(short).join()).join(' '))
      }
      const rect = around(points)
      if (rect && own.get('fill') === paint('box')) given.ground.push(shift(rect, place))
      if (rect && (is('marker') || is('arrowhead'))) arrows.push(shift(rect, place))
      else if (part.name === 'path' && !given.isBox) routes.push(points.map(([x, y]) => [x + place[0], y + place[1]]))
    }
    // Mermaid puts the middle of a field where its column begins plus half of its room. Without that room, the fields of a column begin at different places.
    if (
      /^attribute-/.test(names[0] ?? '') &&
      at.get('text-anchor') === 'middle' &&
      part.in.every((each) => !isPart(each))
    ) {
      const text = part.in.join('')
      own.set(
        'x',
        short(Number(at.get('x')) - (widthOf(text, { family, size: 16, weight: 400 }, 0) + roomOf(text, 16)) / 2),
      )
      own.set('text-anchor', 'start')
    }
    if (part.name === 'text') {
      const all = linesOf({ ...part, at: new Map([...at, ...own]) }).map((each) => ({
        ...each,
        rect: shift(each.rect, place),
      }))
      // The number of a message is a mark: only one look shows it.
      if (!is('sequenceNumber')) {
        lines.push(...all.map((each) => each.words))
        words.push(...all.map((each) => each.rect))
      }
      // Words that stand on the page, and not on a box, have the colour of the page.
      const line = all[0]?.rect
      if (line && given.isBox && nameOf(at.get('fill') ?? '') !== 'noteTextColor') {
        const [x, y] = [(line.x + line.right) / 2, (line.y + line.bottom) / 2]
        const isOnBox = given.ground.some((each) => each.x <= x && x <= each.right && each.y <= y && y <= each.bottom)
        if (!isOnBox && /^$|box-text/.test(own.get('fill') ?? '')) own.set('fill', paint('text'))
      }
    }
    const before = lines.length
    for (const each of part.in) {
      if (!isPart(each)) {
        if (/^t(?:ext|span)$/.test(part.name)) made.in.push(each)
        continue
      }
      for (const child of visit(each, inside)) {
        // The ground behind the words of an arrow has no edge.
        if (is('edgeLabel') && isPart(child) && child.name === 'rect')
          for (const name of ['stroke', 'stroke-width']) child.at.delete(name)
        made.in.push(child)
      }
    }
    if (box) {
      own.set(
        'class',
        [
          ...new Set([
            ...names,
            ...box.marks,
            ...(box.isHere ? ['current'] : []),
            ...(box.isQuestion ? ['question'] : []),
          ]),
        ]
          .map((each) => `ubc-dia-${each}`)
          .join(' '),
      )
      if (box.name && lines.length === before) silent.push(box.name)
      const shape = firstShape(made)
      const points = (shape ? pointsOf(shape) : []).map(([x, y]): Point => [x + place[0], y + place[1]])
      const rect = around(points)
      if (rect) {
        spots.push({ rect, points, number: box.number, isHere: box.isHere, isAlert: box.marks.includes('warning') })
        owners.push({ part: made, place })
      }
    }
    if (is('cluster-label')) {
      titles.push(made)
      return []
    }
    return part.name === 'a' ? made.in : [made]
  }

  const drawn = root.in.filter(isPart).flatMap((each) => visit(each, { place: [0, 0], ground: [], isBox: false }))
  const [x = 0, y = 0, wide = 0, tall = 0] = numbers(root.at.get('viewBox'))
  let all: Rect = { x, y, right: x + wide, bottom: y + tall }
  for (const each of words) all = join(all, each)
  placeMarks(spots, { words, arrows, routes }).forEach((marks, at) => {
    const { part, place } = owners[at]!
    for (const mark of marks) {
      const { rect } = mark
      all = join(all, { x: rect.x - 2, y: rect.y - 2, right: rect.right + 2, bottom: rect.bottom + 2 })
      part.in.push(markOf({ ...mark, rect: shift(rect, [-place[0], -place[1]]) }))
      parts += 3
    }
  })
  const [left, top] = [Math.floor(all.x), Math.floor(all.y)]
  return {
    inside: `<g font-size="16">${drawn.filter(isPart).map(write).join('')}${titles.map(write).join('')}</g>`,
    x: left,
    y: top,
    width: Math.ceil(all.right) - left,
    height: Math.ceil(all.bottom) - top,
    lines,
    silent,
    parts,
  }
}

const short = (value: number) => String(Math.round(value * 100) / 100)
function markOf({ kind, rect: { x, y, right, bottom }, says }: Mark): Part {
  const [cx, cy] = [(x + right) / 2, (y + bottom) / 2]
  const size = kind === 'alert' ? 15 : says.length > 2 ? 10 : 13
  const part = (name: string, at: Record<string, number | string>, inside: (Part | string)[] = []): Part => ({
    name,
    at: new Map(Object.entries(at).map(([each, value]) => [each, typeof value === 'number' ? short(value) : value])),
    in: inside,
  })
  return part('g', { class: `ubc-dia-${kind}` }, [
    kind === 'here'
      ? part('rect', { x, y, width: right - x, height: bottom - y, rx: 3 })
      : part('circle', { cx, cy, r: (right - x) / 2 }),
    part('text', { x: cx, y: cy + size * 0.36, 'text-anchor': 'middle', 'font-size': size }, [says]),
  ])
}

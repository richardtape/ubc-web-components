// Checks what Temml made and changes it to what a page can have. It refuses what is unsafe, and keeps each part near its place.
import { Wrong } from '../physics.ts'
import { hasInk, inside, textOf, type Node } from './mathml.ts'
import { oneSign } from './reasons.ts'
import { fillRows } from './rows.ts'
import { emOf, largestIn, noWidth, sizeIn, spaceOf, stacks, widthOf } from './sizes.ts'
import { classOf, colourClass, ignoredColour, stylesOf } from './to-classes.ts'

const ignoredMove = 'has a move that we ignore, because it can put a part over other words.'
/** How far a part can be raised, and how far maths can go back over itself, in em. */
const farthest = 1
/** The styles cut what is outside the box of the maths: 0.5em in a line, and nothing at the sides on a line of its own. So no part of ours
 * goes further than this. It stays under the wall, because the sizes here are a guess. */
export const margin = 0.4
/** A browser needs twice the time for each level of some fractions, and notAllowed counts the levels too. It takes 40
 * tags in each other, and three of ours can stand around the maths. Real maths has about 20. */
const deepest = 37
const mostFractions = 8
const tooDeep = 'it has too many parts inside each other'

/** What safe.ts takes out of a source, or most of it. notAllowed looks for all of it. This one is here only for a clear message: the
 * whole of safe.ts would cost 1 KB. */
const harmful =
  /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufff9-\ufffc\p{Cs}\u{1d159}\u{1d173}-\u{1d17a}]|\p{M}{9}/u

/** What the walk knows: the levels around a part, the size of its letters, how far it is raised, whether nobody sees it, the tag around it, and whether a part around it has no width. */
export type Place = {
  depth: number
  fractions: number
  size: number
  raised: number
  isHidden: boolean
  parent: string
  isNarrow: boolean
}

/** A part that can go outside the box of the maths, and what gives it its real room. `right` is where its ink ends. */
type Move = { right: number; size: number; undo: () => void }

/** How much of a part with no width stands left of its place. */
const leftOf = (lspace?: string): number => {
  if (lspace === '-1width') return 1
  return lspace === '-0.5width' ? 0.5 : 0
}

/** One walk through the maths of one drawing. */
export class Walk {
  warnings = new Set<string>()
  /** How far the maths before went back, in em. */
  back = 0
  isFull = false
  /** Where the next sign stands, in em from the start of the maths or of its cell. */
  x = 0
  moves: Move[] = []
  /** The numbers of an isotope: chemistry keeps their room with a copy that nobody sees. */
  kept: string[] = []

  /** What can stand outside at the left, and at the right. */
  edge: number
  constructor(edge: number) {
    this.edge = edge
  }

  /** A part of its own: the whole maths, or a cell. What follows a part in it must reach as far as its ink. */
  makeAlone(node: Node, place: Place): void {
    const { x, moves, edge, back } = this
    this.x = this.back = 0
    this.moves = []
    if (place.depth) this.edge = 0
    this.make(node, place)
    for (const { right, size, undo } of this.moves.reverse())
      if (right - this.x > this.edge + 0.05) {
        undo()
        this.x += size
      }
    Object.assign(this, { x: x + this.x, moves, edge, back })
  }

  /** Takes away a raise that is too large, and each height that is not the real one. */
  checkHeight(node: Node, place: Place): Place {
    const { attributes = {} } = node
    const isMoved = !!attributes.voffset
    const raise = emOf(attributes.voffset)
    // Safari shows nothing of a part with no height, and the styles cut what is above the maths. So `\smash` does nothing. An isotope keeps
    // the room of its numbers in such a part, with nothing to see.
    if (isMoved || hasInk(node))
      for (const name of ['height', 'depth'])
        if (attributes[name]) {
          if (attributes[name] === '0px') this.warnings.add('has \\smash, which we ignore.')
          delete attributes[name]
        }
    if (!isMoved) return place
    if (place.raised + Math.abs(raise) * place.size * largestIn(node) > farthest) {
      delete attributes.voffset
      node.style = {}
      this.warnings.add(ignoredMove)
      return place
    }
    // Only a space at its side gives a raised part its room in each browser. Temml does not write one for a rule.
    node.style = { padding: raise > 0 ? `${raise}em 0 0 0` : `0 0 ${-raise}em 0` }
    return { ...place, raised: place.raised + Math.abs(raise) * place.size }
  }

  /** Looks at a part with no width: `\llap` and its sisters, and the value of `\cancelto`. It begins at `start`, and its ink is `size` wide. */
  checkWidth(node: Node, start: number, size: number, { parent, isNarrow: isInside }: Place): void {
    const { attributes = {} } = node
    const hasText = /\S/.test(textOf(node))
    const ink = hasText ? size * 1.1 + 0.05 : size
    const left = leftOf(attributes.lspace)
    const undo = () => {
      delete attributes.width
      delete attributes.lspace
      for (const each of [node, ...inside(node)])
        each.classes = each.classes?.filter((name) => !/^ubc-m-(?:display|justify|position|right|bottom)-/.test(name))
      // With its real room, the middle of `\mathclap` and the value of `\cancelto` are as people expect.
      if (left !== 0.5 && parent !== 'mover') this.warnings.add(ignoredMove)
    }
    const kept = left ? this.kept.indexOf(textOf(inside(node).at(-1)!)) : -1
    if (kept >= 0) this.kept.splice(kept, 1)
    // Beside a sign, and not under it, the middle of a part is on other maths. In a part with no width, the size of the outer one must be right.
    else if (ink * left - start > this.edge || (left === 0.5 && !stacks.test(parent)) || (isInside && hasText)) {
      undo()
      this.x = start + size
    } else this.moves.push({ right: start + ink * (1 - left), size, undo })
  }

  /** Walks through what is in a part, and then looks at what the part does with its place. */
  makeInside(node: Node, place: Place): void {
    const { x, back } = this
    this.makeChildren(node, place)
    // The arrow of `\cancelto` stands over its maths.
    if (node.classes?.includes('tml-cancelto')) this.x = x
    if (node.attributes?.height === '0px' && inside(node)[0]?.type === 'mphantom') this.kept.push(textOf(node))
    if (node.attributes?.width !== noWidth) return
    // A part with no width does not move what follows.
    const size = this.x - x
    Object.assign(this, { x, back })
    if (size > 0 && !place.isHidden && hasInk(node)) this.checkWidth(node, x, size, place)
  }

  /** Parts above each other begin at the same place, and the widest one says where the next part is. */
  makeChildren(node: Node, place: Place): void {
    const { type = '' } = node
    const isStacked = stacks.test(type)
    const isIndexed = type === 'msubsup'
    const { x, back } = this
    const width = isStacked ? widthOf(node) * place.size : 0
    let from = x
    let fromBack = back
    let end = x + width
    let most = 0
    for (const [i, child] of inside(node).entries()) {
      const inner = innerOf(node, i, place)
      if (isStacked) from = x + Math.max(0, width - widthOf(child) * inner.size) / 2
      if (isStacked || (isIndexed && i)) {
        this.x = from
        this.back = fromBack
      }
      if (/^(?:mmultiscripts|mroot|mtr)$/.test(type)) this.makeAlone(child, inner)
      else this.make(child, inner)
      if (isIndexed && !i) {
        from = this.x
        fromBack = this.back
      } else most = Math.max(most, this.back)
      end = Math.max(end, this.x)
    }
    if (isStacked || isIndexed) {
      this.x = end
      this.back = most > fromBack ? most : Math.max(0, fromBack - (end - from) / 2)
    }
  }

  /** Changes what Temml made to what a page can have: no inline style, no fixed colour, no `id`, and nothing far from its place. */
  make(node: Node, place: Place): void {
    // A link to another equation. Nothing here knows the other one.
    if (node.href !== undefined) throw new Wrong('it has a link, and an equation cannot hold one')
    if (node.text !== undefined) {
      this.makeText(node, place)
      return
    }
    // Only text can be in these. Temml puts whole parts in the `mo` of `\mathop{ab}` and `\stackrel`.
    if (/^m[inos]$|^mtext$/.test(node.type ?? '') && inside(node).some((child) => child.text === undefined)) {
      node.type = 'mrow'
      node.attributes = {}
    }
    const { type } = node
    if (type === 'annotation') return
    if (type) place = within(type, place)
    if (place.depth > deepest || place.fractions > mostFractions) throw new Wrong(tooDeep)
    wrapParts(node)
    if (type === 'mtable') fillRows(node)
    this.x += spaceOf(node) * place.size
    if (type === 'mpadded') place = this.checkHeight(node, place)
    this.setClasses(node, place)
    this.makeInside(node, place)
  }

  /** A text: it refuses a sign that harms, and moves on by its width. */
  makeText(node: Node, place: Place): void {
    // Temml puts the line of `\not` in the middle of a letter that has two halves, such as `\varGamma`.
    node.text = node.text!.replace(/([\ud800-\udbff])\u0338([\udc00-\udfff])/g, '$1$2\u0338')
    // `\char` can write what cleanSource takes out of a source: a sign that turns the words round, or a pile of accents.
    if (harmful.test(node.text)) throw new Wrong('it has a character that we do not show')
    if (node.text === '\u0338') throw new Wrong(oneSign)
    const width = widthOf(node) * place.size
    this.x += width
    if (!place.isHidden) this.back = Math.max(0, this.back - width / 2)
  }

  /** Puts a class in place of each inline style and fixed colour of a part, and takes its `id` away. */
  setClasses(node: Node, place: Place): void {
    const { type, attributes = {} } = node
    const names = (node.classes ?? []).filter(Boolean).map((name) => (name.startsWith('tml-') ? name : `tml-${name}`))
    for (const each of stylesOf(node)) this.setStyle(each, node, place, names)
    if (attributes.mathcolor) colourClass(attributes.mathcolor, names, this.warnings)
    const sign = inside(node).at(-1)
    if (type === 'mover' && sign?.attributes?.stretchy === 'false' && textOf(sign) === '‾') names.push('ubc-m-bar')
    if (attributes.mathbackground) this.setGround(type, names)
    for (const name of ['style', 'id', 'mathcolor', 'mathbackground']) delete attributes[name]
    if (type) {
      node.style = {}
      node.classes = [...new Set(names)]
    }
  }

  /** Adds the class of one inline style, or a warning. A move to the left can be too far. */
  setStyle(each: string, node: Node, place: Place, names: string[]): void {
    if (each === 'display:block math' || each === 'color:undefined') return // the class tml-display does the first one
    if (each.startsWith('color:')) {
      colourClass(each.slice(6), names, this.warnings)
      return
    }
    if (each.startsWith('margin-left:-') && !this.moveBack(node, emOf(each.slice(13)) * place.size)) return
    classOf(each, names, this.warnings)
  }

  /** A rule is ink. All others are a ground behind the maths. */
  setGround(type: string | undefined, names: string[]): void {
    if (type === 'mspace') names.push('ubc-m-ink')
    else this.warnings.add(ignoredColour)
  }

  /** Lets a part go back over the maths before it by `size`, in em. False when that is too far, and then the move is left out. */
  moveBack(node: Node, size: number): boolean {
    // After one move too many, no other counts: words between them could carry it on.
    if (this.back + size > farthest) this.isFull = true
    if (this.isFull || size - this.x > this.edge) {
      // Before the first sign, nobody sees a difference.
      if (this.x) this.warnings.add(ignoredMove)
      return false
    }
    this.back += size
    this.moves.push({
      right: this.x,
      size,
      undo: () => {
        node.classes = []
      },
    })
    this.x -= size
    return true
  }
}

/** The place of what is in a part with a tag: one level more. */
const within = (type: string, place: Place): Place => ({
  ...place,
  depth: place.depth + 1,
  fractions: place.fractions + (type === 'mfrac' || type === 'mroot' ? 1 : 0),
  isHidden: place.isHidden || type === 'mphantom',
})

/** The place of one part of a part: the size of its letters, the tag around it, and whether a part around it has no width. */
const innerOf = (node: Node, i: number, place: Place): Place => ({
  ...place,
  size: place.size * sizeIn(node, i),
  parent: node.type ?? '',
  isNarrow: place.isNarrow || node.attributes?.width === noWidth,
})

/** Each of these has a fixed number of parts. Temml can give several signs for one of them, and a browser then puts all in a row. */
function wrapParts(node: Node): void {
  if (!/^m(?:frac|root|su|multi|under|over)/.test(node.type ?? '')) return
  const Part = node.constructor as new (type: string, children: Node[]) => Node
  node.children = inside(node).map((child) => (child.type ? child : new Part('mrow', inside(child))))
}

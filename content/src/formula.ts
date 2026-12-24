// Maths and chemical equations from LaTeX, as MathML. Temml reads the LaTeX. We take out what a page must not have, and give each
// inline style a class of math-styles.ts. After any change here, or a new version of Temml, look at each equation of the tests:
// a lost sign gives a wrong equation that looks right.
import type { Drawing, Mistake, Renderer } from './draw.ts'
import { classes, colours } from './math-styles.ts'

/** content.js gives these to each shadow root with maths. */
export { mathStyles as styles } from './math-styles.ts'
import { make, read } from './temml.ts'

/** What Temml makes. A text has only `text`. */
type Node = { type?: string; children?: Node[]; attributes?: Record<string, string>; classes?: string[]; style?: Record<string, unknown>; text?: string; href?: string; toMarkup(): string }
type Token = { text: string }
/** The reader of the source, for a command that is a function. The tokens of `consumeArgs` are in reverse order. */
type Reader = {
  popToken(): Token
  consumeArgs(count: number): Token[][]
  macros: { builtins: Record<string, (reader: { consumeArgs(): Token[][] }) => string>; set(name: string, value: string): void }
}

/** A mistake with a reason in our words. */
class Wrong {
  mistake: string
  constructor(mistake: string) { this.mistake = mistake }
}

// ---- Before Temml

const tagPlace = 'a number goes at the end, as \\tag{2.2}'
/** A comment, `\verb`, the start and end of what has a number by itself, the place of the lines of `aligned` and `array`, a number, and each other sign after a backslash. */
const parts = /(%[^\n]*)|\\verb\*?([^*a-zA-Z\s]).*?\2|\\(begin|end)\s*\{\s*(equation|align|gather|alignat|multline)\s*\}|(\\begin\s*\{\s*(?:aligned|gathered|alignedat|d?array)\s*\})\[[tbc]\]|\\tag(?![a-zA-Z@])\s*\*?\s*\{((?:[^{}\\]|\\[^]|\{[^{}]*\})*)\}|\\[^]/g
/** What can stand after the number: a space, a new line, a label, a comment, and the end of what it is in. */
const last = /^(?:\s|~|\\[\\ ,;:]|\\q?quad(?![a-zA-Z@])|\\label\s*\{[^{}]*\}|%[^\n]*(?:\n|$))*(\\end\s*\{(?:equation|align|gather|alignat|multline)\*?\}(?:\s|%[^\n]*(?:\n|$))*)?$/
const hides = 'has a "%" that hides the rest of its line. Write \\% for a per cent sign.'

/** Takes the number out, and stops Temml from counting equations. */
function prepare(source: string): { own: string; number: string; hasHidden: boolean } {
  let number = ''
  let end = source.length
  let hasHidden = false
  const own = source.replace(parts, (all, comment?: string, _?: string, side?: string, name?: string, start?: string, tag?: string, ...rest) => {
    const at = rest[0] as number
    if (comment && comment.slice(1).trim()) hasHidden = true
    if (at >= end) return all
    if (side) return `\\${side}{${name}*}`
    if (start) return start
    const after = tag === undefined ? null : last.exec(source.slice(at + all.length))
    if (!after) return all
    // Two brackets around it are not of the number, when they are a pair.
    number = tag!.trim().replace(/^\(((?:[^()]|\([^()]*\))*)\)$/, '$1').trim()
    end = at
    return `\0${after[1]?.replace(/\*?\}/, '*}') ?? ''}\0`
  }).replace(/\0([^]*?)\0[^]*/, '$1')
  // The space of `\ ` is maths. The end of a source can have lost it.
  return { own: own.trimStart().replace(/(?<!\\)\s+$/, '').replace(/(?<!\\)(?:\\\\)*\\$/, '$& '), number, hasHidden }
}

// ---- What a source can make

/** Temml repeats some parts for each level, so 100 characters can ask for more memory than a server has. */
const most = 20_000
const tooMany = 'it makes too many parts'
/** A browser needs twice the time for each level of some fractions, and notAllowed counts the levels too. It takes 40
 * tags in each other, and three of ours can stand around the maths. Real maths has about 20. */
const deepest = 37
const mostFractions = 8
const tooDeep = 'it has too many parts inside each other'
const repeats: Record<string, number> = { cancelto: 4, lap: 2 }

/** The number of parts that Temml will make from what it read. */
function costOf(found: unknown): number {
  if (typeof found !== 'object' || !found) return 0
  if (Array.isArray(found)) return found.reduce((sum: number, each) => sum + costOf(each), 0)
  const { type, body } = found as { type?: string; body?: unknown }
  let cost = 0
  for (const [name, value] of Object.entries(found)) if (name !== 'loc' && name !== 'token') cost += costOf(value)
  // Each short row becomes as long as the longest.
  if (type === 'array' && Array.isArray(body)) cost += body.length * Math.max(0, ...body.map((row: unknown[]) => row.length))
  return 1 + cost * (repeats[type ?? ''] ?? 1)
}

/** Commands that work in another way here. They are new for each drawing, because Temml changes the object. */
function commands(): Record<string, unknown> {
  const made: Record<string, unknown> = {
    // Each equation has its number in one way only. A label has no use without a link to it.
    '\\tag': () => { throw new Wrong(tagPlace) },
    '\\nonumber': '',
    '\\label': (reader: Reader) => { reader.consumeArgs(1); return '' },
    // It hides the next command from this list.
    '\\noexpand': '',
  }
  // With a command of its own, a short source can grow without an end. Only the space between rows can change.
  for (const name of ['\\def', '\\gdef', '\\edef', '\\xdef', '\\let', '\\futurelet', '\\global', '\\long', '\\newcommand', '\\renewcommand', '\\providecommand'])
    made[name] = (reader: Reader) => {
      let command = reader.popToken()
      if (command.text === '{') { command = reader.popToken(); reader.popToken() }
      const value = command.text === '\\arraystretch' ? reader.consumeArgs(1)[0]!.map((each) => each.text).reverse().join('') : ''
      if (!/^\d*\.?\d+$/.test(value)) throw new Wrong(`it has ${name}, and an equation cannot make commands of its own`)
      reader.macros.set('\\arraystretch', value)
      return ''
    }
  let written = 0
  for (const name of ['\\ce', '\\pu'])
    made[name] = (reader: Reader) => {
      const all = reader.consumeArgs(1)
      // Each `//` doubles the text. Two are enough for each unit that we know.
      if (all[0]!.map((each) => each.text).join('').split('//').length > 3) throw new Wrong(tooMany)
      const text = reader.macros.builtins[name]!({ consumeArgs: () => all })
      written += text.length
      if (written > 50_000) throw new Wrong(tooMany)
      return text
    }
  return made
}

// ---- After Temml

const ignoredColour = 'has a colour that we ignore. Use red, green, blue or orange.'
const colourOf: Record<string, string> = { '#ff0000': 'red', '#00ff00': 'green', '#0000ff': 'blue', '#ff8000': 'orange' } satisfies Record<string, keyof typeof colours>

/** Makes each row as long as the longest. Temml shares one style between the cells that it adds, so a rule would stand in a wrong place. */
function fillRows(table: Node): void {
  const rows = table.children!
  // Temml leaves no space after a rule at the left edge, and it does at the right.
  for (const { children: [first] = [] } of rows) if (first?.style?.borderLeft) first.style.paddingLeft = '0.4em'
  const isAdded = (cell: Node) => 'level' in cell.style!
  const width = Math.max(0, ...rows.map((row) => row.children!.length))
  const full = rows.find((row) => row.children!.length === width && !row.children!.some(isAdded))
  if (!full || rows.every((row) => row.children!.length === width && !row.children!.some(isAdded))) return
  const Cell = full.children![0]!.constructor as new (type: string) => Node
  const take = (from: Node, names: string[]) => Object.fromEntries(names.filter((name) => name in from.style!).map((name) => [name, from.style![name]]))
  for (const row of rows) {
    if (row === full) continue
    const [first] = row.children!
    row.children = full.children!.map((model, i) => {
      const old = row.children![i]
      const cell = old && !isAdded(old) ? old : new Cell('mtd')
      if (cell !== old) cell.style = take(first!, ['borderTop', 'borderBottom', 'paddingTop', 'paddingBottom'])
      for (const name of ['borderLeft', 'borderRight', 'paddingLeft', 'paddingRight']) delete cell.style![name]
      Object.assign(cell.style!, take(model, ['borderLeft', 'borderRight', 'paddingLeft', 'paddingRight']))
      return cell
    })
  }
}

/** A length in em, or more than any that we accept. */
const emOf = (value = '0'): number => {
  const [, size, unit] = /^([+-]?[\d.]+)(em|ex|pt|px|%)$/.exec(value) ?? []
  return size ? Number(size) * { em: 1, ex: 0.5, pt: 0.1, px: 0.1, '%': 0.01 }[unit as 'em']! : Number(value) === 0 ? 0 : 99
}
/** What is in a part. Temml puts an object of its own there when nothing is. */
const inside = (node: Node): Node[] => (Array.isArray(node.children) ? node.children : [])
const indexes = /^(?:msub|msup|msubsup|mmultiscripts|munder|mover|munderover)$/
/** The size of the letters in a part, beside the letters around it. An index is smaller. */
const sizeIn = (node: Node, i: number): number => emOf(node.attributes?.mathsize ?? '1em')
  * (node.attributes?.scriptlevel === '1' || (i > 0 && indexes.test(node.type ?? '')) ? 0.71 : 1)
/** About how wide a part is, in em. */
const widthOf = (node: Node): number => (node.type === 'mspace' ? emOf(node.attributes?.width) : node.text !== undefined ? [...node.text].length * 0.5
  : inside(node).reduce((sum, child, i) => sum + widthOf(child) * sizeIn(node, i), 0))
/** About how far a part goes above and below its line, in em. */
function heightOf(node: Node): [number, number] {
  const { type, attributes = {} } = node
  if (type === 'mphantom') return [0, 0]
  if (node.text !== undefined) return [0.8, 0.25]
  if (type === 'mspace') return [emOf(attributes.height), 0]
  let [up, down, sum] = [0, 0, 0]
  const all = inside(node).map((child, i) => {
    const own = heightOf(child).map((each) => each * sizeIn(node, i)) as [number, number]
    up = Math.max(up, own[0])
    down = Math.max(down, own[1])
    sum += own[0] + own[1]
    return own
  })
  const [first = [0, 0], second = [0, 0]] = all
  if (type === 'mfrac') return [first[0] + first[1] + 0.3, second[0] + second[1] - 0.2]
  if (type === 'mtable') return [sum / 2 + 0.25, sum / 2 - 0.25]
  if (/^m(?:under|over)/.test(type ?? '')) return [/over/.test(type!) ? sum - first[1] : first[0], /under/.test(type!) ? sum - first[0] : first[1]]
  if (type?.startsWith('msu')) return [up + 0.4, down + 0.2]
  const large = emOf(attributes.minsize) / 2
  const raise = Math.abs(emOf(attributes.voffset))
  return [Math.max(up, large + 0.25) + raise, Math.max(down, large - 0.25) + raise]
}
/** How much larger than the letters around it the largest letters in a part are. */
const largestIn = (node: Node): number => Math.max(1, ...inside(node).map((child, i) => largestIn(child) * sizeIn(node, i)))

const ignoredMove = 'has a move that we ignore, because it can put a part over other words.'
/** How far maths can stand away from its own place, in em. Two parts can meet, but no words around them. */
const farthest = 1
/** What safe.ts takes out of a source, or most of it. notAllowed looks for all of it. This one is here only for a clear message: the
 * whole of safe.ts would cost 1 KB. */
const harmful = /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufff9-\ufffc\p{Cs}\u{1d159}\u{1d173}-\u{1d17a}]|\p{M}{9}/u
/** Signs that take a place in the line. */
const wide = /(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{N}\p{P}\p{S}]/gu

/** What the walk knows: the levels around a part, the size of its letters, how far it is raised, whether nobody sees it, and whether its label lost its place. */
type Place = { depth: number; fractions: number; size: number; raised: number; isHidden: boolean; isFree: boolean }
class Walk {
  warnings = new Set<string>()
  /** How far the maths before went back, in em. */
  back = 0
  isFull = false

  /** Takes away a move that is too large. The part then stands in the line. */
  move(node: Node, place: Place): Place {
    const { attributes = {} } = node
    const children = inside(node)
    const { size } = place
    const ignore = (...names: string[]) => { for (const name of names) delete attributes[name]; this.warnings.add(ignoredMove) }
    const raise = Math.abs(emOf(attributes.voffset))
    const raised = place.raised + raise * size
    if (raise && place.raised + raise * size * largestIn(node) > farthest) { ignore('voffset', 'height', 'depth'); node.style = {} } else place = { ...place, raised }
    // `\smash` says that a part has no height. A line has 0.8em above and 0.25em below.
    const [up, down] = heightOf({ ...node, attributes: {} })
    const isFlat = (value?: string) => value === '0px' || value === '0.1px'
    if ((isFlat(attributes.height) && place.raised + up * size - 0.8 > farthest) || (isFlat(attributes.depth) && place.raised + down * size - 0.25 > farthest)) ignore('height', 'depth')
    // `\llap` and its sisters say that a part has no width. Its own copy, that nobody sees, is first. A label of a diagram has the space of an arrow.
    const seen = children.filter((child) => !(child.type === 'mpadded' && child.children?.[0]?.type === 'mphantom'))
    const most = attributes.lspace === '-0.5width' || children[0]?.type === 'mtable' ? 4 * farthest : 2 * farthest
    if (attributes.width === '0.1px' && children[0]?.type !== 'mphantom' && seen.reduce((sum, child) => sum + widthOf(child), 0) * size > most) {
      ignore('width', 'lspace')
      node.style = {}
      place = { ...place, isFree: true }
      for (const child of seen) for (const name of ['position', 'right', 'bottom']) delete child.style?.[name]
    }
    return place
  }

  /** Walks through what is in a part. Parts above each other begin at the same place, and what follows them counts the one that went back most. */
  makeInside(node: Node, place: Place): void {
    const { type = '', attributes = {} } = node
    const isIndexed = /^(?:msubsup|mmultiscripts)$/.test(type)
    const isStacked = isIndexed || /^(?:mfrac|mroot|mover|munder|munderover|mtable)$/.test(type)
    const start = this.back
    let from = start
    let most = 0
    for (const [i, child] of inside(node).entries()) {
      if (isStacked) this.back = from
      this.make(child, { ...place, size: place.size * sizeIn(node, i) })
      if (isIndexed && i === 0) from = this.back
      else most = Math.max(most, this.back)
    }
    if (isStacked) this.back = Math.max(most, isIndexed ? from : 0)
    // A part with no width does not move what follows.
    if (attributes.width === '0.1px') this.back = start
  }

  /** Changes what Temml made to what a page can have: no inline style, no fixed colour, no `id`, and nothing far from its place. */
  make(node: Node, place: Place): void {
    // A link to another equation. Nothing here knows the other one.
    if (node.href !== undefined) throw new Wrong('it has a link, and an equation cannot hold one')
    if (node.text !== undefined) {
      // Temml puts the line of `\not` in the middle of a letter that has two halves, such as `\varGamma`.
      node.text = node.text.replace(/([\ud800-\udbff])\u0338([\udc00-\udfff])/g, '$1$2\u0338')
      // `\char` can write what cleanSource takes out of a source: a sign that turns the words round, or a pile of accents.
      if (harmful.test(node.text)) throw new Wrong('it has a character that we do not show')
      if (!place.isHidden) this.back = Math.max(0, this.back - (node.text.match(wide)?.length ?? 0) * 0.25 * place.size)
      return
    }
    // Only text can be in these. Temml puts whole parts in the `mo` of `\mathop{ab}` and `\stackrel`.
    if (/^m[inos]$|^mtext$/.test(node.type ?? '') && inside(node).some((child) => child.text === undefined)) { node.type = 'mrow'; node.attributes = {} }
    const { type, attributes = {} } = node
    if (type === 'annotation') return
    if (type) place = { ...place, depth: place.depth + 1, fractions: place.fractions + (type === 'mfrac' ? 1 : 0), isHidden: place.isHidden || type === 'mphantom' }
    if (place.depth > deepest || place.fractions > mostFractions) throw new Wrong(tooDeep)
    if (type === 'mtable') fillRows(node)
    if (type === 'mpadded') place = this.move(node, place)
    const names = (node.classes ?? []).filter(Boolean).map((name) => (name.startsWith('tml-') ? name : `tml-${name}`))
      .filter((name) => !(place.isFree && name === 'tml-shift-left'))
    const colour = (value: string) => {
      const name = colourOf[value.toLowerCase()]
      if (name) names.push(`ubc-m-${name}`)
      else this.warnings.add(ignoredColour)
    }
    const written = Object.entries(node.style ?? {}).map(([name, value]) => `${name.replace(/[A-Z]/g, (each) => `-${each.toLowerCase()}`)}:${String(value).trim()}`)
    if (attributes.style) written.push(...attributes.style.split(';').filter(Boolean).map((each) => each.replace(/\s*:\s*/, ':').trim()))
    for (const each of written) {
      if (each === 'display:block math' || each === 'color:undefined') continue // the class tml-display does the first one
      if (each.startsWith('color:')) { colour(each.slice(6)); continue }
      const frame = /^(border:0\.0667em solid) /.exec(each)?.[1]
      if (frame) this.warnings.add(ignoredColour)
      if (each.startsWith('margin-left:-')) {
        const back = this.back + emOf(each.slice(13)) * place.size
        // After one move too many, no other counts: words between them could carry it on.
        if (back > farthest) this.isFull = true
        if (this.isFull) { this.warnings.add(ignoredMove); continue }
        this.back = back
      }
      // The room of a part that is raised, up to the next tenth.
      const name = classes.get(frame ?? each.replace(/^(padding:.*?)(0?\.\d+)em/, (_, before: string, room: string) => `${before}${Math.ceil(Number(room) * 10 - 0.001) / 10}em`)) ?? classes.get(each)
      if (name) names.push(name)
      else this.warnings.add(`has a size or a space that we ignore: ${each}.`)
    }
    if (attributes.mathcolor) colour(attributes.mathcolor)
    // A rule is ink. All others are a ground behind the maths.
    if (attributes.mathbackground && type === 'mspace') names.push('ubc-m-ink')
    else if (attributes.mathbackground) this.warnings.add(ignoredColour)
    for (const name of ['style', 'id', 'mathcolor', 'mathbackground']) delete attributes[name]
    if (type) { node.style = {}; node.classes = [...new Set(names)] }
    this.makeInside(node, place)
  }
}

/** Whether there is anything to see. */
const hasInk = (node: Node): boolean => node.type !== 'mphantom' && node.type !== 'annotation'
  && (!!node.classes?.includes('ubc-m-ink') || (node.text !== undefined ? /[^\s\u2061-\u2064]/.test(node.text) : inside(node).some(hasInk)))

// ---- The reasons

function reasonOf(error: unknown, source: string): string {
  if (error instanceof Wrong) return error.mistake
  const message = String((error as Error | undefined)?.message ?? '').trim()
  const command = /^(?:Unsupported function name|Undefined control sequence): (\\(?:[a-zA-Z@]+|[^]))/.exec(message)?.[1]
  if (command) return `it has ${command}, a command that we do not know`
  const braces = source.match(/%[^\n]*|\\[^]|[{}]/g) ?? []
  if (braces.filter((each) => each === '{').length > braces.filter((each) => each === '}').length) return 'a { has no closing }'
  if (message.startsWith("Expected '\\right'")) return 'a \\left has no \\right'
  if (/^(?:The (?:split|equation) environment accepts|Too many math in a row)/.test(message)) return 'a row has too many columns'
  return ''
}

const render: Renderer = (source, { block }): Drawing | Mistake => {
  const { own, number, hasHidden } = prepare(source)
  const itsNumber = number ? { number } : {}
  const wrong = (mistake: string): Mistake => ({ mistake, ...itsNumber })
  const options = () => ({
    displayMode: block, throwOnError: true, annotate: true, trust: false, strict: false, maxExpand: 1000, maxSize: [20, 20], macros: commands(),
  })
  let math: Node
  try {
    if (costOf(read(own, options())) > most) return wrong(tooMany)
    math = make(own, options()) as Node
  } catch (error) {
    return wrong(reasonOf(error, own))
  }
  const walk = new Walk()
  if (hasHidden) walk.warnings.add(hides)
  try {
    walk.make(math, { depth: 0, fractions: 0, size: 1, raised: 0, isHidden: false, isFree: false })
  } catch (error) {
    // Any other one is a mistake of ours. `draw` keeps it from the reader, and a test must see it.
    if (error instanceof Wrong) return wrong(error.mistake)
    throw error
  }
  if (!hasInk(math)) return wrong('there is nothing to draw')
  // notAllowed knows one code for each sign, and Temml writes another one for this.
  return { html: math.toMarkup().replaceAll('&#x27;', '&#39;'), warnings: [...walk.warnings], ...itsNumber }
}
export default render

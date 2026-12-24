// Maths and chemical equations from LaTeX, as MathML. Temml reads the LaTeX. We take out what a page must not have, and give each
// inline style a class of math-styles.ts. After any change here, or a new version of Temml, look at each equation of the tests:
// a lost sign gives a wrong equation that looks right.
import type { Drawing, Mistake, Renderer } from './draw.ts'
import { classes, colours } from './math-styles.ts'
import { cleanSource } from './safe.ts'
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
/** A comment, `\verb`, the start and end of what has a number by itself, a number, and each other sign after a backslash. */
const parts = /%.*|\\verb\*?([^*a-zA-Z\s]).*?\1|\\(begin|end)\s*\{\s*(equation|align|gather|alignat|multline)\s*\}|\\tag(?![a-zA-Z@])\s*\*?\s*\{((?:[^{}\\]|\\[^]|\{[^{}]*\})*)\}|\\[^]/g
/** What can stand after the number: a label, a comment, and the end of what it is in. */
const last = /^(?:\s|\\label\s*\{[^{}]*\}|%.*)*(?:\\end\s*\{(?:equation|align|gather|alignat|multline)\*?\}(?:\s|%.*)*)?$/

/** Takes the number out, and stops Temml from counting equations. */
function prepare(source: string): { own: string; number: string } {
  let number = ''
  const own = source.replace(parts, (all, _, side?: string, name?: string, tag?: string, ...rest) => {
    if (side) return `\\${side}{${name}*}`
    if (tag === undefined || !last.test(source.slice((rest[0] as number) + all.length))) return all
    number = tag.trim().replace(/^\((.*)\)$/, '$1').trim()
    return ''
  })
  return { own: own.trim(), number }
}

// ---- What a source can make

/** Temml repeats some parts for each level, so 100 characters can ask for more memory than a server has. */
const most = 20_000
const tooMany = 'it makes too many parts'
/** A browser needs twice the time for each level of some fractions, and notAllowed counts the levels too. Real maths has about 20. */
const deepest = 56
const mostFractions = 12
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
      if (written > 200_000) throw new Wrong(tooMany)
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
  const [, size, unit] = /^([+-]?[\d.]+)(em|ex|pt|px)$/.exec(value) ?? []
  return size ? Number(size) * { em: 1, ex: 0.5, pt: 0.1, px: 0.1 }[unit as 'em']! : Number(value) === 0 ? 0 : 99
}
/** About how wide a part is, in em. */
const widthOf = (node: Node): number => (node.type === 'mspace' ? emOf(node.attributes?.width) : node.text !== undefined ? [...node.text].length * 0.5
  : (node.children ?? []).reduce((sum, child) => sum + widthOf(child), 0))
const high = /^(?:mtable|mfrac|msqrt|mroot|mover|munder|munderover|menclose)$/
/** Whether a part is higher than a line with one index. */
const isHigh = (node: Node, scripts = 0): boolean => node.type !== 'mphantom'
  && (high.test(node.type ?? '') || scripts > 2 || Number.parseFloat(node.attributes?.minsize ?? '0') > 1.3 || (node.type === 'mspace' && emOf(node.attributes?.height) > 1)
    || !!node.children?.some((child) => isHigh(child, scripts + (node.type?.startsWith('msu') ? 1 : 0))))

const ignoredMove = 'has a move that we ignore, because it can put a part over other words.'
/** How far maths can stand away from its own place, in em. Two parts can meet, but no words around them. */
const farthest = 1

/** What the walk knows: the levels around a part, how far it is raised, and how far a row went back. */
type Place = { depth: number; fractions: number; raised: number }
class Walk {
  warnings = new Set<string>()
  back = 0

  /** Takes away a move that is too large. The part then stands in the line. */
  move(node: Node, place: Place): Place {
    const { attributes = {}, children = [] } = node
    const ignore = (...names: string[]) => { for (const name of names) delete attributes[name]; this.warnings.add(ignoredMove) }
    const raised = place.raised + Math.abs(emOf(attributes.voffset))
    if (raised > farthest) { ignore('voffset', 'height', 'depth'); node.style = {} } else place = { ...place, raised }
    // `\smash` says that a part has no height.
    if ([attributes.height, attributes.depth].includes('0px') && children.some((child) => isHigh(child))) ignore('height', 'depth')
    // `\llap` and its sisters say that a part has no width. Its own copy, that nobody sees, is first.
    const seen = children.filter((child) => !(child.type === 'mpadded' && child.children?.[0]?.type === 'mphantom'))
    const most = attributes.lspace === '-0.5width' ? 4 * farthest : 2 * farthest
    if (attributes.width === '0.1px' && children[0]?.type !== 'mphantom' && seen.reduce((sum, child) => sum + widthOf(child), 0) > most) {
      ignore('width', 'lspace')
      node.style = {}
      for (const child of seen) for (const name of ['position', 'right', 'bottom']) delete child.style?.[name]
    }
    return place
  }

  /** Changes what Temml made to what a page can have: no inline style, no fixed colour, no `id`, and nothing far from its place. */
  make(node: Node, place: Place): void {
    // A link to another equation. Nothing here knows the other one.
    if (node.href !== undefined) throw new Wrong('it has a link, and an equation cannot hold one')
    if (node.text !== undefined) {
      // `\char` can write what cleanSource takes out of a source: a sign that turns the words round, or a pile of accents.
      if (cleanSource(node.text).replace(/\s/g, '') !== node.text.replace(/\s/g, '')) throw new Wrong('it has a character that we do not show')
      this.back = Math.max(0, this.back - node.text.trim().length * 0.25)
      return
    }
    // Only text can be in these. Temml puts whole parts in the `mo` of `\mathop{ab}` and `\stackrel`.
    if (/^m[inos]$|^mtext$/.test(node.type ?? '') && node.children?.some((child) => child.text === undefined)) { node.type = 'mrow'; node.attributes = {} }
    const { type, attributes = {} } = node
    if (type === 'annotation') return
    if (type) place = { ...place, depth: place.depth + 1, fractions: place.fractions + (type === 'mfrac' ? 1 : 0) }
    if (place.depth > deepest || place.fractions > mostFractions) throw new Wrong(tooDeep)
    if (type === 'mtable') fillRows(node)
    if (type === 'mpadded') place = this.move(node, place)
    const names = (node.classes ?? []).filter(Boolean).map((name) => (name.startsWith('tml-') ? name : `tml-${name}`))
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
        this.back += emOf(each.slice(13))
        if (this.back > farthest) { this.back = farthest; this.warnings.add(ignoredMove); continue }
      }
      const name = classes.get(frame ?? each)
      if (name) names.push(name)
      else this.warnings.add(`has a size or a space that we ignore: ${each}.`)
    }
    if (attributes.mathcolor) colour(attributes.mathcolor)
    // A rule is ink. All others are a ground behind the maths.
    if (attributes.mathbackground && type === 'mspace') names.push('ubc-m-ink')
    else if (attributes.mathbackground) this.warnings.add(ignoredColour)
    for (const name of ['style', 'id', 'mathcolor', 'mathbackground']) delete attributes[name]
    if (type) { node.style = {}; node.classes = [...new Set(names)] }
    for (const child of node.children ?? []) this.make(child, place)
  }
}

/** Whether there is anything to see. */
const hasInk = ({ type, children, classes: names, text }: Node): boolean => type !== 'mphantom' && type !== 'annotation'
  && (!!names?.includes('ubc-m-ink') || (text !== undefined ? /[^\s\u2061-\u2064]/.test(text) : !!children?.some(hasInk)))

// ---- The reasons

function reasonOf(error: unknown, source: string): string {
  if (error instanceof Wrong) return error.mistake
  const message = String((error as Error | undefined)?.message ?? '').trim()
  const command = /^(?:Unsupported function name|Undefined control sequence): (\\(?:[a-zA-Z@]+|[^]))/.exec(message)?.[1]
  if (command) return `it has ${command}, a command that we do not know`
  const braces = source.match(/%.*|\\[^]|[{}]/g) ?? []
  if (braces.filter((each) => each === '{').length > braces.filter((each) => each === '}').length) return 'a { has no closing }'
  if (message.startsWith("Expected '\\right'")) return 'a \\left has no \\right'
  if (/^(?:The (?:split|equation) environment accepts|Too many math in a row)/.test(message)) return 'a row has too many columns'
  return ''
}

const render: Renderer = (source, { block }): Drawing | Mistake => {
  const { own, number } = prepare(source)
  const options = () => ({
    displayMode: block, throwOnError: true, annotate: true, trust: false, strict: false, maxExpand: 1000, maxSize: [20, 20], macros: commands(),
  })
  try {
    if (costOf(read(own, options())) > most) return { mistake: tooMany }
    const math = make(own, options()) as Node
    const walk = new Walk()
    walk.make(math, { depth: 0, fractions: 0, raised: 0 })
    if (!hasInk(math)) return { mistake: 'there is nothing to draw' }
    // notAllowed knows one code for each sign, and Temml writes another one for this.
    return { html: math.toMarkup().replaceAll('&#x27;', '&#39;'), warnings: [...walk.warnings], ...(number && { number }) }
  } catch (error) {
    return { mistake: reasonOf(error, own) }
  }
}
export default render

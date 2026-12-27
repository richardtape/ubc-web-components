// Maths and chemical equations from LaTeX, as MathML. Temml reads the LaTeX. We take out what a page must not have, and give each
// inline style a class of math-styles.ts. After any change here, or a new version of Temml, look at each equation of the tests:
// a lost sign gives a wrong equation that looks right.
import type { Drawing, Mistake, Renderer } from './draw.ts'
import { chemistry, wordsOf } from './chemistry.ts'
import { classes, colours } from './math-styles.ts'
import { physics, Wrong, type Reader as Tokens } from './physics.ts'
import { numberOf } from './settings.ts'

/** content.js gives these to each shadow root with maths. */
export { mathStyles as styles } from './math-styles.ts'
import { make, read } from './temml.ts'

/** What Temml makes. A text has only `text`. */
type Node = {
  type?: string
  children?: Node[]
  attributes?: Record<string, string>
  classes?: string[]
  style?: Record<string, unknown>
  text?: string
  href?: string
  toMarkup(): string
}
type Reader = Tokens & {
  mode: string
  macros: {
    builtins: Record<string, (reader: { consumeArgs(): object[][] }) => string>
    set(name: string, value: string): void
  }
}

// ---- Before Temml

const tagPlace = 'a number goes at the end, as \\tag{2.2}'
/** A comment, `\verb`, the start and end of what has a number by itself, the place of the lines of `aligned` and `array`, and of the sign over a `\cfrac`, the columns of `bmatrix*` after a matrix with no star, a number, and each other sign after a backslash. */
const parts =
  /(%[^\n]*)|\\verb\*?([^*a-zA-Z\s]).*?\2|\\(begin|end)\s*\{\s*(equation|align|gather|alignat|multline|CD)\s*\}|(\\begin\s*\{\s*(?:aligned|gathered|alignedat|d?array)\s*\}|\\cfrac)\[[tbclr]\]|(\\begin\s*\{\s*(?:[pbBvV]|small)?matrix\s*\})\[([lcr| ]+)\](?!\s*(?:[&^_]|\\\\|\\end))|\\tag(?![a-zA-Z@])\s*\*?\s*\{((?:[^{}\\]|\\[^]|\{[^{}]*\})*)\}|\\[^]/g
/** What can stand after the number: a space, a new line, a label, a comment, and the end of what it is in. */
const last =
  /^(?:\s|~|\\[\\ ,;:]|\\q?quad(?![a-zA-Z@])|\\label\s*\{[^{}]*\}|%[^\n]*(?:\n|$))*(\\end\s*\{(?:equation|align|gather|alignat|multline)\*?\}(?:\s|%[^\n]*(?:\n|$))*)?$/
const hides = 'has a "%" that hides the rest of its line. Write \\% for a per cent sign'
/** The marks of maths on a page. A model often leaves them around its source. */
const marks = /^\s*(\$\$?|\\\(|\\\[)((?:[^$\\]|\\[^])*)(\$\$?|\\\)|\\\])\s*$/
const closes: Record<string, string> = { $: '$', $$: '$$', '\\(': '\\)', '\\[': '\\]' }

/** Takes the number out, and stops Temml from counting equations. */
function prepare(all: string): { own: string; number: string; hasHidden: boolean; mistake: string } {
  const pair = marks.exec(all)
  const source = pair && closes[pair[1]!] === pair[3] ? pair[2]! : all
  let number = ''
  let end = source.length
  let hasHidden = false
  let mistake = ''
  let tags = 0
  const own = source
    .replace(
      parts,
      (
        all,
        comment?: string,
        _?: string,
        side?: string,
        name?: string,
        start?: string,
        matrix?: string,
        columns?: string,
        tag?: string,
        ...rest
      ) => {
        const at = rest[0] as number
        if (comment) {
          const isHiding = !!comment.slice(1).trim()
          if (isHiding) hasHidden = true
          // `x% of 80` has lost its backslash. The words are a comment only at the start of a line, and after the end of a row or a number. A line of maths can end in a bare one, but not after the last digit.
          if (
            isHiding
              ? !/(?:^|\\\\(?:\[[^\]]*\])?|\\(?:tag|label)\s*\*?\s*\{[^{}]*\})\s*$/.test(
                  source.slice(source.lastIndexOf('\n', at) + 1, at),
                )
              : /\d/.test(source[at - 1] ?? '') && !source.slice(at + all.length).trim()
          )
            mistake = `it ${hides}`
        }
        if (tag !== undefined && ++tags > 1) mistake = 'one equation has one number'
        if (at >= end) return all
        if (name === 'CD') mistake = 'a CD diagram does not work here'
        if (side) return `\\${side}{${name}*}`
        if (start) return start
        if (matrix) {
          if (columns!.includes('|')) mistake = 'a line in a matrix works only in \\begin{array}{c|c}'
          return matrix
        }
        const after = tag === undefined ? null : last.exec(source.slice(at + all.length))
        if (!after) return all
        const written = tag!
          .replace(/[()$]/g, '')
          .replace(/^\s*eq(?:uation|n)?\b\.?/i, '')
          .replaceAll("'", '′')
          .trim()
        number = numberOf(written)
        if (!number && tag!.trim()) mistake ||= 'a number has at most 12 letters and digits, as \\tag{2.2}'
        end = at
        return `\0${after[1]?.replace(/\*?\}/, '*}') ?? ''}\0`
      },
    )
    .replace(/\0([^]*?)\0[^]*/, '$1')
    // The other line over a letter
    .replaceAll('\u0305', '\u0304')
    // Temml loses the prime of `f'²`.
    .replace(/'([⁰¹²³⁴-⁹⁺⁻ⁿ]+)/g, (_, power: string) => `'^{${power.normalize('NFKD')}}`)
  // The space of `\ ` is maths. The end of a source can have lost it.
  return {
    own: own
      .trimStart()
      .replace(/(?<!\\)\s+$/, '')
      .replace(/(?<!\\)(?:\\\\)*\\$/, '$& '),
    number,
    hasHidden,
    mistake,
  }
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

/** Puts a label where its command says: over or under its base, and never beside it as a power or an index. Temml does so only for some. */
function placeLabels(group: { stack?: boolean; base?: { type?: string } }): void {
  const { base } = group
  if (group.stack && base) base.type = 'op' // `\overset` over a letter was a power
  if (base?.type !== 'horizBracket') return // `\underbrace{a}^{b}`, and `\overbrace{a}_{b}`
  group.stack = true
  group.base = { type: 'op', limits: true, alwaysHandleSupSub: true, body: [base] } as object
}

/** What Temml reads: a sign, or a command with its parts. */
type Part = {
  type?: string
  text?: string
  name?: string
  family?: string
  base?: Part
  sup?: Part
  sub?: Part
  body?: unknown
  loc?: { start: number; end: number; lexer: { input: string } }
}
const isDigit = (part?: Part) => part?.type === 'textord' && /^\d$/.test(part.text!)
const touch = (a?: Part, b?: Part) => !!a?.loc && a.loc.end === b?.loc?.start
const isNewLine = (part?: Part) => part?.type === 'cr'

/** Looks at the signs beside each other. Temml makes one number of `1,2`, and we do so only when three digits follow each comma. */
function checkSigns(all: Part[]): void {
  let run = ''
  let commas: number[] = []
  for (let i = 0; i <= all.length; i++) {
    const part = all[i]
    const { base, sup, sub } = part ?? {}
    // `x^10` is x¹0 in LaTeX, `e^-x` is e⁻x, and `e^(x)` has only a bracket up. Nobody means that. `e^-` before a space, a sign or
    // most commands is an electron. In `1s^22s^2`, the second 2 begins a shell.
    for (const [mark, script] of [
      ['^', sup],
      ['_', sub],
    ] as const) {
      const sign = script?.type === 'ordgroup' && !script.loc ? (script.body as Part[]).at(-1) : script // after a prime
      const { text = '', loc } = sign ?? {}
      const after = loc?.lexer.input.slice(loc.end) ?? ''
      if (loc && /^[([]$/.test(text))
        throw new Wrong(`a bracket after ${mark} needs braces: write e${mark}{(…)} or e${mark}{…}`)
      const isShell =
        isDigit(sign) && /^[spdf]$/.test(base?.text ?? '') && isDigit(all[i - 1]) && /^\d[spdf](?![a-zA-Z])/.test(after)
      const more = isShell
        ? null
        : (isDigit(sign)
            ? /^\d+/
            : /^[-−–]$/.test(text)
              ? /^(?:\d+|[a-zA-Z]|\\(?:lambda|alpha|beta|omega|Delta|[dt]?frac|sqrt)(?![a-zA-Z]))/
              : text === '+' && isDigit(base)
                ? /^\d+/
                : null
          )?.exec(after)
      if (loc && more)
        throw new Wrong(
          `more than one sign after ${mark} needs braces: write x${mark}{${text.replace('–', '-')}${more[0]}}${isDigit(sign) ? `, or x${mark}${text} ${more[0]} with a space` : ''}`,
        )
    }
    // In the physics package, `\div` is a divergence.
    if (part?.text === '\\div' && part.family === 'open')
      throw new Wrong('a \\div needs something before it. For a divergence, write \\nabla\\cdot')
    const sign =
      isDigit(part) || (part && !part.base && /^[,.]$/.test(part.text ?? ''))
        ? part!.text!
        : isDigit(base)
          ? base!.text!
          : ''
    if (!sign || (i && !touch(all[i - 1], base ?? part))) {
      const isNumber = /^\d{1,3}(?:,\d{3})+(?:\.\d*)?,?$/.test(run)
      for (const at of commas)
        if (!isNumber) delete all[at]!.loc
        else if (isDigit(all[at + 1]) || isDigit(all[at + 1]?.base)) all[at] = { type: 'ordgroup', body: [all[at]] }
      run = ''
      commas = []
    }
    if (sign === ',' && run) commas.push(i)
    run += sign
  }
}

/** Counts the parts that Temml will make from what it read, and stops at the limit. Temml can hold one part in two places, and then the
 * work doubles at each level, so the count must not wait for its end. `times` says how often Temml makes this part. On its way, it puts each
 * label in its place, and refuses what would be another equation. */
function countParts(found: unknown, count: { left: number }, times = 1): void {
  if (typeof found !== 'object' || !found) return
  if (Array.isArray(found)) {
    checkSigns(found)
    for (const each of found) countParts(each, count, times)
    return
  }
  const { type, body } = found as Part
  if (type === 'cr') throw new Wrong('a new line works only in aligned, cases or a matrix')
  // The last one in `equation` does nothing.
  if (type === 'array')
    for (const { body: cell } of (body as Part[][]).flat())
      while (Array.isArray(cell) && isNewLine(cell.at(-1))) cell.pop()
  // Each short row becomes as long as the longest.
  count.left -=
    times *
    (1 +
      (type === 'array' && Array.isArray(body)
        ? body.length * Math.max(0, ...body.map((row: unknown[]) => row.length))
        : 0))
  if (count.left < 0) throw new Wrong(tooMany)
  for (const [name, value] of Object.entries(found))
    if (name !== 'loc' && name !== 'token') countParts(value, count, times * (repeats[type ?? ''] ?? 1))
  if (type === 'supsub') placeLabels(found)
}

/** Commands that work in another way here. They are new for each drawing, because Temml changes the object. */
function commands(warnings: Set<string>): Record<string, unknown> {
  const made: Record<string, unknown> = {
    // Each equation has its number in one way only. A label has no use without a link to it.
    '\\tag': () => {
      throw new Wrong(tagPlace)
    },
    '\\nonumber': '',
    '\\mbox': '\\text{#1}',
    '\\label': (reader: Reader) => {
      reader.consumeArgs(1)
      return ''
    },
    // It hides the next command from this list.
    '\\noexpand': '',
    // `√25` has no line, so nobody knows where the root ends.
    '√': ({ mode }: Reader) => {
      if (mode === 'math') throw new Wrong('a √ does not say where it ends. Write \\sqrt{…}')
      return { tokens: [{ text: '√', noexpand: true }], numArgs: 0 }
    },
  }
  // With a command of its own, a short source can grow without an end. Only the space between rows can change.
  for (const name of [
    '\\def',
    '\\gdef',
    '\\edef',
    '\\xdef',
    '\\let',
    '\\futurelet',
    '\\global',
    '\\long',
    '\\newcommand',
    '\\renewcommand',
    '\\providecommand',
  ])
    made[name] = (reader: Reader) => {
      let command = reader.popToken()
      if (command.text === '{') {
        command = reader.popToken()
        reader.popToken()
      }
      const value =
        command.text === '\\arraystretch'
          ? reader
              .consumeArgs(1)[0]!
              .map((each) => each.text)
              .reverse()
              .join('')
          : ''
      if (!/^\d*\.?\d+$/.test(value)) throw new Wrong(`it has ${name}, and an equation cannot make commands of its own`)
      reader.macros.set('\\arraystretch', value)
      return ''
    }
  let written = 0
  const count = (signs: number) => {
    if ((written += signs) > 50_000) throw new Wrong(tooMany)
  }
  for (const name of ['\\ce', '\\pu'])
    made[name] = (reader: Reader) => {
      const words = wordsOf(reader.consumeArgs(1)[0]!)
      // Each `//` doubles the text. Two are enough for each unit that we know.
      if (words.split('//').length > 3) throw new Wrong(tooMany)
      const text = chemistry(
        name,
        words,
        (text) => reader.macros.builtins[name]!({ consumeArgs: () => [[{ text, loc: { start: 0 } }]] }),
        (warning) => warnings.add(warning),
      )
      count(text.length)
      return text
    }
  // `\mathrm{m s^{-2}}` is metres per second squared. With no space it would be milliseconds.
  made['\\mathrm'] = (reader: Reader) => {
    const all = reader.consumeArgs(1)[0]!
    const isWord = (token?: { text: string }) => /^[a-zA-Z}]$/.test(token?.text ?? '')
    return {
      tokens: [
        { text: '}' },
        ...all.map((each, i) =>
          each.text === ' ' && isWord(all[i - 1]) && isWord(all[i + 1]) ? { text: '\\,' } : each,
        ),
        { text: '{' },
        { text: '\\mathrm', noexpand: true },
      ],
      numArgs: 0,
    }
  }
  return { ...made, ...physics(count) }
}

// ---- After Temml

const ignoredColour = 'has a colour that we ignore. Use red, green, blue or orange.'
const colourOf: Record<string, string> = {
  '#ff0000': 'red',
  '#00ff00': 'green',
  '#0000ff': 'blue',
  '#ff8000': 'orange',
} satisfies Record<string, keyof typeof colours>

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
  const take = (from: Node, names: string[]) =>
    Object.fromEntries(names.filter((name) => name in from.style!).map((name) => [name, from.style![name]]))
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
  return size
    ? Number(size) * { em: 1, ex: 0.5, pt: 0.1, px: 0.1, '%': 0.01 }[unit as 'em']!
    : Number(value) === 0
      ? 0
      : 99
}
/** What is in a part. Temml puts an object of its own there when nothing is. */
const inside = (node: Node): Node[] => (Array.isArray(node.children) ? node.children : [])
const indexes = /^(?:msub|msup|msubsup|mmultiscripts|munder|mover|munderover)$/
/** The size of the letters in a part, beside the letters around it. An index is smaller. */
const sizeIn = (node: Node, i: number): number =>
  emOf(node.attributes?.mathsize ?? '1em') *
  (node.attributes?.scriptlevel === '1' || (i > 0 && indexes.test(node.type ?? '')) ? 0.71 : 1)
/** The width of a sign in the maths font, in em. The groups are not wrong by more than a tenth. */
const widthOfSign = (sign: string): number =>
  /[\p{M}\p{Default_Ignorable_Code_Point}]/u.test(sign)
    ? 0
    : /[\s.,:;!|'`ijlI∣⋅′]/.test(sign)
      ? 0.27
      : /[()[\]{}/ftrsJ]/.test(sign)
        ? 0.36
        : /[mwMW…⋯∑∏∞←-⇿]/.test(sign)
          ? 0.92
          : /[\p{Lu}\p{Sm}]/u.test(sign)
            ? 0.7
            : 0.51
/** The empty space that a part makes. A browser puts some at the sides of a sign such as `<`; Temml writes it when it is another one. */
const spaceOf = ({ type, attributes = {}, children }: Node): number =>
  type === 'mspace'
    ? emOf(attributes.width)
    : type === 'mo' && !Object.keys(attributes).length && /\p{Sm}/u.test(children?.[0]?.text ?? '')
      ? 0.5
      : 0
const stacks = /^(?:mfrac|mover|munder|munderover|mtable)$/
/** About how wide a part is, in em. Of parts above each other, the widest counts. */
function widthOf(node: Node): number {
  if (node.text !== undefined) return [...node.text].reduce((sum, sign) => sum + widthOfSign(sign), 0)
  if (node.type === 'mspace') return spaceOf(node)
  if (node.attributes?.width === noWidth || node.type === 'annotation') return 0
  const all = inside(node).map((child, i) => widthOf(child) * sizeIn(node, i))
  if (stacks.test(node.type ?? '')) return Math.max(0, ...all)
  if (node.type === 'msubsup') return (all[0] ?? 0) + Math.max(all[1] ?? 0, all[2] ?? 0)
  return all.reduce((sum, each) => sum + each, spaceOf(node))
}
/** How much larger than the letters around it the largest letters in a part are. */
const largestIn = (node: Node): number =>
  Math.max(1, ...inside(node).map((child, i) => largestIn(child) * sizeIn(node, i)))

const ignoredMove = 'has a move that we ignore, because it can put a part over other words.'
/** How far a part can be raised, and how far maths can go back over itself, in em. */
const farthest = 1
/** The styles cut what is outside the box of the maths: 0.5em in a line, and nothing at the sides on a line of its own. So no part of ours
 * goes further than this. It stays under the wall, because the sizes here are a guess. */
const margin = 0.4
/** Temml writes this for a part that has no width. */
const noWidth = '0.1px'
const oneSign = 'a \\not goes before one sign'
const count = (text: string, what: RegExp) => text.match(what)?.length ?? 0
const textOf = (node: Node): string => node.text ?? inside(node).map(textOf).join('')

/** What safe.ts takes out of a source, or most of it. notAllowed looks for all of it. This one is here only for a clear message: the
 * whole of safe.ts would cost 1 KB. */
const harmful =
  /[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufff9-\ufffc\p{Cs}\u{1d159}\u{1d173}-\u{1d17a}]|\p{M}{9}/u

/** What the walk knows: the levels around a part, the size of its letters, how far it is raised, whether nobody sees it, the tag around it, and whether a part around it has no width. */
type Place = {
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
class Walk {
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
    const left = attributes.lspace === '-1width' ? 1 : attributes.lspace === '-0.5width' ? 0.5 : 0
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

  /** Walks through what is in a part. Parts above each other begin at the same place, and the widest one says where the next part is. */
  makeInside(node: Node, place: Place): void {
    const { type = '', attributes = {} } = node
    const all = inside(node)
    const isStacked = stacks.test(type)
    const isIndexed = type === 'msubsup'
    const { x, back } = this
    const width = isStacked ? widthOf(node) * place.size : 0
    let from = x
    let fromBack = back
    let end = x + width
    let most = 0
    for (const [i, child] of all.entries()) {
      const size = place.size * sizeIn(node, i)
      if (isStacked) from = x + Math.max(0, width - widthOf(child) * size) / 2
      if (isStacked || (isIndexed && i)) {
        this.x = from
        this.back = fromBack
      }
      const inner = { ...place, size, parent: type, isNarrow: place.isNarrow || attributes.width === noWidth }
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
    // The arrow of `\cancelto` stands over its maths.
    if (node.classes?.includes('tml-cancelto')) this.x = x
    if (attributes.height === '0px' && all[0]?.type === 'mphantom') this.kept.push(textOf(node))
    if (attributes.width !== noWidth) return
    // A part with no width does not move what follows.
    const size = this.x - x
    Object.assign(this, { x, back })
    if (size > 0 && !place.isHidden && hasInk(node)) this.checkWidth(node, x, size, place)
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
      if (node.text === '\u0338') throw new Wrong(oneSign)
      const width = widthOf(node) * place.size
      this.x += width
      if (!place.isHidden) this.back = Math.max(0, this.back - width / 2)
      return
    }
    // Only text can be in these. Temml puts whole parts in the `mo` of `\mathop{ab}` and `\stackrel`.
    if (/^m[inos]$|^mtext$/.test(node.type ?? '') && inside(node).some((child) => child.text === undefined)) {
      node.type = 'mrow'
      node.attributes = {}
    }
    const { type, attributes = {} } = node
    if (type === 'annotation') return
    const Part = node.constructor as new (type: string, children: Node[]) => Node
    if (type)
      place = {
        ...place,
        depth: place.depth + 1,
        fractions: place.fractions + (type === 'mfrac' || type === 'mroot' ? 1 : 0),
        isHidden: place.isHidden || type === 'mphantom',
      }
    if (place.depth > deepest || place.fractions > mostFractions) throw new Wrong(tooDeep)
    // Each of these has a fixed number of parts. Temml can give several signs for one of them, and a browser then puts all in a row.
    if (/^m(?:frac|root|su|multi|under|over)/.test(type ?? ''))
      node.children = inside(node).map((child) => (child.type ? child : new Part('mrow', inside(child))))
    if (type === 'mtable') fillRows(node)
    this.x += spaceOf(node) * place.size
    if (type === 'mpadded') place = this.checkHeight(node, place)
    const names = (node.classes ?? []).filter(Boolean).map((name) => (name.startsWith('tml-') ? name : `tml-${name}`))
    const colour = (value: string) => {
      const name = colourOf[value.toLowerCase()]
      if (name) names.push(`ubc-m-${name}`)
      else this.warnings.add(ignoredColour)
    }
    const written = Object.entries(node.style ?? {}).map(
      ([name, value]) => `${name.replace(/[A-Z]/g, (each) => `-${each.toLowerCase()}`)}:${String(value).trim()}`,
    )
    if (attributes.style)
      written.push(
        ...attributes.style
          .split(';')
          .filter(Boolean)
          .map((each) => each.replace(/\s*:\s*/, ':').trim()),
      )
    for (const each of written) {
      if (each === 'display:block math' || each === 'color:undefined') continue // the class tml-display does the first one
      if (each.startsWith('color:')) {
        colour(each.slice(6))
        continue
      }
      const frame = /^(border:0\.0667em solid) /.exec(each)?.[1]
      if (frame) this.warnings.add(ignoredColour)
      if (each.startsWith('margin-left:-')) {
        const size = emOf(each.slice(13)) * place.size
        // After one move too many, no other counts: words between them could carry it on.
        if (this.back + size > farthest) this.isFull = true
        if (this.isFull || size - this.x > this.edge) {
          // Before the first sign, nobody sees a difference.
          if (this.x) this.warnings.add(ignoredMove)
          continue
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
      }
      // The room of a part that is raised, up to the next tenth.
      const name =
        classes.get(
          frame ??
            each.replace(
              /^(padding:.*?)(0?\.\d+)em/,
              (_, before: string, room: string) => `${before}${Math.ceil(Number(room) * 10 - 0.001) / 10}em`,
            ),
        ) ?? classes.get(each)
      if (name) names.push(name)
      else this.warnings.add(`has a size or a space that we ignore: ${each}.`)
    }
    if (attributes.mathcolor) colour(attributes.mathcolor)
    const sign = inside(node).at(-1)
    if (type === 'mover' && sign?.attributes?.stretchy === 'false' && textOf(sign) === '‾') names.push('ubc-m-bar')
    // A rule is ink. All others are a ground behind the maths.
    if (attributes.mathbackground && type === 'mspace') names.push('ubc-m-ink')
    else if (attributes.mathbackground) this.warnings.add(ignoredColour)
    for (const name of ['style', 'id', 'mathcolor', 'mathbackground']) delete attributes[name]
    if (type) {
      node.style = {}
      node.classes = [...new Set(names)]
    }
    this.makeInside(node, place)
  }
}

/** Whether there is anything to see. */
const hasInk = (node: Node): boolean =>
  node.type !== 'mphantom' &&
  node.type !== 'annotation' &&
  (!!node.classes?.includes('ubc-m-ink') ||
    (node.type === 'mspace' && !!node.attributes?.mathbackground) ||
    (node.text !== undefined ? /[^\s\u2061-\u2064]/.test(node.text) : inside(node).some(hasInk)))

// ---- The reasons

function reasonOf(error: unknown, source: string): string {
  if (error instanceof Wrong) return error.mistake
  const message = String((error as Error | undefined)?.message ?? '').trim()
  if (message.startsWith('Too many expansions')) return tooMany
  const mark = /'(\$|\\[()[\]])'|(?:Mismatched|name:) (\\[()[\]])/.exec(message)
  if (mark) return `leave out the ${mark[1] === '$' ? '$ signs' : (mark[1] ?? mark[2])}`
  const command = /^(?:Unsupported function name|Undefined control sequence): (\\(?:[a-zA-Z@]+|[^]))/.exec(message)?.[1]
  if (command) return `it has ${command}, a command that we do not know`
  const braces = source.match(/%[^\n]*|\\[^]|[{}]/g) ?? []
  if (braces.filter((each) => each === '{').length > braces.filter((each) => each === '}').length)
    return 'a { has no closing }'
  if (message.startsWith("Expected '\\right'")) return 'a \\left has no \\right'
  if (/^(?:The (?:split|equation) environment accepts|Too many math in a row)/.test(message))
    return 'a row has too many columns'
  return ''
}

const render: Renderer = (source, { block }): Drawing | Mistake => {
  const { own, number, hasHidden, mistake } = prepare(source)
  const itsNumber = number ? { number } : {}
  const wrong = (mistake: string): Mistake => ({ mistake, ...itsNumber })
  const warnings = new Set<string>()
  const options = {
    displayMode: block,
    throwOnError: true,
    annotate: true,
    trust: false,
    strict: false,
    maxExpand: 1000,
    maxSize: [20, 20],
    macros: commands(warnings),
  }
  if (mistake) return wrong(mistake)
  let math: Node
  try {
    // Temml refuses `align` in a line of words, and it can draw it.
    const found = read(own, { ...options, displayMode: true }) as Part[]
    // A new line makes a row here, and nowhere else.
    const rows: Part[][] = [[]]
    for (const part of found)
      if (isNewLine(part)) rows.push([])
      else rows.at(-1)!.push(part)
    const full = rows.filter((row) => row.length)
    countParts(full, { left: most })
    math = make(
      full.flatMap((row, i) => (i ? [{ type: 'cr', newLine: true }, ...row] : row)),
      own,
      options,
    ) as Node
    const table = math.children?.[0]?.children?.[0]
    if (!block && table?.style) delete table.style.width // `multline` is as wide as its page
    if (block && full.length > 1) Object.assign(table!, { attributes: { displaystyle: 'true' }, classes: ['jot'] })
  } catch (error) {
    const reason = reasonOf(error, own)
    return wrong(hasHidden && /^(?:a .* has no .*)?$/.test(reason) ? `it ${hides}` : reason)
  }
  const walk = new Walk(block ? 0 : margin)
  walk.warnings = warnings
  if (hasHidden) walk.warnings.add(`${hides}.`)
  try {
    walk.makeAlone(math, { depth: 0, fractions: 0, size: 1, raised: 0, isHidden: false, parent: '', isNarrow: false })
  } catch (error) {
    // Any other one is a mistake of ours. `draw` keeps it from the reader, and a test must see it.
    if (error instanceof Wrong) return wrong(error.mistake)
    throw error
  }
  if (!hasInk(math)) return wrong('there is nothing to draw')
  // Temml loses the line of `\not` before a digit and before some letters.
  if (count(own, /\\not(?![a-zA-Z])/g) > count(textOf(math), /\u0338/g)) return wrong(oneSign)
  // notAllowed knows one code for each sign, and Temml writes another one for this.
  return { html: math.toMarkup().replaceAll('&#x27;', '&#39;'), warnings: [...walk.warnings], ...itsNumber }
}
export default render

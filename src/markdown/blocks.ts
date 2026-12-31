// Reads the blocks of a text line by line: fences, maths, headings, rules, quotes, lists, tables and paragraphs.
// The text is never trusted: read the top of src/markdown.ts before you change a rule here.
import { fit } from '../budget.ts'
import { clean, directionOf, el, isBlank, kidsOf, showCode, sourceOf, tagOf, wordsOf, type Part } from '../part.ts'
import { inline } from './inline.ts'
import { formula, levels, maths, type Block, type Reading } from './reading.ts'

/** What a fence with this name makes. A new kind is one line here. */
export const specialFences = new Map([
  ['math', 'ubc-formula'],
  ['mermaid', 'ubc-diagram'],
  ['smiles', 'ubc-molecule'],
])

const columns = 30

const codeBlock = (text: string, language = '') =>
  el('pre', [el('code', showCode(text))], /^[\w+#.-]{1,40}$/.test(language) ? { 'data-language': language } : undefined)

const indentOf = (line: string) => /^[ \t]*/.exec(line)![0].replaceAll('\t', '    ').length
/** Takes at most this many spaces from the start of a line. */
const outdent = (line: string, size: number) =>
  size ? ' '.repeat(Math.max(0, indentOf(line) - size)) + line.replace(/^[ \t]+/, '') : line
const itemOf = (line: string) => /^\s*([-*+]|(\d{1,3})[.)])[ \t]+(?=\S)/.exec(line)
/** An item with nothing in it. It is one only between other items. */
const emptyItemOf = (line: string) => /^\s*([-*+]|(\d{1,3})[.)])[ \t]*$/.exec(line)
const isRule = (line: string) => /^(-{3,}|\*{3,}|_{3,})$/.test(line.replace(/\s+/g, ''))

function cellsOf(line: string): string[] {
  const cells = line
    .trim()
    .replace(/^\|/, '')
    .split(/(?<!\\)\|/)
  if (cells.length > 1 && !cells.at(-1)!.trim()) cells.pop()
  return cells.map((cell) => cell.trim().replaceAll('\\|', '|'))
}

/** A kind of block at a line: how to read it, nothing for ordinary words, or "wait" when more must come first. */
type Kind = (() => Part) | 'wait' | undefined

/** For an end of maths, the last answer. It is the same for each line from `from` to before `to`, because nothing between them ends maths.
 * With "more", nobody looked further, so the next look goes on from there. */
type Answer = { from: number; to: number; answer: number | undefined | 'more' }

/**
 * What the reading of the blocks of one text knows. `i` is the first line that no block has. The loop in `read` moves it past the first line
 * of a block. Then only the function for that kind of block moves it, past the rest. `kindOf` and `endOfMaths` only look, and move nothing.
 */
type Lines = {
  lines: string[]
  i: number
  reading: Reading
  open: boolean
  depth: number
  /** The last line when it can still change, and the end of the lines that we can judge. */
  growing: number
  end: number
  answers: Map<string, Answer>
}

/** Reads the words of a block that ends before line `i`. */
const wordsAt = (doc: Lines, words: string) => inline(words, doc.reading, doc.open && doc.i === doc.end)
/** Reads the lines inside a block that ends before line `i`. */
const inside = (doc: Lines, lines: string[], isLast = true) =>
  read(lines.join('\n'), doc.reading, doc.open && isLast && doc.i === doc.end, doc.depth + 1).inner

/** The line after the maths that starts here, or 0 when it is only words. Nothing when the end can still come. Maths has no empty line in it,
 * and at most 100 lines. */
function endOfMaths({ lines, growing, answers }: Lines, from: number): number | undefined {
  const mark = lines[from]!.trim().slice(0, 2)
  const last = maths[mark]!
  const known = answers.get(last)
  let to = from
  if (known && from >= known.from && from < known.to) {
    if (known.answer !== 'more') return known.answer
    to = known.to
  }
  let answer: number | undefined = 0
  for (; to < lines.length; to++) {
    // Without this, a mark that never ends holds back all that arrives after it.
    if (to - from > 100) {
      answers.set(last, { from, to, answer: 'more' })
      return 0
    }
    const at = lines[to]!.indexOf(last, to === from ? lines[to]!.indexOf(mark) + 2 : 0)
    if (to === growing) answer = undefined
    else if (at >= 0 && isBlank(lines[to]!.slice(at + 2))) answer = to + 1
    else if (at < 0 && !isBlank(lines[to]!)) continue
    break
  }
  answers.set(last, { from, to, answer })
  return answer
}

function fenceKind(doc: Lines, from: number, fenced: RegExpExecArray): Kind {
  if (from === doc.growing) return 'wait'
  return doc.open || doc.lines[from + 1] !== undefined ? () => fence(doc, from, fenced) : undefined
}

/** Nothing when the lines here are not maths. */
function mathsKind(doc: Lines, from: number): Kind {
  const to = endOfMaths(doc, from)
  if (to === undefined) return 'wait'
  const source = to ? doc.lines.slice(from, to).join('\n').trim().slice(2, -2).trim() : ''
  if (isBlank(source)) return
  return () => {
    doc.i = to
    return sourceOf(source, true) ? formula(source, true) : codeBlock(source)
  }
}

/** A heading, a rule, a quote or a list: what the start of one line says. */
function lineKind(doc: Lines, from: number, line: string, isInside: boolean): Kind {
  const { reading, depth } = doc
  const [, hashes, title] = /^(#{1,6})[ \t]+(\S[^]*)/.exec(line) ?? []
  if (title)
    return () =>
      el(`h${Math.min(6, reading.heading + hashes!.length - 1)}`, wordsAt(doc, title.replace(/ #{1,6}$/, '').trim()))
  if (isRule(line)) return () => el('hr')
  if (depth < levels && /^>[>\s]*[^>\s]/.test(line)) return () => quote(doc, from)
  const item = itemOf(line)
  if (depth < levels && item && !(isInside && item[2] && Number(item[2]) !== 1)) return () => list(doc, from, item[2])
  return
}

/** A table, when the next line is its rule. */
function tableKind(doc: Lines, from: number, line: string): Kind {
  const next = doc.lines[from + 1]
  if (doc.open && (next === undefined || (from + 1 === doc.growing && /^[\s|:-]*$/.test(next)))) return 'wait'
  const rule = cellsOf(next ?? '')
  if (
    next?.includes('|') &&
    rule.length <= columns &&
    rule.length === cellsOf(line).length &&
    rule.every((cell) => /^:?-+:?$/.test(cell))
  )
    return () => table(doc, from, rule.length)
  return
}

/** The kind of block at a line. With `isInside`, the line comes after the first line of a paragraph. */
function kindOf(doc: Lines, from: number, isInside: boolean): Kind {
  const line = doc.lines[from]!.trim()
  const fenced = /^(`{3,}(?=[^`]*$)|~{3,})\s*(\S*)([^]*)$/.exec(line)
  if (fenced) return fenceKind(doc, from, fenced)
  const found = /^(\$\$|\\\[)/.test(line) ? mathsKind(doc, from) : undefined
  return found ?? lineKind(doc, from, line, isInside) ?? (line[0] === '|' ? tableKind(doc, from, line) : undefined)
}

/** The lines of a fence, and whether its end came. */
function fenceLines(doc: Lines, from: number, mark: string): { code: string[]; isClosed: boolean } {
  const { lines, growing, open } = doc
  const size = indentOf(lines[from]!)
  const code: string[] = []
  let isClosed = false
  for (; doc.i < lines.length && !isClosed; doc.i++) {
    const now = lines[doc.i]!.trim()
    isClosed = doc.i !== growing && now.length >= mark.length && !now.replaceAll(mark[0]!, '')
    if (!isClosed) code.push(outdent(lines[doc.i]!, size))
  }
  // The last line can still become the end of the fence.
  if (!isClosed && (open ? /^(`*|~*)$/ : /^$/).test(code.at(-1)?.trim() ?? 'a')) code.pop()
  return { code, isClosed }
}

function fence(doc: Lines, from: number, [, mark, language, name]: RegExpExecArray): Part {
  const { code, isClosed } = fenceLines(doc, from, mark!)
  const tag = isClosed && !isBlank(code.join('\n')) && specialFences.get(language!.toLowerCase())
  // Empty lines at the ends of a drawing would be a gap.
  const hasInk = (line: string) => !isBlank(line)
  const source = tag && sourceOf(code.slice(code.findIndex(hasInk), code.findLastIndex(hasInk) + 1).join('\n'), true)
  if (!tag || !source) return codeBlock(code.join('\n'), language)
  if (tag === 'ubc-formula') return formula(source.trim(), true)
  const title = clean(name!, 200)
  return el(tag, [source], title ? { name: title } : undefined)
}

function quote(doc: Lines, from: number): Part {
  const { lines, end } = doc
  while (doc.i < end && lines[doc.i]!.trim()[0] === '>') doc.i++
  const quoted = lines.slice(from, doc.i).map((each) => each.trimStart().slice(1).replace(/^ /, ''))
  return el('blockquote', inside(doc, quoted))
}

type Item = { number: number; lines: string[] }

/** The items of a list, each with its own lines. `number` is the number of the first item, when the list has numbers. */
function itemsOf(doc: Lines, from: number, number: string | undefined): Item[] {
  const { lines, end } = doc
  const first = indentOf(lines[from]!)
  const items: Item[] = []
  for (doc.i = from; doc.i < end; doc.i++) {
    const line = lines[doc.i]!
    const isIn = indentOf(line) >= first + 2
    const item = itemOf(line) ?? emptyItemOf(line)
    if (item && !isIn && !isRule(line) && !item[2] === !number)
      items.push({ number: Number(item[2]), lines: [line.slice(item[0].length)] })
    else if (isIn || isBlank(line)) items.at(-1)!.lines.push(line)
    else break
  }
  return items
}

function list(doc: Lines, from: number, number: string | undefined): Part {
  const items = itemsOf(doc, from, number)
  // Many writers number each item 1, and mean 1, 2, 3. Any other number that is not the next one is what the writer wants to say.
  const isOnes = items.every((each) => each.number === 1)
  const kids = items.map(({ number, lines: [line, ...rest] }, n) => {
    // Many writers move the next line in by less than the width of the mark. So its own place counts.
    const size = indentOf(rest.find((each) => !isBlank(each)) ?? '')
    const parts = inside(doc, [line!, ...rest.map((each) => outdent(each, size))], n === items.length - 1)
    // The first words are in the item itself. So nothing changes when a second paragraph comes.
    return el(
      'li',
      tagOf(parts[0]) === 'p' ? [...kidsOf(parts[0]), ...parts.slice(1)] : parts,
      n && number >= 0 && !isOnes && number !== items[n - 1]!.number + 1 ? { value: `${number}` } : undefined,
    )
  })
  return el(number ? 'ol' : 'ul', kids, number && Number(number) !== 1 ? { start: `${Number(number)}` } : undefined)
}

/** One row of a table, from the line `at`. */
function row(doc: Lines, at: number, width: number, tag: string, attrs?: Record<string, string>): Part {
  const cells = cellsOf(doc.lines[at]!)
  // Words past the last column stay, in the last cell.
  if (cells.length > width) cells.push(cells.splice(width - 1).join(' | '))
  return el(
    'tr',
    cells.map((cell, n) =>
      el(tag, inline(cell, doc.reading, at === doc.growing && n === cells.length - 1, true), attrs),
    ),
  )
}

function table(doc: Lines, from: number, width: number): Part {
  const rows = [el('thead', [row(doc, from, width, 'th', { scope: 'col' })])]
  const body: Part[] = []
  while (++doc.i < doc.end && doc.lines[doc.i]!.trim()[0] === '|') body.push(row(doc, doc.i, width, 'td'))
  if (body[0]) rows.push(el('tbody', body))
  return el('div', [el('table', rows)], {
    class: 'table-scroll ubc-simple',
    role: 'region',
    tabindex: '0',
    'aria-label': 'Table',
  })
}

function paragraph(doc: Lines, from: number): Part {
  const { lines, end } = doc
  while (doc.i < end && !isBlank(lines[doc.i]!) && !kindOf(doc, doc.i, true)) doc.i++
  return el(
    'p',
    wordsAt(
      doc,
      lines
        .slice(from, doc.i)
        .map((each) => each.trim())
        .join('\n'),
    ),
  )
}

/** A paragraph or a heading that nobody can see is a gap. */
const isGap = (part: Exclude<Part, string>) =>
  part.tag !== 'hr' && (!part.kids[0] || (/^(p|h\d)$/.test(part.tag) && isBlank(wordsOf(part.kids))))

/** Takes an outer block through the gate. */
function keep({ reading }: Lines, blocks: Block[], from: number, part: Part): void {
  const passed = fit(part, reading.size)
  reading.marks.length = reading.size.marks
  // Only the outer blocks have a direction. What is inside has the same one.
  if (typeof passed === 'object' && /^(p|h\d|[uo]l|blockquote|div)$/.test(passed.tag))
    passed.attrs = { dir: directionOf(passed.kids), ...passed.attrs }
  if (passed) blocks.push({ at: from, part: passed, size: { ...reading.size } })
}

/** Reads the blocks of a text. `inner` has the parts of the blocks when `depth` says that the text is inside another block. */
export function read(text: string, reading: Reading, open: boolean, depth: number): { blocks: Block[]; inner: Part[] } {
  const lines = text.split('\n')
  const blocks: Block[] = []
  /** The parts inside another block. That block goes through the gate with all that is in it. */
  const inner: Part[] = []
  /** A line of only marks can still become many things. */
  const growing = open ? lines.length - 1 : -1
  const end = open && /^[\s>*+\-_#`~|:$\\[\]().\d=!]*$/.test(lines[growing]!) ? growing : lines.length
  const doc: Lines = { lines, i: 0, reading, open, depth, growing, end, answers: new Map() }

  while (doc.i < end) {
    const from = doc.i++
    if (isBlank(lines[from]!)) continue
    const kind = kindOf(doc, from, false)
    if (kind === 'wait') break
    const part = kind ? kind() : paragraph(doc, from)
    if (typeof part === 'string' || isGap(part)) continue
    if (!depth) keep(doc, blocks, from, part)
    else inner.push(part)
    if (reading.size.isCut) break
  }
  return { blocks, inner }
}

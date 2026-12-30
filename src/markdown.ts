// Reads Markdown from a model or a person, and makes a small tree. The server writes the tree as HTML, and the browser makes nodes from it.
//
// The text is never trusted, and it is never HTML. Each tag and each name of an attribute is a fixed word in this file. The text
// can only be words, or the value of one of these: `name` of a drawing, `href`, `data-language`, `start`, and `source` and `place` of a mark.
// Each of them has its own rule below. After any change here, a reviewer who did not write it must try to break it.
import {
  anchor,
  beside,
  link,
  linksInstead,
  listedAddress,
  readLinks,
  shownAddress,
  siteOf,
  type Address,
  type Bare,
} from './address.ts'
import { fit, Intake, noSize, ours, type Passed, type Size } from './budget.ts'
import {
  clean,
  directionOf,
  el,
  finish,
  isBlank,
  kidsOf,
  ownOf,
  push,
  showCode,
  sourceOf,
  tagOf,
  tidy,
  wordsOf,
  type Part,
} from './part.ts'
import { isTaught, type Source } from './source.ts'
import { sourceList, sourcesById } from './source-list.ts'

export type { Part }

export type ProseOptions = {
  /** The addresses that a link may start with, such as "https://ubc.ca/notes" or "/notes". The default is none. */
  links?: string[]
  /** The level of the heading that "#" makes. The default is 3. */
  heading?: 1 | 2 | 3 | 4 | 5 | 6
  /** The sources that the text can cite. */
  sources?: Source[]
  /** Makes the ids unique on a page: 1 to 64 letters, digits, `_` and `-`. Without it, a mark has no link to its source. */
  key?: string
  /** Who wrote the text. The default is "model", the careful one. */
  from?: 'model' | 'person'
}

/** One source mark in the text. The marks before a block give the numbers in it. */
export type Mark = { source: string; place: number }
/** `at` is the line where the block starts. `size` is how much of the text there is up to its end. */
export type Block = { at: number; part: Passed; size: Size }
/** How much of a text was read before, and after the next blocks. */
export type Progress = { marks: Mark[]; size: Size }
export const nothingYet = (): Progress => ({ marks: [], size: noSize() })

type Reading = {
  links: Address[]
  heading: number
  key: string | undefined
  marks: Mark[]
  numbers: Map<string, number>
  size: Size
  isSource: (id: string) => boolean
}
type Frame = { mark: string; at: number; kids: Part[]; hasLink?: boolean }

/** What a fence with this name makes. A new kind is one line here. */
export const specialFences = new Map([
  ['math', 'ubc-formula'],
  ['mermaid', 'ubc-diagram'],
  ['smiles', 'ubc-molecule'],
])

const levels = 8
const columns = 30

// ---- Words in a line

/** Maths, or code when nobody can draw it. */
const formula = (source: string, isBlock: boolean) => {
  const shown = sourceOf(source, isBlock)
  return isBlank(source)
    ? ''
    : shown
      ? el('ubc-formula', [shown], isBlock ? { block: '' } : undefined)
      : el('code', [source])
}
const codeBlock = (text: string, language = '') =>
  el('pre', [el('code', showCode(text))], /^[\w+#.-]{1,40}$/.test(language) ? { 'data-language': language } : undefined)

const tags: Record<string, string> = { '*': 'em', _: 'em', '**': 'strong', '~~': 'del' }
const maths: Record<string, string> = { __proto__: null as never, '\\(': '\\)', '\\[': '\\]', $$: '$$' }

/**
 * Reads the marks in a paragraph, a heading or a cell. It goes through the text one time. A mark that opened waits in `frames`.
 * With `open`, more words will come. Then a mark that opened shows as if it closed at the end, and what nobody can judge yet is left out.
 * A mark that opened far back shows as words, so it does not hide a whole paragraph.
 *
 * There is one function for each kind of mark. It reads what is at `i`, and moves `i` past it. It returns false when more words must come first.
 */
function inline(all: string, reading: Reading, open: boolean, isCell = false): Part[] {
  let size = all.length
  while (open && /[*_~`$\\!]/.test(all[size - 1] ?? '')) size--
  const text = all.slice(0, size)
  let i = 0
  const frames: Frame[] = [{ mark: '', at: 0, kids: [] }]
  /** The links with no words of ours after them. What stands beside them decides at the end. */
  const bare = new Map<Part, Bare>()
  /** The ends of maths and of code that do not come again. So nothing looks for one twice, and the time grows with the length of the text. */
  const endless = new Set<string>()

  const say = (parts: Part[]) => push(frames.at(-1)!.kids, parts)
  const take = (size: number, part: Part) => {
    say([part])
    i += size
    return true
  }
  /** Tries a rule at `i`, or from there on. */
  const at = (rule: RegExp) => {
    rule.lastIndex = i
    return rule.exec(text)
  }

  const start = (mark: string) => frames.length <= levels && frames.push({ mark, at: i, kids: [] })
  /** Takes marks back: they are words. */
  const undo = (to: number) => {
    while (frames.length > to) {
      const { mark, kids } = frames.pop()!
      say([mark])
      say(kids)
    }
  }
  /** The last open mark of this kind, inside the last open bracket. */
  const find = (mark: string) => {
    const place = frames.findLastIndex((frame) => frame.mark === mark || frame.mark.endsWith('['))
    return frames[place]?.mark.endsWith(mark) ? place : 0
  }
  /** Closes a mark. */
  const close = (place: number) => {
    undo(place + 1)
    const { mark, kids } = frames.pop()!
    if (kids[0]) say([el(tags[mark]!, kids)])
  }
  /** There is a link or a mark here. A link cannot have another one in it, so the brackets that are open now make no link. */
  const linked = () => {
    for (const frame of frames) frame.hasLink = true
  }

  /** \(…\) in the line, and $$…$$ and \[…\] on a line of its own. */
  const readMaths = (mark: string, last: string) => {
    const end = endless.has(last) ? -1 : text.indexOf(last, i + 2)
    if (end < 0) {
      if (open && text.length - i < 1000) return false
      endless.add(last)
    }
    const source = end < 0 ? '' : text.slice(i + 2, end).trim()
    return source ? take(end + 2 - i, formula(source, mark !== '\\(')) : take(2, mark === '$$' ? mark : mark[1]!)
  }

  /** $x$ is maths, and $5 and $10 is money, and so is $5, she had 6$: it starts with a digit and has a word in it. No maths ends with / or :,
   * so $HOME/$PATH is words. The next $ is the end, or there is none. */
  const readDollar = () => {
    const found = at(/\$(?=\S)((?:\\[^]|[^\\$\n]){1,999})(?<![\s/:])\$(?![\dA-Z])/y)
    if (found && !/^\d.*[A-Za-z]{2}[A-Za-z ]/.test(found[1]!.replace(/\\[a-z]+(\s*\{[^{}]*\})?/gi, '')))
      return take(found[0].length, formula(found[1]!, false))
    return open && at(/\$[^\s\d][^$\n]{0,200}$/y) ? false : take(1, '$')
  }

  const readCode = (run: string) => {
    i += run.length
    const ends = /`+/g
    ends.lastIndex = i
    let end = endless.has(run) ? null : ends.exec(text)
    while (end && end[0].length !== run.length) end = ends.exec(text)
    if (!end && !open) {
      endless.add(run)
      return take(0, run)
    }
    const words = text.slice(i, end?.index).replaceAll('\n', ' ')
    const code = /^ [^]* $/.test(words) && words.trim() ? words.slice(1, -1) : words
    i = end ? ends.lastIndex : text.length
    return take(0, code && el('code', [code]))
  }

  const readEmphasis = (run: string) => {
    const [char = ''] = run
    const size = run.length
    const before = text[i - 1] ?? ' '
    const after = text[i + size] ?? ' '
    const isLine = char === '_'
    // __init__ is a name in a program, and ____ is a place to write in: both are words. And _ is a part of many names,
    // so it is a mark only with no letter or digit outside it.
    if (isLine && size > 1) return take(size, run)
    const isOutside = (each: string) => !(isLine ? /[\p{L}\p{M}\p{N}]/u : /[A-Za-z0-9]/).test(each)
    let left = size
    while (left && /\S/.test(before) && (!isLine || isOutside(after))) {
      const two = find(char + char)
      const one = find(char)
      if (left > 1 && two && (left === 2 || two > one)) {
        close(two)
        left -= 2
      } else if (one && (isLine || size > 2 || isOutside(after))) {
        close(one)
        left--
      } else break
    }
    // 2*3*4 and x**(n+1) are words. But ** opens in Python**重要**, because Chinese and Japanese have no spaces.
    if (/\S/.test(after) && (isOutside(before) || (!isLine && size > 1 && after > '\x7f')))
      while (left && start(char.repeat(Math.min(left, 2)))) left -= Math.min(left, 2)
    return take(size, char.repeat(left))
  }

  /** [^week3] is a mark, and [^a-z] is words when the app has no source with that id. At the start of a line, [^week3]: is a note that the text wrote itself, so it is words. */
  const readMark = ([whole, source = '', place]: RegExpExecArray) => {
    const isStart = !i || text[i - 1] === '\n'
    const end = i + whole.length
    if (isStart && open && end === text.length) return false
    if ((isStart && text[end] === ':') || !reading.isSource(source)) return take(whole.length, whole)
    linked()
    return take(whole.length, cite(source, place, reading))
  }

  /** The end of [words](address "title") and of ![words](address). The title is left out. */
  const readBracketEnd = () => {
    const place = find('[')
    i++
    // The address can have brackets in it, one level deep. When its end can still come, the link waits.
    const found = place
      ? at(/\(((?:[^\s()]|\([^\s()]*\)){1,2000})(?:[ \t]+(?:"[^"\n]{0,500}"|'[^'\n]{0,500}'))?[ \t]*\)/y)
      : null
    if (place && !found && open && text.length - i < 3000 && at(/(\(\S{0,2000}([ \t]+(["'][^\n]{0,502})?)?)?$/y))
      return false
    if (!found) {
      if (place) undo(place)
      return take(0, ']')
    }
    undo(place + 1)
    const { mark, kids, hasLink } = frames.pop()!
    i += found[0].length
    if (mark === '![') {
      say(isBlank(wordsOf(kids)) ? ['[Picture]'] : ['[Picture: ', ...kids, ']'])
      return true
    }
    // [https://ubc.ca](https://ubc.ca): the address alone in the words is a link already.
    const isAlone = !kids[1] && tagOf(kids[0]) === 'a'
    const address = found[1]!
    const words = isAlone ? kidsOf(kids[0]) : kids
    const href = hasLink && !isAlone ? undefined : listedAddress(address, reading.links)
    const { parts, shown, isOwn } = link(words, address, href)
    if (!shown) {
      const site = siteOf(href!)
      const own = isOwn ? wordsOf(words).trim() : undefined
      bare.set(parts[0]!, {
        address: own,
        ...(site
          ? { touched: beside(parts, site), waiting: parts }
          : { touched: beside(words, shownAddress(address)), waiting: words }),
      })
    }
    say(beside(parts, shown))
    linked()
    return true
  }

  /** An address alone. It ends at a space, and the marks at its end belong to the sentence. */
  const readAlone = ([whole]: RegExpExecArray) => {
    let size = Math.min(whole.length, 2000)
    while (/[.,;:!?'_~$)\\]/.test(whole[size - 1]!)) size--
    if (/\([^()]*$/.test(whole.slice(0, size)) && whole[size] === ')') size++
    const address = whole.slice(0, size)
    // Another alphabet can hide where an address ends, "blob:https://…" is another address, and more of this one can come. So none of them is a link.
    const isWhole =
      whole.length < 2000 &&
      /^[!-~]*$/.test(address) &&
      /[\s(<"'“‘«[*_~]/.test(text[i - 1] ?? ' ') &&
      !(open && i + whole.length === text.length)
    const href = isWhole && listedAddress(address, reading.links)
    if (!href) return take(whole.length, shownAddress(whole))
    linked()
    const part = anchor(href, [address], { dir: 'ltr' })
    bare.set(part, { address, touched: beside([part], siteOf(href)), waiting: [part] })
    return take(size, part)
  }

  const readNext = (): boolean => {
    const char = text[i]!
    const next = text[i + 1] ?? ''
    const last = maths[char + next]
    if (last) return readMaths(char + next, last)
    if (char === '\n') return take(1, el('br'))
    if (char === '$') return readDollar()
    if (char === '`') return readCode(at(/`+/y)![0])
    if (char === ']') return readBracketEnd()
    if (char === '\\') return /[!-/:-@[-`{-~]/.test(next) ? take(2, next) : take(1, next === '\n' ? '' : char)
    if (char === '<') {
      // The one tag that we read: a new line in a cell, because Markdown has no other way to write it.
      const found = isCell && at(/<br(?: ?\/)?>/y)
      return found
        ? take(found[0].length, el('br'))
        : isCell && open && at(/<(b(r( ?\/?)?)?)?$/y)
          ? false
          : take(1, char)
    }
    let found = at(/\*+|_+|~~/y)
    if (found) return readEmphasis(found[0])
    found = at(/\[\^([\w.-]{1,64})(?::([1-9]\d{0,2}))?\]/y)
    if (found) return readMark(found)
    found = at(/!?\[/y)
    if (found) return take(found[0].length, start(found[0]) ? '' : found[0])
    found = at(/https?:\/\/[^\s<>"`*[\]]*/iy)
    return found ? readAlone(found) : take(1, char)
  }

  while (i < text.length) {
    const next = at(/[\\`$[\]!*_~\n<]|\bhttps?:\/\//gi)?.index ?? text.length
    take(next - i, text.slice(i, next))
    if (i < text.length && !readNext()) break
  }

  // An open bracket near the end can be a link that still arrives.
  const waiting = open ? frames.findIndex((frame) => frame.mark.endsWith('[') && text.length - frame.at < 200) : 0
  if (waiting > 0) frames.length = waiting
  while (frames.length > 1) {
    if (open && tags[frames.at(-1)!.mark]) close(frames.length - 1)
    else undo(frames.length - 1)
  }
  const { kids } = frames[0]!
  return finish(kids, linksInstead(kids, bare, open))
}

/** A mark: its number is the order of the first mark for that source. */
function cite(source: string, place: string | undefined, { marks, numbers, key }: Reading): Part {
  marks.push({ source, place: Number(place ?? 1) })
  if (!numbers.has(source)) numbers.set(source, numbers.size + 1)
  const number = `${numbers.get(source)}`
  // With the brackets, two marks side by side are plainly two, and none is a part of the number before it.
  const words = `[${number}]`
  return el(
    'ubc-cite',
    [key ? el('a', [words], { id: `cite-${key}-${marks.length}`, href: `#source-${key}-${number}` }) : words],
    { source, ...(place && { place }) },
  )
}

// ---- Blocks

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

/**
 * Reads the blocks of a text, line by line. `i` is the first line that no block has. The loop at the end moves it past the first line of a
 * block. Then only the function for that kind of block moves it, past the rest. `kindOf` and `endOfMaths` only look, and move nothing.
 */
function read(text: string, reading: Reading, open: boolean, depth: number): { blocks: Block[]; inner: Part[] } {
  const lines = text.split('\n')
  const blocks: Block[] = []
  /** The parts inside another block. That block goes through the gate with all that is in it. */
  const inner: Part[] = []
  /** The last line when it can still change, and the end of the lines that we can judge. A line of only marks can still become many things. */
  const growing = open ? lines.length - 1 : -1
  const end = open && /^[\s>*+\-_#`~|:$\\[\]().\d=!]*$/.test(lines[growing]!) ? growing : lines.length
  let i = 0

  /** Reads the words of a block that ends before line `i`. */
  const words = (words: string) => inline(words, reading, open && i === end)
  /** Reads the lines inside a block that ends before line `i`. */
  const inside = (lines: string[], isLast = true) =>
    read(lines.join('\n'), reading, open && isLast && i === end, depth + 1).inner

  /** For each end of maths, the last answer. It is the same for each line from `from` to before `to`, because nothing between them ends maths.
   * With "more", nobody looked further, so the next look goes on from there. */
  const answers = new Map<string, { from: number; to: number; answer: number | undefined | 'more' }>()
  /** The line after the maths that starts here, or 0 when it is only words. Nothing when the end can still come. Maths has no empty line in it,
   * and at most 100 lines. */
  const endOfMaths = (from: number): number | undefined => {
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

  const kindOf = (from: number, isInside: boolean): Kind => {
    const line = lines[from]!.trim()
    const fenced = /^(`{3,}(?=[^`]*$)|~{3,})\s*(\S*)([^]*)$/.exec(line)
    if (fenced)
      return from === growing ? 'wait' : open || lines[from + 1] !== undefined ? () => fence(from, fenced) : undefined
    if (/^(\$\$|\\\[)/.test(line)) {
      const to = endOfMaths(from)
      if (to === undefined) return 'wait'
      const source = to ? lines.slice(from, to).join('\n').trim().slice(2, -2).trim() : ''
      if (!isBlank(source))
        return () => {
          i = to
          return sourceOf(source, true) ? formula(source, true) : codeBlock(source)
        }
    }
    const [, hashes, title] = /^(#{1,6})[ \t]+(\S[^]*)/.exec(line) ?? []
    if (title)
      return () =>
        el(`h${Math.min(6, reading.heading + hashes!.length - 1)}`, words(title.replace(/ #{1,6}$/, '').trim()))
    if (isRule(line)) return () => el('hr')
    if (depth < levels && /^>[>\s]*[^>\s]/.test(line)) return () => quote(from)
    const item = itemOf(line)
    if (depth < levels && item && !(isInside && item[2] && Number(item[2]) !== 1)) return () => list(from, item[2])
    if (line[0] !== '|') return
    const next = lines[from + 1]
    if (open && (next === undefined || (from + 1 === growing && /^[\s|:-]*$/.test(next)))) return 'wait'
    const rule = cellsOf(next ?? '')
    if (
      next?.includes('|') &&
      rule.length <= columns &&
      rule.length === cellsOf(line).length &&
      rule.every((cell) => /^:?-+:?$/.test(cell))
    )
      return () => table(from, rule.length)
    return
  }

  const fence = (from: number, [, mark, language, name]: RegExpExecArray): Part => {
    const size = indentOf(lines[from]!)
    const code: string[] = []
    let isClosed = false
    for (; i < lines.length && !isClosed; i++) {
      const now = lines[i]!.trim()
      isClosed = i !== growing && now.length >= mark!.length && !now.replaceAll(mark![0]!, '')
      if (!isClosed) code.push(outdent(lines[i]!, size))
    }
    // The last line can still become the end of the fence.
    if (!isClosed && (open ? /^(`*|~*)$/ : /^$/).test(code.at(-1)?.trim() ?? 'a')) code.pop()
    const tag = isClosed && !isBlank(code.join('\n')) && specialFences.get(language!.toLowerCase())
    // Empty lines at the ends of a drawing would be a gap.
    const hasInk = (line: string) => !isBlank(line)
    const source = tag && sourceOf(code.slice(code.findIndex(hasInk), code.findLastIndex(hasInk) + 1).join('\n'), true)
    if (!tag || !source) return codeBlock(code.join('\n'), language)
    if (tag === 'ubc-formula') return formula(source.trim(), true)
    const title = clean(name!, 200)
    return el(tag, [source], title ? { name: title } : undefined)
  }

  const quote = (from: number): Part => {
    while (i < end && lines[i]!.trim()[0] === '>') i++
    return el('blockquote', inside(lines.slice(from, i).map((each) => each.trimStart().slice(1).replace(/^ /, ''))))
  }

  const list = (from: number, number: string | undefined): Part => {
    const first = indentOf(lines[from]!)
    const items: { number: number; lines: string[] }[] = []
    for (i = from; i < end; i++) {
      const line = lines[i]!
      const isIn = indentOf(line) >= first + 2
      const item = itemOf(line) ?? emptyItemOf(line)
      if (item && !isIn && !isRule(line) && !item[2] === !number)
        items.push({ number: Number(item[2]), lines: [line.slice(item[0].length)] })
      else if (isIn || isBlank(line)) items.at(-1)!.lines.push(line)
      else break
    }
    // Many writers number each item 1, and mean 1, 2, 3. Any other number that is not the next one is what the writer wants to say.
    const isOnes = items.every((each) => each.number === 1)
    const kids = items.map(({ number, lines: [line, ...rest] }, n) => {
      // Many writers move the next line in by less than the width of the mark. So its own place counts.
      const size = indentOf(rest.find((each) => !isBlank(each)) ?? '')
      const parts = inside([line!, ...rest.map((each) => outdent(each, size))], n === items.length - 1)
      // The first words are in the item itself. So nothing changes when a second paragraph comes.
      return el(
        'li',
        tagOf(parts[0]) === 'p' ? [...kidsOf(parts[0]), ...parts.slice(1)] : parts,
        n && number >= 0 && !isOnes && number !== items[n - 1]!.number + 1 ? { value: `${number}` } : undefined,
      )
    })
    return el(number ? 'ol' : 'ul', kids, number && Number(number) !== 1 ? { start: `${Number(number)}` } : undefined)
  }

  const table = (from: number, width: number): Part => {
    const row = (at: number, tag: string, attrs?: Record<string, string>) => {
      const cells = cellsOf(lines[at]!)
      // Words past the last column stay, in the last cell.
      if (cells.length > width) cells.push(cells.splice(width - 1).join(' | '))
      return el(
        'tr',
        cells.map((cell, n) => el(tag, inline(cell, reading, at === growing && n === cells.length - 1, true), attrs)),
      )
    }
    const rows = [el('thead', [row(from, 'th', { scope: 'col' })])]
    const body: Part[] = []
    while (++i < end && lines[i]!.trim()[0] === '|') body.push(row(i, 'td'))
    if (body[0]) rows.push(el('tbody', body))
    return el('div', [el('table', rows)], {
      class: 'table-scroll ubc-simple',
      role: 'region',
      tabindex: '0',
      'aria-label': 'Table',
    })
  }

  const paragraph = (from: number): Part => {
    while (i < end && !isBlank(lines[i]!) && !kindOf(i, true)) i++
    return el(
      'p',
      words(
        lines
          .slice(from, i)
          .map((each) => each.trim())
          .join('\n'),
      ),
    )
  }

  while (i < end) {
    const from = i++
    if (isBlank(lines[from]!)) continue
    const kind = kindOf(from, false)
    if (kind === 'wait') break
    const part = kind ? kind() : paragraph(from)
    // A paragraph or a heading that nobody can see is a gap.
    if (
      typeof part === 'string' ||
      (part.tag !== 'hr' && (!part.kids[0] || (/^(p|h\d)$/.test(part.tag) && isBlank(wordsOf(part.kids)))))
    )
      continue
    if (!depth) {
      const passed = fit(part, reading.size)
      reading.marks.length = reading.size.marks
      // Only the outer blocks have a direction. What is inside has the same one.
      if (typeof passed === 'object' && /^(p|h\d|[uo]l|blockquote|div)$/.test(passed.tag))
        passed.attrs = { dir: directionOf(passed.kids), ...passed.attrs }
      if (passed) blocks.push({ at: from, part: passed, size: { ...reading.size } })
    } else inner.push(part)
    if (reading.size.isCut) break
  }
  return { blocks, inner }
}

// ---- The whole text

const headingOf = ({ heading }: ProseOptions) =>
  Number.isInteger(heading) && heading! >= 1 && heading! <= 6 ? heading! : 3

/**
 * Reads the blocks of a text that `tidy` made. With `open`, more words will come: what nobody can judge yet is left out.
 * `progress` says how much of the text came before this, and gets the marks and the size of the new blocks.
 */
export function readBlocks(
  text: string,
  options: ProseOptions,
  open: boolean,
  { marks, size }: Progress = nothingYet(),
): Block[] {
  const numbers = new Map<string, number>()
  for (const { source } of marks) if (!numbers.has(source)) numbers.set(source, numbers.size + 1)
  let ids: Map<string, Source> | undefined
  const isSource = (id: string) => (options.from !== 'person' && isTaught(id)) || (ids ??= sourcesById(options)).has(id)
  return read(
    text,
    { links: readLinks(options.links), heading: headingOf(options), key: options.key, marks, numbers, size, isSource },
    open,
    0,
  ).blocks
}

/**
 * What stands after the blocks. `text` is a part of the text: "…" when something was left out, and the notes of a person. `notes` are our own
 * words, for a place outside the text: that something was left out, and the list of sources of a model, with what the app checked.
 * A list comes when the text is complete.
 */
export function readEnd(
  { marks, size }: Progress,
  options: ProseOptions,
  intake: Intake,
  open: boolean,
): { text: Passed[]; notes: Passed[] } {
  const isCut = intake.isCut || size.isCut
  const isPerson = options.from === 'person'
  const list = open ? [] : sourceList(marks, options, headingOf(options), intake.rest(size))
  const notes = [
    ...(isCut ? [el('p', [ours('This text is too long to show whole.')], { lang: 'en' })] : []),
    ...(isPerson ? [] : list),
  ]
  return {
    text: [...(isCut ? [el('p', [ours('…')])] : []), ...(isPerson ? list : [])],
    notes: notes[0]
      ? [el('section', notes, { class: 'ubc-notes', 'aria-label': 'About this text, from this app' })]
      : [],
  }
}

const codes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = (text: string) => text.replace(/[&<>"']/g, (each) => codes[each]!)

/** Only what passed the gate becomes HTML. */
const toHtml = (parts: Passed[]) => parts.map(htmlOf).join('')

function htmlOf(part: Part): string {
  if (typeof part === 'string') return escape(part)
  const attrs = Object.entries(part.attrs ?? {})
    .map(([name, value]) => (value ? ` ${name}="${escape(value)}"` : ` ${name}`))
    .join('')
  return `<${part.tag}${attrs}>${/^([bh]r|wbr)$/.test(part.tag) ? '' : `${part.kids.map(htmlOf).join('')}</${part.tag}>`}`
}

/** Reads a whole text on the server. */
function readAll(
  text: string,
  options: ProseOptions | undefined,
): { blocks: Block[]; end: ReturnType<typeof readEnd> } {
  const all = String(text ?? '')
  const own = ownOf(options)
  const { key } = own
  // ubc-prose makes keys with a dot in them, so a key of an app is never the same as one of those.
  if (key !== undefined && !(typeof key === 'string' && /^[\w-]{1,64}$/.test(key)))
    throw new Error('key must have 1 to 64 letters, digits, "_" or "-"')
  const progress = nothingYet()
  const intake = new Intake()
  const start = intake.add('', all)
  const blocks = readBlocks(start + tidy(intake.half), own, false, progress)
  return { blocks, end: readEnd(progress, own, intake, false) }
}

/**
 * Turns Markdown from a model or a person into HTML that is safe to put in a page, inside `ubc-prose`. It reads no HTML: a tag in the text
 * shows as words. All of it is the text of the writer. What your app says about the text comes from `notesToHtml`: always write both.
 * It reads at most 50,000 characters, about 8,000 words, with 4,000 different ones, and makes at most 5,000 elements. A longer text ends
 * with "…". The sources count in it: a long text leaves less room for quotations.
 */
export function markdownToHtml(text: string, options?: ProseOptions): string {
  const { blocks, end } = readAll(text, options)
  return toHtml([...blocks.map(({ part }) => part), ...end.text])
}

/**
 * What your app says about a text: that it is too long to show whole, and the list of its sources with what your app checked. It is empty
 * when there is nothing to say. Give it the same text and the same options as `markdownToHtml`, and write it inside `ubc-sources`, after
 * `ubc-prose` and never in it. So a text can copy our words, and they still stand in the wrong place.
 */
export const notesToHtml = (text: string, options?: ProseOptions): string => toHtml(readAll(text, options).end.notes)

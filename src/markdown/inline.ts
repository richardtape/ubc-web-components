// Reads the words in a paragraph, a heading or a cell: emphasis, code, maths, source marks, links and addresses.
// The text is never trusted: read the top of src/markdown.ts before you change a rule here.
import { anchor, beside, link, linksInstead, listedAddress, shownAddress, siteOf, type Bare } from '../address.ts'
import { el, finish, isBlank, kidsOf, push, tagOf, wordsOf, type Part } from '../part.ts'
import { formula, levels, maths, type Reading } from './reading.ts'

type Frame = { mark: string; at: number; kids: Part[]; hasLink?: boolean }

/** What the reading of one line knows. */
type Line = {
  text: string
  /** The first character that no rule has. */
  i: number
  reading: Reading
  open: boolean
  isCell: boolean
  /** The marks that opened and wait for their end. The first is the line itself. */
  frames: Frame[]
  /** The links with no words of ours after them. What stands beside them decides at the end. */
  bare: Map<Part, Bare>
  /** The ends of maths and of code that do not come again. So nothing looks for one twice, and the time grows with the length of the text. */
  endless: Set<string>
}

const tags: Record<string, string> = { '*': 'em', _: 'em', '**': 'strong', '~~': 'del' }

const say = (line: Line, parts: Part[]) => push(line.frames.at(-1)!.kids, parts)
const take = (line: Line, size: number, part: Part) => {
  say(line, [part])
  line.i += size
  return true
}
/** Tries a rule at `i`, or from there on. */
const at = (line: Line, rule: RegExp) => {
  rule.lastIndex = line.i
  return rule.exec(line.text)
}

const start = (line: Line, mark: string) =>
  line.frames.length <= levels && line.frames.push({ mark, at: line.i, kids: [] })
/** Takes marks back: they are words. */
const undo = (line: Line, to: number) => {
  while (line.frames.length > to) {
    const { mark, kids } = line.frames.pop()!
    say(line, [mark])
    say(line, kids)
  }
}
/** The last open mark of this kind, inside the last open bracket. */
const find = ({ frames }: Line, mark: string) => {
  const place = frames.findLastIndex((frame) => frame.mark === mark || frame.mark.endsWith('['))
  return frames[place]?.mark.endsWith(mark) ? place : 0
}
/** Closes a mark. */
const close = (line: Line, place: number) => {
  undo(line, place + 1)
  const { mark, kids } = line.frames.pop()!
  if (kids[0]) say(line, [el(tags[mark]!, kids)])
}
/** There is a link or a mark here. A link cannot have another one in it, so the brackets that are open now make no link. */
const linked = (line: Line) => {
  for (const frame of line.frames) frame.hasLink = true
}

// There is one function for each kind of mark. It reads what is at `i`, and moves `i` past it. It returns false when more words must come first.

/** \(…\) in the line, and $$…$$ and \[…\] on a line of its own. */
function readMaths(line: Line, mark: string, last: string): boolean {
  const { text, i, open, endless } = line
  const end = endless.has(last) ? -1 : text.indexOf(last, i + 2)
  if (end < 0) {
    if (open && text.length - i < 1000) return false
    endless.add(last)
  }
  const source = end < 0 ? '' : text.slice(i + 2, end).trim()
  if (source) return take(line, end + 2 - i, formula(source, mark !== '\\('))
  return take(line, 2, mark === '$$' ? mark : mark[1]!)
}

/** $x$ is maths, and $5 and $10 is money, and so is $5, she had 6$: it starts with a digit and has a word in it. No maths ends with / or :,
 * so $HOME/$PATH is words. The next $ is the end, or there is none. */
function readDollar(line: Line): boolean {
  const found = at(line, /\$(?=\S)((?:\\[^]|[^\\$\n]){1,999})(?<![\s/:])\$(?![\dA-Z])/y)
  if (found && !/^\d.*[A-Za-z]{2}[A-Za-z ]/.test(found[1]!.replace(/\\[a-z]+(\s*\{[^{}]*\})?/gi, '')))
    return take(line, found[0].length, formula(found[1]!, false))
  return line.open && at(line, /\$[^\s\d][^$\n]{0,200}$/y) ? false : take(line, 1, '$')
}

function readCode(line: Line, run: string): boolean {
  const { text, open, endless } = line
  line.i += run.length
  const ends = /`+/g
  ends.lastIndex = line.i
  let end = endless.has(run) ? null : ends.exec(text)
  while (end && end[0].length !== run.length) end = ends.exec(text)
  if (!end && !open) {
    endless.add(run)
    return take(line, 0, run)
  }
  const words = text.slice(line.i, end?.index).replaceAll('\n', ' ')
  const code = /^ [^]* $/.test(words) && words.trim() ? words.slice(1, -1) : words
  line.i = end ? ends.lastIndex : text.length
  return take(line, 0, code && el('code', [code]))
}

/** Is there no letter or digit here? `_` asks this of each alphabet. */
const isOutside = (each: string, isLine: boolean) => !(isLine ? /[\p{L}\p{M}\p{N}]/u : /[A-Za-z0-9]/).test(each)

/** Closes the marks that this run of signs ends. It returns how many signs of the run are left. */
function closeEmphasis(line: Line, char: string, size: number): number {
  const before = line.text[line.i - 1] ?? ' '
  const after = line.text[line.i + size] ?? ' '
  const isLine = char === '_'
  let left = size
  while (left && /\S/.test(before) && (!isLine || isOutside(after, isLine))) {
    const two = find(line, char + char)
    const one = find(line, char)
    if (left > 1 && two && (left === 2 || two > one)) {
      close(line, two)
      left -= 2
    } else if (one && (isLine || size > 2 || isOutside(after, isLine))) {
      close(line, one)
      left--
    } else break
  }
  return left
}

function readEmphasis(line: Line, run: string): boolean {
  const [char = ''] = run
  const size = run.length
  const before = line.text[line.i - 1] ?? ' '
  const after = line.text[line.i + size] ?? ' '
  const isLine = char === '_'
  // __init__ is a name in a program, and ____ is a place to write in: both are words. And _ is a part of many names,
  // so it is a mark only with no letter or digit outside it.
  if (isLine && size > 1) return take(line, size, run)
  let left = closeEmphasis(line, char, size)
  // 2*3*4 and x**(n+1) are words. But ** opens in Python**重要**, because Chinese and Japanese have no spaces.
  if (/\S/.test(after) && (isOutside(before, isLine) || (!isLine && size > 1 && after > '\x7f')))
    while (left && start(line, char.repeat(Math.min(left, 2)))) left -= Math.min(left, 2)
  return take(line, size, char.repeat(left))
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

/** [^week3] is a mark, and [^a-z] is words when the app has no source with that id. At the start of a line, [^week3]: is a note that the text wrote itself, so it is words. */
function readMark(line: Line, [whole, source = '', place]: RegExpExecArray): boolean {
  const { text, i, open, reading } = line
  const isStart = !i || text[i - 1] === '\n'
  const end = i + whole.length
  if (isStart && open && end === text.length) return false
  if ((isStart && text[end] === ':') || !reading.isSource(source)) return take(line, whole.length, whole)
  linked(line)
  return take(line, whole.length, cite(source, place, reading))
}

/** The end of [words](address "title") and of ![words](address). The title is left out. */
function readBracketEnd(line: Line): boolean {
  const place = find(line, '[')
  line.i++
  // The address can have brackets in it, one level deep. When its end can still come, the link waits.
  const found = place
    ? at(line, /\(((?:[^\s()]|\([^\s()]*\)){1,2000})(?:[ \t]+(?:"[^"\n]{0,500}"|'[^'\n]{0,500}'))?[ \t]*\)/y)
    : null
  const isArriving = place && !found && line.open && line.text.length - line.i < 3000
  if (isArriving && at(line, /(\(\S{0,2000}([ \t]+(["'][^\n]{0,502})?)?)?$/y)) return false
  if (!found) {
    if (place) undo(line, place)
    return take(line, 0, ']')
  }
  undo(line, place + 1)
  const frame = line.frames.pop()!
  line.i += found[0].length
  if (frame.mark === '![') {
    say(line, isBlank(wordsOf(frame.kids)) ? ['[Picture]'] : ['[Picture: ', ...frame.kids, ']'])
    return true
  }
  sayLink(line, frame, found[1]!)
  return true
}

/** The words of a bracket with an address after them: a link, or the words with the address beside them. */
function sayLink(line: Line, { kids, hasLink }: Frame, address: string): void {
  // [https://ubc.ca](https://ubc.ca): the address alone in the words is a link already.
  const isAlone = !kids[1] && tagOf(kids[0]) === 'a'
  const words = isAlone ? kidsOf(kids[0]) : kids
  const href = hasLink && !isAlone ? undefined : listedAddress(address, line.reading.links)
  const { parts, shown, isOwn } = link(words, address, href)
  if (!shown) {
    const site = siteOf(href!)
    const own = isOwn ? wordsOf(words).trim() : undefined
    line.bare.set(parts[0]!, {
      address: own,
      ...(site
        ? { touched: beside(parts, site), waiting: parts }
        : { touched: beside(words, shownAddress(address)), waiting: words }),
    })
  }
  say(line, beside(parts, shown))
  linked(line)
}

/** An address alone. It ends at a space, and the marks at its end belong to the sentence. */
function readAlone(line: Line, [whole]: RegExpExecArray): boolean {
  const { text, i, open } = line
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
  const href = isWhole && listedAddress(address, line.reading.links)
  if (!href) return take(line, whole.length, shownAddress(whole))
  linked(line)
  const part = anchor(href, [address], { dir: 'ltr' })
  line.bare.set(part, { address, touched: beside([part], siteOf(href)), waiting: [part] })
  return take(line, size, part)
}

/** The one tag that we read: a new line in a cell, because Markdown has no other way to write it. */
function readTag(line: Line): boolean {
  const found = line.isCell && at(line, /<br(?: ?\/)?>/y)
  if (found) return take(line, found[0].length, el('br'))
  return line.isCell && line.open && at(line, /<(b(r( ?\/?)?)?)?$/y) ? false : take(line, 1, '<')
}

/** Tries the rules that a sign of several characters starts: emphasis, a source mark, a bracket and an address. */
function readLonger(line: Line): boolean {
  let found = at(line, /\*+|_+|~~/y)
  if (found) return readEmphasis(line, found[0])
  found = at(line, /\[\^([\w.-]{1,64})(?::([1-9]\d{0,2}))?\]/y)
  if (found) return readMark(line, found)
  found = at(line, /!?\[/y)
  if (found) return take(line, found[0].length, start(line, found[0]) ? '' : found[0])
  found = at(line, /https?:\/\/[^\s<>"`*[\]]*/iy)
  return found ? readAlone(line, found) : take(line, 1, line.text[line.i]!)
}

/** Gives what is at `i` to the rule for it. The order of the rules decides what a sign means. */
function readNext(line: Line): boolean {
  const char = line.text[line.i]!
  const next = line.text[line.i + 1] ?? ''
  const last = maths[char + next]
  if (last) return readMaths(line, char + next, last)
  if (char === '\n') return take(line, 1, el('br'))
  if (char === '$') return readDollar(line)
  if (char === '`') return readCode(line, at(line, /`+/y)![0])
  if (char === ']') return readBracketEnd(line)
  if (char === '\\') return /[!-/:-@[-`{-~]/.test(next) ? take(line, 2, next) : take(line, 1, next === '\n' ? '' : char)
  return char === '<' ? readTag(line) : readLonger(line)
}

/** Ends the marks that are still open, and gives the parts of the line. */
function finishLine(line: Line): Part[] {
  const { text, open, frames, bare } = line
  // An open bracket near the end can be a link that still arrives.
  const waiting = open ? frames.findIndex((frame) => frame.mark.endsWith('[') && text.length - frame.at < 200) : 0
  if (waiting > 0) frames.length = waiting
  while (frames.length > 1) {
    if (open && tags[frames.at(-1)!.mark]) close(line, frames.length - 1)
    else undo(line, frames.length - 1)
  }
  const { kids } = frames[0]!
  return finish(kids, linksInstead(kids, bare, open))
}

/**
 * Reads the marks in a paragraph, a heading or a cell. It goes through the text one time. A mark that opened waits in `frames`.
 * With `open`, more words will come. Then a mark that opened shows as if it closed at the end, and what nobody can judge yet is left out.
 * A mark that opened far back shows as words, so it does not hide a whole paragraph.
 */
export function inline(all: string, reading: Reading, open: boolean, isCell = false): Part[] {
  let size = all.length
  while (open && /[*_~`$\\!]/.test(all[size - 1] ?? '')) size--
  const text = all.slice(0, size)
  const frames: Frame[] = [{ mark: '', at: 0, kids: [] }]
  const line: Line = { text, i: 0, reading, open, isCell, frames, bare: new Map(), endless: new Set() }
  while (line.i < text.length) {
    const next = at(line, /[\\`$[\]!*_~\n<]|\bhttps?:\/\//gi)?.index ?? text.length
    take(line, next - line.i, text.slice(line.i, next))
    if (line.i < text.length && !readNext(line)) break
  }
  return finishLine(line)
}

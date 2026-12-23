// Reads Markdown from a model or a person, and makes a small tree. The server writes the tree as HTML, and the browser makes nodes from it.
//
// The text is never trusted, and it is never HTML. Each tag and each name of an attribute is a fixed word in this file. The text
// can only be words, or the value of one of these: `name` of a drawing, `href`, `data-language`, `start`, and `source` and `place` of a mark.
// Each of them has its own rule below. After any change here, a reviewer who did not write it must try to break it.
import type { Source } from './source.ts'

export type Part = string | { tag: string; attrs?: Record<string, string>; kids: Part[] }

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
/** `at` is the line where the block starts. `marks` is how many marks there are up to its end. */
export type Block = { at: number; part: Part; marks: number }

type Address = { site: string; path: string; href: string }
type Reading = { links: Address[]; heading: number; key: string | undefined; marks: Mark[]; numbers: Map<string, number> }
type Frame = { mark: string; at: number; kids: Part[]; hasLink?: boolean }

/** What a fence with this name makes. A new kind is one line here. */
export const specialFences = new Map([
  ['math', 'ubc-formula'],
  ['mermaid', 'ubc-diagram'],
  ['smiles', 'ubc-molecule'],
])

const levels = 8
const columns = 30

const el = (tag: string, kids: Part[] = [], attrs?: Record<string, string>): Part => (attrs ? { tag, attrs, kids } : { tag, kids })

/** The name of an element, and nothing for words. */
const tagOf = (part: Part | undefined) => (typeof part === 'object' ? part.tag : undefined)
const kidsOf = (part: Part | undefined) => (typeof part === 'object' ? part.kids : [])

// ---- Characters

/** Control, direction and invisible characters. */
const hidden = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/gu
const withoutHidden = (text: string) => text.replace(hidden, '')
const isBlank = (text: string) => !withoutHidden(text).trim()

/** Both readers must see the same characters. A browser drops a zero byte in HTML, and half of a two-part character cannot be sent. */
export const tidy = (text: string) => text.replace(/[\ud800-\udfff]/gu, '\ufffd').replace(/\r\n?/g, '\n').replaceAll('\0', '')

/** Words as they show. Characters that turn a line round could make an address look like another one, and a tall pile of accents covers the lines above. */
const shown = (text: string) => text.replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/(\p{Mn}{8})\p{Mn}+/gu, '$1')

/** Plain words in one line, for a name or a source. What is not text gives nothing. It never cuts a character in two. */
function clean(text: unknown, most: number, end = ''): string {
  const words = typeof text === 'string' ? shown(withoutHidden(tidy(text).replace(/\s+/g, ' '))).replace(/ +/g, ' ').trim() : ''
  return words.length > most ? words.slice(0, most).replace(/\s*[\ud800-\udbff]?$/, '') + end : words
}

// ---- Addresses

/**
 * Reads an address that a link may have, or nothing. It must start with a site, `https://ubc.ca`, or with one `/`. The path has no step up,
 * no empty step, and no code for a character that a server could read as a part of a path. So the address that we compare is the one that
 * the browser asks for, and the one that the server gets.
 */
function readAddress(address: unknown): Address | undefined {
  if (typeof address !== 'string' || address.length > 2000 || /[\s\\"<>^`{|}[\]]/.test(address) || address !== withoutHidden(address)) return
  const [, site, path = ''] = /^(https?:\/\/[a-z\d.:-]+)?([^?#]*)/i.exec(address)!
  if (site ? path && path[0] !== '/' : path[0] !== '/') return
  if (/\/\/|\/\.{1,2}(?!\w)|%(?:[01]|2[ef5]|5c|7f)/i.test(path)) return
  try {
    const url = new URL(address, 'https://site.invalid')
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.pathname.startsWith('//')) return
    return { site: site ? url.origin : '', path: url.pathname, href: site ? url.href : url.pathname + url.search + url.hash }
  } catch { /* it is not an address */ }
  return
}

/** A listed address is only a site and a path. One that is wrong lets nothing through. */
export const readLinks = (links: unknown): Address[] =>
  (Array.isArray(links) ? links : []).flatMap((link) => (/[?#]/.test(link) ? [] : readAddress(link) ?? []))

/** The address to write in a link, when it is a listed one or below it. */
function listedAddress(address: string, links: Address[]): string | undefined {
  const found = readAddress(address)
  return found && links.some(({ site, path }) =>
    site === found.site && (path === found.path || found.path.startsWith(path.endsWith('/') ? path : `${path}/`))) ? found.href : undefined
}

/** An address as words. A person sees each character of it. */
function shownAddress(address: string): string {
  const [start] = /^[^]{0,200}/u.exec(address)!
  return (start + (start === address ? '' : '…')).replace(hidden, (each) => `U+${each.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
}

/** Whether the words of a link do not show another address. A name with a dot in it, such as "ubc.ca", must be the start of the real one. */
function isHonest(kids: Part[], address: string): boolean {
  const words = withoutHidden(wordsOf(kids)).normalize('NFKC').replaceAll('。', '.').trim().toLowerCase()
  if (!words) return false
  if (!/:\/\/|www\.|\d(\.\d+){3}|[\p{L}\p{N}-]\.(?!(?:pdf|docx?|pptx?|xlsx?|csv|txt|html?|js)(?![\p{L}\p{N}.-]))\p{L}{2}/u.test(words)) return true
  const [said, real] = [words, address.toLowerCase()].map((each) => each.replace(/^https?:\/\//, '')) as [string, string]
  return real.startsWith(said) && (said.endsWith('/') || /^([/?#]|$)/.test(real.slice(said.length)))
}

const wordsOf = (kids: Part[]): string => kids.map((kid) => (typeof kid === 'string' ? kid : wordsOf(kid.kids))).join('')

/** The words of a link and, when it is no link, its address. */
const link = (words: Part[], address: string, href: string | undefined, attrs?: Record<string, string>): Part[] =>
  href && isHonest(words, address) ? [anchor(href, finish(words), attrs)] : [...words, ` (${shownAddress(address)})`]

const anchor = (href: string, kids: Part[], attrs?: Record<string, string>) => el('a', kids, { href, rel: 'noopener noreferrer nofollow', ...attrs })

// ---- Words in a line

/** Adds parts. Two texts side by side become one, because a browser that reads HTML makes one of them. */
function push(kids: Part[], ...parts: Part[]): void {
  for (const part of parts)
    if (typeof part === 'string' && typeof kids.at(-1) === 'string') kids[kids.length - 1] += part
    else if (part) kids.push(part)
}

/** The parts as they show. */
const finish = (kids: Part[]) => {
  const done: Part[] = []
  for (const kid of kids) push(done, typeof kid === 'string' ? shown(kid) : kid)
  return done
}

const formula = (source: string, isBlock: boolean) => isBlank(source) ? '' : el('ubc-formula', [shown(source)], isBlock ? { block: '' } : undefined)

const tags: Record<string, string> = { '*': 'em', '**': 'strong', '~~': 'del' }
const maths: Record<string, string> = { '\\(': '\\)', '\\[': '\\]', $$: '$$' }

/**
 * Reads the marks in a paragraph, a heading or a cell. It goes through the text one time. A mark that opened waits in `frames`.
 * With `open`, more words will come. Then a mark that opened shows as if it closed at the end, and what nobody can judge yet is left out.
 * A mark that opened far back shows as words, so it does not hide a whole paragraph.
 */
function inline(text: string, reading: Reading, open: boolean): Part[] {
  while (open && /[*~`$\\!]/.test(text.at(-1) ?? '')) text = text.slice(0, -1)
  let i = 0
  const frames: Frame[] = [{ mark: '', at: 0, kids: [] }]
  /** The ends of maths that do not come again. So nothing looks for one twice, and the time grows with the length of the text. */
  const endless = new Set<string>()

  const say = (...parts: Part[]) => push(frames.at(-1)!.kids, ...parts)
  const take = (size: number, ...parts: Part[]) => { say(...parts); i += size }
  /** Tries a rule here, or from here on. */
  const at = (rule: RegExp) => { rule.lastIndex = i; return rule.exec(text) }
  const start = (mark: string) => frames.length <= levels && frames.push({ mark, at: i, kids: [] })
  /** Takes marks back: they are words. */
  const undo = (to: number) => {
    while (frames.length > to) {
      const { mark, kids } = frames.pop()!
      say(mark, ...kids)
    }
  }
  /** The last open mark of this kind, inside the last open bracket. */
  const find = (mark: string) => {
    const place = frames.findLastIndex((frame) => frame.mark === mark || frame.mark.endsWith('['))
    return frames[place]?.mark.endsWith(mark) ? place : 0
  }
  /** An element with nothing in it is left out. */
  const close = (place: number) => {
    undo(place + 1)
    const { mark, kids } = frames.pop()!
    const inside = finish(kids)
    if (inside.length) say(el(tags[mark]!, inside))
  }
  /** There is a link or a mark here. A link cannot have another one in it, so the brackets that are open now make no link. */
  const linked = () => { for (const frame of frames) frame.hasLink = true }

  while (i < text.length) {
    const to = at(/[\\`$[\]!*~\n]|\bhttps?:\/\//gi)?.index ?? text.length
    take(to - i, text.slice(i, to))
    const char = text[i]
    const next = text[i + 1] ?? ''
    const last = maths[char + next]
    let found: RegExpExecArray | null
    if (!char) break

    if (last) {
      // Maths: \(…\) in the line, and $$…$$ and \[…\] on a line of its own.
      const to = endless.has(last) ? -1 : text.indexOf(last, i + 2)
      if (to < 0) {
        if (open && text.length - i < 1000) break
        endless.add(last)
      }
      const source = to < 0 ? '' : text.slice(i + 2, to).trim()
      if (source) take(to + 2 - i, formula(source, next !== '('))
      else take(2, char === '$' ? last : next)
    } else if (char === '\n') take(1, el('br'))
    else if (char === '\\') {
      const isMark = /[!-/:-@[-`{-~]/.test(next)
      take(isMark ? 2 : 1, isMark ? next : next === '\n' ? '' : char)
    } else if (char === '$') {
      // $x$ is maths, and $5 and $10 is money. The next $ is the end, or there is none.
      if ((found = at(/\$(?=\S)((?:\\[^]|[^\\$\n]){1,999})(?<!\s)\$(?!\d)/y))) take(found[0].length, formula(found[1]!, false))
      else if (open && at(/\$[^\s\d][^$\n]{0,200}$/y)) break
      else take(1, char)
    } else if ((found = at(/`+/y))) {
      const [run] = found
      take(run.length)
      const ends = /`+/g // a length that has no end does not come again, so this is short too
      ends.lastIndex = i
      while ((found = ends.exec(text)) && found[0].length !== run.length);
      if (found || open) {
        const words = shown(text.slice(i, found?.index)).replaceAll('\n', ' ')
        const code = /^ [^]* $/.test(words) && words.trim() ? words.slice(1, -1) : words
        i = found ? ends.lastIndex : text.length
        if (code) say(el('code', [code]))
      } else say(run)
    } else if ((found = at(/\*+|~~/y))) {
      const size = found[0].length
      const before = text[i - 1] ?? ' '
      const after = text[i + size] ?? ' '
      let left = size
      while (left && /\S/.test(before)) {
        const two = find(char + char)
        const one = find(char)
        if (left > 1 && two && (left === 2 || two > one)) {
          close(two)
          left -= 2
        } else if (one && (size > 1 || !/\w/.test(after))) {
          close(one)
          left--
        } else break
      }
      // A mark after a letter does not open, so 2*3*4 and 2**3 stay words.
      if (/\S/.test(after) && !/\w/.test(before)) while (left && start(char.repeat(Math.min(left, 2)))) left -= Math.min(left, 2)
      take(size, char.repeat(left))
    } else if ((found = at(/\[\^([\w.-]{1,64})(?::([1-9]\d{0,2}))?\]/y))) {
      take(found[0].length, cite(found[1]!, found[2], reading))
      linked()
    } else if ((found = at(/!?\[/y))) take(found[0].length, start(found[0]) ? '' : found[0])
    else if (char === ']') {
      const place = find('[')
      i++
      // The address can have brackets in it, one level deep. When its end can still come, the link waits.
      found = place ? at(/\(((?:[^\s()]|\([^\s()]*\)){1,2000})\)/y) : null
      if (place && !found && open && at(/(\(\S{0,2000})?$/y)) break
      undo(place ? place + (found ? 1 : 0) : 99)
      if (!found) {
        say(char)
        continue
      }
      const [whole, address] = found as unknown as [string, string]
      const { mark, kids, hasLink } = frames.pop()!
      i += whole.length
      if (mark !== '[') {
        say('[Picture', ...(isBlank(wordsOf(kids)) ? [] : [': ', ...kids]), ']')
        continue
      }
      // [https://ubc.ca](https://ubc.ca): the address alone in the words is a link already.
      const isAlone = !kids[1] && tagOf(kids[0]) === 'a'
      const words = isAlone ? kidsOf(kids[0]) : kids
      if (hasLink && !isAlone) say(...words, ` (${shownAddress(address)})`)
      else say(...link(words, address, listedAddress(address, reading.links)))
      linked()
    } else if ((found = at(/https?:\/\/[^\s<>"`*[\]]*/iy))) {
      // An address alone. It ends at a space, and the marks at its end belong to the sentence.
      const [whole] = found
      let address = whole.slice(0, 2000).replace(/[.,;:!?'_~$)\\]+$/, '')
      if (/\([^()]*$/.test(address) && whole[address.length] === ')') address += ')'
      // Another alphabet can hide where an address ends, "blob:https://…" is another address, and more of this one can come. So none of them is a link.
      const href = whole.length < 2000 && /^[!-~]*$/.test(address) && !/[^\s(<"'“‘«[*~]/.test(text[i - 1] ?? ' ') && !(open && i + whole.length === text.length)
        ? listedAddress(address, reading.links) : undefined
      if (href) take(address.length, anchor(href, [address]))
      else take(whole.length, shownAddress(whole))
      if (href) linked()
    } else take(1, char)
  }

  // An open bracket near the end can be a link that still arrives.
  const waiting = open ? frames.findIndex((frame) => frame.mark.endsWith('[') && text.length - frame.at < 200) : 0
  if (waiting > 0) frames.length = waiting
  while (frames.length > 1) {
    if (open && tags[frames.at(-1)!.mark]) close(frames.length - 1)
    else undo(frames.length - 1)
  }
  return finish(frames[0]!.kids)
}

/** A mark: its number is the order of the first mark for that source. */
function cite(source: string, place: string | undefined, { marks, numbers, key }: Reading): Part {
  marks.push({ source, place: Number(place ?? 1) })
  if (!numbers.has(source)) numbers.set(source, numbers.size + 1)
  const number = `${numbers.get(source)}`
  return el('ubc-cite', [key ? el('a', [number], { id: `cite-${key}-${marks.length}`, href: `#source-${key}-${number}` }) : number], { source, ...(place && { place }) })
}

// ---- Blocks

const indentOf = (line: string) => /^[ \t]*/.exec(line)![0].replaceAll('\t', '    ').length
/** Takes at most this many spaces from the start of a line. */
const outdent = (line: string, size: number) => (size ? ' '.repeat(Math.max(0, indentOf(line) - size)) + line.replace(/^[ \t]+/, '') : line)
const itemOf = (line: string) => /^\s*([-*+]|(\d{1,9})[.)])[ \t]+(?=\S)/.exec(line)
const isRule = (line: string) => /^(-{3,}|\*{3,}|_{3,})$/.test(line.replace(/\s+/g, ''))

function cellsOf(line: string): string[] {
  const cells = line.trim().slice(1).split(/(?<!\\)\|/)
  if (cells.length > 1 && !cells.at(-1)!.trim()) cells.pop()
  return cells.map((cell) => cell.trim().replaceAll('\\|', '|'))
}

/** A kind of block at a line: how to read it, nothing for ordinary words, or "wait" when more must come first. */
type Kind = (() => Part) | 'wait' | undefined

function read(text: string, reading: Reading, open: boolean, depth: number): Block[] {
  const lines = text.split('\n')
  const blocks: Block[] = []
  /** The last line when it can still change, and the end of the lines that we can judge. A line of only marks can still become many things. */
  const growing = open ? lines.length - 1 : -1
  const end = open && /^[\s>*+\-_#`~|:$\\[\]().\d=!]*$/.test(lines[growing]!) ? growing : lines.length
  /** For each end of maths: there is none before this line. */
  const endless = new Map<string, number>()
  // Only the outer blocks have a direction. What is inside has the same one.
  const dir = depth ? undefined : { dir: 'auto' }
  let i = 0

  const words = (words: string) => inline(words, reading, open && i === end)
  const inside = (inner: string[], isLast = true) => read(inner.join('\n'), reading, open && isLast && i === end, depth + 1).map(({ part }) => part)

  /** The line with the end of the maths that starts here, or 0. Nothing when it can still come. Maths has no empty line in it. */
  const endOfMaths = (from: number): number | undefined => {
    const mark = lines[from]!.trim().slice(0, 2)
    const last = maths[mark]!
    for (let j = from; from >= (endless.get(last) ?? 0) && j < lines.length; j++) {
      const at = lines[j]!.indexOf(last, j === from ? lines[j]!.indexOf(mark) + 2 : 0)
      if (at >= 0) return j === growing ? undefined : lines[j]!.slice(at + 2).trim() ? 0 : j + 1
      if (j !== growing && (isBlank(lines[j]!) || j === lines.length - 1)) endless.set(last, j)
      else if (j === growing) return
      if (endless.get(last) === j) break
    }
    return 0
  }

  const kindOf = (from: number, isInside: boolean): Kind => {
    const line = lines[from]!.trim()
    let found = /^(`{3,}(?=[^`]*$)|~{3,})\s*(\S*)([^]*)$/.exec(line)
    if (found) return from === growing ? 'wait' : open || lines[from + 1] !== undefined ? () => fence(found!) : undefined
    if (/^(\$\$|\\\[)/.test(line)) {
      const to = endOfMaths(from)
      if (to === undefined) return 'wait'
      if (to) return () => { i = to; return paragraph(from) }
    }
    if ((found = /^(#{1,6})[ \t]+(\S[^]*)/.exec(line))) return () => el(`h${Math.min(6, reading.heading + found![1]!.length - 1)}`, words(found![2]!.replace(/ #{1,6}$/, '').trim()), dir)
    if (isRule(line)) return () => el('hr')
    if (depth < levels && /^>[>\s]*[^>\s]/.test(line)) return () => {
      while (i < end && lines[i]!.trim()[0] === '>') i++
      return el('blockquote', inside(lines.slice(from, i).map((each) => each.trimStart().slice(1).replace(/^ /, ''))), dir)
    }
    found = itemOf(line)
    if (depth < levels && found && !(isInside && found[2] && Number(found[2]) !== 1)) return () => list(from, found![2])
    if (line[0] !== '|') return
    const next = lines[from + 1]
    if (open && (next === undefined || from + 1 === growing && /^[\s|:-]*$/.test(next))) return 'wait'
    const head = cellsOf(line)
    const rule = cellsOf(next ?? '')
    if (next?.includes('|') && rule.length <= columns && rule.length === head.length && rule.every((cell) => /^:?-+:?$/.test(cell))) return () => {
      const row = (at: number, tag: string, attrs?: Record<string, string>) => {
        const cells = cellsOf(lines[at]!)
        // Words past the last column stay, in the last cell.
        if (cells.length > head.length) cells.push(cells.splice(head.length - 1).join(' | '))
        return el('tr', cells.map((cell, n) => el(tag, inline(cell, reading, at === growing && n === cells.length - 1), attrs)))
      }
      const rows = [el('thead', [row(from, 'th', { scope: 'col' })])]
      const body: Part[] = []
      while (++i < end && lines[i]!.trim()[0] === '|') body.push(row(i, 'td'))
      if (body.length) rows.push(el('tbody', body))
      return el('div', [el('table', rows)], { ...dir, class: 'table-scroll', role: 'region', tabindex: '0', 'aria-label': 'Table' })
    }
    return
  }

  const fence = ([, mark, language, name]: RegExpExecArray): Part => {
    const size = indentOf(lines[i - 1]!)
    const code: string[] = []
    let isClosed = false
    for (; i < lines.length && !isClosed; i++) {
      const now = lines[i]!.trim()
      isClosed = i !== growing && now.length >= mark!.length && !now.replaceAll(mark![0]!, '')
      if (!isClosed) code.push(outdent(lines[i]!, size))
    }
    // The last line can still become the end of the fence.
    if (!isClosed && (open ? /^\s*(`*|~*)\s*$/ : /^\s*$/).test(code.at(-1) ?? 'a')) code.pop()
    const source = shown(code.join('\n'))
    const tag = isClosed && !isBlank(source) && specialFences.get(language!.toLowerCase())
    const title = clean(name, 200)
    return !tag ? el('pre', [el('code', source ? [source] : [])], /^[\w+#.-]{1,40}$/.test(language!) ? { 'data-language': language! } : undefined)
      : tag === 'ubc-formula' ? formula(source, true) : el(tag, [source], title ? { name: title } : undefined)
  }

  const list = (from: number, number: string | undefined): Part => {
    const first = indentOf(lines[from]!)
    const items: string[][] = []
    for (i = from; i < end; i++) {
      const line = lines[i]!
      const isIn = indentOf(line) >= first + 2
      const item = itemOf(line)
      if (item && !isIn && !isRule(line) && !item[2] === !number) items.push([line.slice(item[0].length)])
      else if (isIn || isBlank(line)) items.at(-1)!.push(line)
      else break
    }
    const kids = items.map(([line, ...rest], n) => {
      // Many writers move the next line in by less than the width of the mark. So its own place counts.
      const size = indentOf(rest.find((each) => !isBlank(each)) ?? '')
      const parts = inside([line!, ...rest.map((each) => outdent(each, size))], n === items.length - 1)
      // The first words are in the item itself. So nothing changes when a second paragraph comes.
      return el('li', tagOf(parts[0]) === 'p' ? [...kidsOf(parts[0]), ...parts.slice(1)] : parts)
    })
    return el(number ? 'ol' : 'ul', kids, dir || number ? { ...dir, ...(number && Number(number) !== 1 && { start: `${Number(number)}` }) } : undefined)
  }

  const paragraph = (from: number): Part => {
    while (i < end && !isBlank(lines[i]!) && !kindOf(i, true)) i++
    const kids = words(lines.slice(from, i).map((each) => each.trim()).join('\n'))
    const [only] = kids
    return !kids[1] && typeof only === 'object' && only.attrs?.block === '' ? only : el('p', kids, dir)
  }

  while (i < end) {
    const from = i++
    if (isBlank(lines[from]!)) continue
    const kind = kindOf(from, false)
    if (kind === 'wait') break
    const part = kind ? kind() : paragraph(from)
    if (kidsOf(part)[0] || tagOf(part) === 'hr') blocks.push({ at: from, part, marks: reading.marks.length })
  }
  return blocks
}

// ---- The whole text

const headingOf = ({ heading }: ProseOptions) => (Number.isInteger(heading) && heading! >= 1 && heading! <= 6 ? heading! : 3)

function keyOf({ key }: ProseOptions): string | undefined {
  if (key !== undefined && !(typeof key === 'string' && /^[\w-]{1,64}$/.test(key))) throw new Error('key must have 1 to 64 letters, digits, "_" or "-"')
  return key
}

/**
 * Reads the blocks of a text that `tidy` made. With `open`, more words will come: what nobody can judge yet is left out.
 * `marks` has the source marks of the text before this one, and gets the new ones.
 */
export function readBlocks(text: string, options: ProseOptions, open: boolean, marks: Mark[] = []): Block[] {
  const numbers = new Map<string, number>()
  for (const { source } of marks) if (!numbers.has(source)) numbers.set(source, numbers.size + 1)
  return read(text, { links: readLinks(options.links), heading: headingOf(options), key: keyOf(options), marks, numbers }, open, 0)
}

const ordinals = 'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ')

/**
 * The list of sources for these marks, or nothing. Words from a source that the app does not know are in quotation marks,
 * and our words on trust are in a paragraph of their own, so the text of a source cannot take their place.
 */
export function sourceList(marks: Mark[], options: ProseOptions): Part[] {
  const key = keyOf(options)
  const isPerson = options.from === 'person'
  const listed = readLinks(options.links)
  const sources = Array.isArray(options.sources) ? options.sources : []
  const cited = new Map<string, { place: number; number: number }[]>()
  marks.forEach(({ source, place }, n) => cited.set(source, cited.get(source) ?? []).get(source)!.push({ place, number: n + 1 }))
  const theirs = (...kids: Part[]) => el('p', kids, { dir: 'auto' })

  const items = [...cited].map(([id, all], n) => {
    const source = sources.find((each) => each?.id === id)
    const isKnown = source?.known === true
    const quoted = (words: string) => (isKnown || isPerson ? words : `“${words.replace(/[“”„‟"]/g, '"')}”`)
    const kids: Part[] = []
    if (source) {
      const title = [quoted(clean(source.title, 1000, '…') || id)]
      const address = typeof source.href === 'string' ? tidy(source.href) : ''
      const words = address ? link(title, address, isKnown ? readAddress(address)?.href : listedAddress(address, listed), { target: '_blank' }) : title
      const by = clean(source.by, 200, '…')
      kids.push(theirs(...finish([...words, tagOf(words[0]) ? ' (opens in a new tab)' : '', by && `, by ${quoted(by)}`])))
    }
    for (const number of new Set(all.map(({ place }) => (source ? place : 1)))) {
      const place = Array.isArray(source?.places) ? source.places[number - 1] : undefined
      const page = clean(place?.page, 40, '…')
      const quote = clean(place?.quote, 2000, '…')
      const trust = !source ? `Source not found.${isPerson ? '' : ` The AI named "${id}".`}`
        : isPerson ? ''
        : !isKnown ? 'The AI named this source. Nobody has checked it.'
        : quote && place!.checked === true ? 'This quotation is in the source. Check that it supports the sentence.'
        : 'From this app\'s own sources. We have not checked that it says this.'
      const ways = all.flatMap((mark, nth): Part[] => (key && ordinals[nth] && (!source || mark.place === number)
        ? [' ', el('a', ['Back'], { href: `#cite-${key}-${mark.number}`, 'aria-label': `Back to mark ${n + 1}${all[1] ? `, ${ordinals[nth]}` : ''}`, lang: 'en' })] : []))
      if (page) kids.push(theirs(`Page ${quoted(page)}`))
      if (quote) kids.push(el('blockquote', [quote], { dir: 'auto' }))
      if (trust) kids.push(el('p', [trust], { lang: 'en' }))
      if (ways[0]) kids.push(el('p', ways.slice(1)))
    }
    return el('li', kids, key ? { id: `source-${key}-${n + 1}` } : undefined)
  })
  return items[0] ? [el('section', [el(`h${headingOf(options)}`, ['Sources'], { lang: 'en' }), el('ol', items)], { class: 'ubc-sources' })] : []
}

const codes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = (text: string) => text.replace(/[&<>"']/g, (each) => codes[each]!)

function toHtml(part: Part): string {
  if (typeof part === 'string') return escape(part)
  const attrs = Object.entries(part.attrs ?? {}).map(([name, value]) => (value ? ` ${name}="${escape(value)}"` : ` ${name}`)).join('')
  return `<${part.tag}${attrs}>${part.tag === 'br' || part.tag === 'hr' ? '' : `${part.kids.map(toHtml).join('')}</${part.tag}>`}`
}

/** Turns Markdown from a model or a person into HTML that is safe to put in a page. It reads no HTML: a tag in the text shows as words. */
export function markdownToHtml(text: string, options: ProseOptions = {}): string {
  const marks: Mark[] = []
  const blocks = readBlocks(tidy(String(text ?? '')), options, false, marks)
  return [...blocks.map(({ part }) => part), ...sourceList(marks, options)].map(toHtml).join('')
}

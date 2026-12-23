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
/** `at` is where the block starts in the text. `marks` is how many marks there are up to its end. */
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
const backs = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']

const el = (tag: string, kids: Part[] = [], attrs?: Record<string, string>): Part => (attrs ? { tag, attrs, kids } : { tag, kids })

// ---- Characters

/** Control, direction and invisible characters. */
const hidden = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/gu
const withoutHidden = (text: string) => text.replace(hidden, '')
const isBlank = (text: string) => !text.trim() || !withoutHidden(text).trim()

/** Both readers must see the same characters. A browser drops a zero byte in HTML, and half of a two-part character cannot be sent. */
export const tidy = (text: string) => text.replace(/\p{Surrogate}/gu, '\ufffd').replace(/\r\n?/g, '\n').replaceAll('\0', '')

/** Words as they show. Characters that turn a line round could make an address look like another one, and a tall pile of accents covers the lines above. */
const shownWords = (text: string) => text.replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/(\p{M}{8})\p{M}+/gu, '$1')

/** The first characters of a text, and never half of a character. */
const cut = (text: string, most: number) => text.slice(0, most).replace(/[\ud800-\udbff]$/, '')

/** Plain words in one line, for a name or a source. What is not text gives nothing. */
function clean(text: unknown, most: number, end = ''): string {
  const words = typeof text === 'string' ? shownWords(withoutHidden(tidy(text).replace(/\s+/g, ' '))).replace(/ +/g, ' ').trim() : ''
  return words.length > most ? cut(words, most).trim() + end : words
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
const readLinks = (links: unknown): Address[] =>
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
  if (!/:\/\/|www\.|\d+(\.\d+){3}|[\p{L}\p{N}-]\.(?!(?:pdf|docx?|pptx?|xlsx?|csv|txt|html?|js|css|json)(?![\p{L}\p{N}.-]))\p{L}{2}/u.test(words)) return true
  const [said, real] = [words, address.toLowerCase()].map((each) => each.replace(/^https?:\/\//, '')) as [string, string]
  return real.startsWith(said) && (said.endsWith('/') || /^([/?#]|$)/.test(real.slice(said.length)))
}

const wordsOf = (kids: Part[]): string => kids.map((kid) => (typeof kid === 'string' ? kid : wordsOf(kid.kids))).join('')

const anchor = (href: string, kids: Part[], attrs?: Record<string, string>) => el('a', kids, { href, rel: 'noopener noreferrer nofollow', ...attrs })

// ---- Words in a line

/** Adds parts. Two texts side by side become one, because a browser that reads HTML makes one of them. */
function push(kids: Part[], ...parts: Part[]): void {
  for (const part of parts) {
    if (typeof part === 'string' && typeof kids.at(-1) === 'string') kids[kids.length - 1] += part
    else if (part !== '') kids.push(part)
  }
}

/** The parts as they show. An element with nothing in it is left out. */
const finish = (kids: Part[]) => {
  const done: Part[] = []
  for (const kid of kids) push(done, typeof kid === 'string' ? shownWords(kid) : kid)
  return done
}

/**
 * Reads the marks in a paragraph, a heading or a cell. It goes through the text one time. A mark that opened waits in `frames`.
 * With `open`, more words will come. Then a mark that opened shows as if it closed at the end, and what nobody can judge yet is left out.
 */
function inline(all: string, reading: Reading, open: boolean): Part[] {
  let end = all.length
  if (open) while (end && '*~`$\\!'.includes(all[end - 1]!)) end--
  const text = all.slice(0, end)
  let i = 0
  const frames: Frame[] = [{ mark: '', at: 0, kids: [] }]
  const say = (...parts: Part[]) => push(frames.at(-1)!.kids, ...parts)
  /** The marks that have no end from here on. So nothing looks for one again, and the time grows with the length of the text. */
  const endless = new Set<string>()

  /** Takes the last mark back: it is words. */
  const undo = () => {
    const { mark, kids } = frames.pop()!
    say(mark, ...kids)
  }
  const start = (mark: string, at: number) => frames.length <= levels && frames.push({ mark, at, kids: [] })
  /** The place of the last open mark of this kind, inside the last open bracket. */
  const find = (mark: string) => {
    const at = frames.findLastIndex((frame) => frame.mark === mark || frame.mark.endsWith('['))
    return at > 0 && frames[at]!.mark === mark ? at : 0
  }
  const close = (at: number, tag: string) => {
    while (frames.length > at + 1) undo()
    const inside = finish(frames.pop()!.kids)
    if (inside.length) say(el(tag, inside))
  }
  /** Whether a mark that opened here can still get its end. One that is far back shows as words, so it does not hide a whole paragraph. */
  const waits = (most: number) => open && text.length - i < most
  /** There is a link or a mark here. A link cannot have another one in it, so the brackets that are open now make no link. */
  const linked = () => { for (const frame of frames) frame.hasLink = true }

  const special = /[\\`$[\]!*~\n]|\bhttps?:\/\//gi
  while (i < text.length) {
    special.lastIndex = i
    const at = special.exec(text)?.index ?? text.length
    say(text.slice(i, at))
    i = at
    if (i === text.length) break
    const char = text[i]!
    const next = text[i + 1] ?? ''

    if (char === '\n') {
      say(el('br'))
      i++
    } else if (char === '\\' && !/[([]/.test(next) || char === '!' && next !== '[') {
      if (char === '\\' && /[!-/:-@[-`{-~]/.test(next)) {
        say(next)
        i += 2
      } else {
        if (char === '!' || next !== '\n') say(char)
        i++
      }
    } else if (char === '\\' || char === '$' && next === '$') {
      // Maths: \(…\) in the line, and $$…$$ and \[…\] on a line of its own.
      const mark = char + next
      const last = mark === '$$' ? mark : mark === '\\(' ? '\\)' : '\\]'
      const to = endless.has(mark) ? -1 : text.indexOf(last, i + 2)
      if (to < 0) {
        if (waits(1000)) break
        endless.add(mark)
      }
      const source = to < 0 ? '' : shownWords(text.slice(i + 2, to)).trim()
      if (source) say(el('ubc-formula', [source], mark === '\\(' ? undefined : { block: '' }))
      else say(char === '$' ? mark : next)
      i = source ? to + 2 : i + 2
    } else if (char === '$') {
      // $x$ is maths, and $5 and $10 is money. The next $ is the end, or there is none.
      const scan = /\\[^]|[$\n]/g
      scan.lastIndex = i + 1
      let to = -1
      if (/\S/.test(next)) for (let found = scan.exec(text); found; found = scan.exec(text)) if (found[0].length === 1) { to = found.index; break }
      if (to < 0 && /[^\s\d]/.test(next) && waits(200)) break
      const source = text[to] === '$' && /\S/.test(text[to - 1]!) && !/\d/.test(text[to + 1] ?? '') ? shownWords(text.slice(i + 1, to)).trim() : ''
      say(source ? el('ubc-formula', [source]) : '$')
      i = source ? to + 1 : i + 1
    } else if (char === '`') {
      const run = /`+/y
      run.lastIndex = i
      const size = run.exec(text)![0].length
      i += size
      let to = -1
      const scan = /`+/g // a length that has no end does not come again, so this is short too
      scan.lastIndex = i
      for (let found = scan.exec(text); found; found = scan.exec(text)) if (found[0].length === size) { to = found.index; break }
      if (to < 0 && open) to = text.length
      if (to < 0) say('`'.repeat(size))
      else {
        const words = shownWords(text.slice(i, to)).replaceAll('\n', ' ')
        const code = words.trim() && /^ [^]* $/.test(words) ? words.slice(1, -1) : words
        if (code) say(el('code', [code]))
        i = to + size
      }
    } else if (char === '*' || char === '~') {
      let size = 1
      while (text[i + size] === char) size++
      const before = text[i - 1] ?? ' '
      const after = text[i + size] ?? ' '
      i += size
      let left = size
      if (char === '~' && size !== 2) {
        say('~'.repeat(size))
        continue
      }
      while (left && /\S/.test(before)) {
        const [strong, em] = char === '~' ? [find('~~'), 0] : [find('**'), find('*')]
        if (left > 1 && strong && (left === 2 || strong > em)) {
          close(strong, char === '~' ? 'del' : 'strong')
          left -= 2
        } else if (em && (size > 1 || !/\w/.test(after))) {
          close(em, 'em')
          left--
        } else break
      }
      // A mark after a letter does not open, so 2*3*4 and 2**3 stay words.
      if (/\S/.test(after) && !/\w/.test(before)) while (left && start(char.repeat(Math.min(left, 2)), i - left)) left -= Math.min(left, 2)
      say(char.repeat(left))
    } else if (char === '!' || char === '[') {
      const mark = /\[\^([\w.-]{1,64})(?::([1-9]\d{0,2}))?\]/y
      mark.lastIndex = i
      const [whole, source, place] = mark.exec(text) ?? []
      if (whole && source) {
        say(cite(source, place, reading))
        linked()
        i += whole.length
      } else {
        const size = char === '!' ? 2 : 1
        if (!start(text.slice(i, i + size), i)) say(text.slice(i, i + size))
        i += size
      }
    } else if (char === ']') {
      const at = frames.findLastIndex((frame) => frame.mark.endsWith('['))
      if (at < 0) {
        say(']')
        i++
        continue
      }
      if (open && i + 1 === text.length) break // "(" can come
      const address = next === '(' ? addressIn(text, i + 2) : undefined
      if (address === '' && open) break
      while (frames.length > at + 1) undo()
      if (!address) {
        undo()
        say(']')
        i++
        continue
      }
      i += address.length + 3
      const { mark, kids, hasLink } = frames.pop()!
      if (mark === '![') {
        say(isBlank(wordsOf(kids)) ? '[Picture' : '[Picture: ', ...(isBlank(wordsOf(kids)) ? [] : kids), ']')
      } else {
        // [https://ubc.ca](https://ubc.ca): the address alone in the words is a link already.
        const only = kids.length === 1 && typeof kids[0] === 'object' && kids[0].tag === 'a' ? kids[0].kids : undefined
        const words = only ?? kids
        const href = hasLink && !only ? undefined : listedAddress(address, reading.links)
        if (href && isHonest(words, address)) say(anchor(href, finish(words)))
        else say(...words, ` (${shownAddress(address)})`)
        if (href || hasLink) linked()
      }
    } else {
      // An address alone. It ends at a space, and the marks at its end belong to the sentence.
      const scan = /[^\s<>"`*[\]]+/y
      scan.lastIndex = i
      const whole = scan.exec(text)![0]
      if (open && i + whole.length === text.length) {
        say(shownAddress(whole))
        break
      }
      let size = whole.length
      let brackets = 0
      for (const each of whole) brackets += each === '(' ? 1 : each === ')' ? -1 : 0
      while (/[.,;:!?'_~$)\\]/.test(whole[size - 1]!) && !(whole[size - 1] === ')' && brackets >= 0)) if (whole[--size] === ')') brackets++
      const address = whole.slice(0, size)
      // Another alphabet can hide where an address ends, and "blob:https://…" is another address. So neither is a link.
      const href = /^[!-~]*$/.test(address) && !/[^\s(<"'“‘«[*~]/.test(text[i - 1] ?? ' ') ? listedAddress(address, reading.links) : undefined
      say(href ? anchor(href, [address]) : shownAddress(address))
      if (href) linked()
      i += size
    }
  }

  // The end. An open bracket that is far back is not a link that still arrives.
  if (open) {
    const at = frames.findIndex((frame) => frame.mark.endsWith('[') && all.length - frame.at < 200)
    if (at > 0) frames.length = at
  }
  while (frames.length > 1) {
    const { mark } = frames.at(-1)!
    if (open && !mark.endsWith('[')) close(frames.length - 1, mark === '~~' ? 'del' : mark === '**' ? 'strong' : 'em')
    else undo()
  }
  return finish(frames[0]!.kids)
}

/** The address from here to its bracket. Nothing when there is none, and an empty text when it can still come. */
function addressIn(text: string, from: number): string | undefined {
  let depth = 0
  for (let i = from; i < text.length; i++) {
    const char = text[i]!
    if (i - from > 2000 || /\s/.test(char)) return
    if (char === '(' && ++depth > levels) return
    if (char === ')' && depth-- === 0) return text.slice(from, i) || undefined
  }
  return ''
}

/** A mark: its number is the order of the first mark for that source. */
function cite(source: string, place: string | undefined, { marks, numbers, key }: Reading): Part {
  marks.push({ source, place: Number(place ?? 1) })
  if (!numbers.has(source)) numbers.set(source, numbers.size + 1)
  const number = numbers.get(source)!
  return el('ubc-cite', [key ? el('a', [`${number}`], { id: `cite-${key}-${marks.length}`, href: `#source-${key}-${number}` }) : `${number}`], { source, ...(place && { place }) })
}

// ---- Blocks

const indentOf = (line: string) => /^[ \t]*/.exec(line)![0].replaceAll('\t', '    ').length
/** Takes at most this many spaces from the start of a line. */
const outdent = (line: string, size: number) => ' '.repeat(Math.max(0, indentOf(line) - size)) + line.replace(/^[ \t]+/, '')
const fenceOf = (line: string) => /^\s*(`{3,}(?=[^`]*$)|~{3,})([^]*)$/.exec(line)
const itemOf = (line: string) => /^\s*([-*+]|\d{1,9}[.)])([ \t]+)(?=\S)/.exec(line)
const isRule = (line: string) => /^(-{3,}|\*{3,}|_{3,})$/.test(line.replace(/\s+/g, ''))
/** A last line of only these can still become many things. */
const isUnclear = (line: string) => /^[\s>*+\-_#`~|:$\\[\]().\d=!]*$/.test(line)

function cellsOf(line: string): string[] {
  const cells = line.trim().replace(/^\|/, '').split(/(?<!\\)\|/)
  if (cells.length > 1 && !cells.at(-1)!.trim()) cells.pop()
  return cells.map((cell) => cell.trim().replaceAll('\\|', '|'))
}

function read(text: string, reading: Reading, open: boolean, depth: number): Block[] {
  const lines = text.split('\n')
  const blocks: Block[] = []
  /** The last line when it can still change, and the lines that we can judge. */
  const growing = open ? lines.length - 1 : -1
  const end = open && isUnclear(lines[growing]!) ? growing : lines.length
  /** For each end of maths: there is none before this line. */
  const endless = new Map<string, number>()

  /** The line with the end of the maths that starts here, or -1, or nothing when it can still come. Maths has no empty line in it. */
  const endOfMaths = (i: number): number | undefined => {
    const last = lines[i]!.trimStart().startsWith('$$') ? '$$' : '\\]'
    if (i < (endless.get(last) ?? 0)) return -1
    for (let j = i; j < lines.length; j++) {
      const at = lines[j]!.indexOf(last, j === i ? lines[j]!.indexOf(last === '$$' ? '$$' : '\\[') + 2 : 0)
      if (at >= 0) return j === growing ? undefined : lines[j]!.slice(at + 2).trim() ? -1 : j
      if (j !== growing && (isBlank(lines[j]!) || j === lines.length - 1)) {
        endless.set(last, j)
        return -1
      }
    }
    return
  }

  /** What starts at a line: a kind of block, nothing for ordinary words, or "wait" when more must come first. */
  const kindOf = (i: number, isInside: boolean): string => {
    const line = lines[i]!.trimStart()
    if (fenceOf(line) && (open || i < lines.length - 1)) return i === growing ? 'wait' : 'fence'
    if (line.startsWith('$$') || line.startsWith('\\[')) {
      const to = endOfMaths(i)
      if (to === undefined) return 'wait'
      if (to >= 0) return 'maths'
    }
    if (/^#{1,6}[ \t]+\S/.test(line)) return 'heading'
    if (isRule(line)) return 'rule'
    if (depth < levels && line[0] === '>' && /[^>\s]/.test(line)) return 'quote'
    const item = depth < levels && itemOf(line)
    if (item && !(isInside && /\d/.test(item[1]!) && parseInt(item[1]!) !== 1)) return 'list'
    if (line[0] === '|') {
      const next = lines[i + 1]
      if (open && (next === undefined || i + 1 === growing && /^[\s|:-]*$/.test(next))) return 'wait'
      if (next?.includes('-')) {
        const rule = cellsOf(next)
        if (rule.length <= columns && rule.every((cell) => /^:?-+:?$/.test(cell)) && cellsOf(line).length === rule.length) return 'table'
      }
    }
    return ''
  }

  // Only the outer blocks have a direction. What is inside has the same one.
  const dir = depth ? undefined : { dir: 'auto' }
  let place = 0
  let i = 0
  while (i < end) {
    if (isBlank(lines[i]!)) {
      place += lines[i++]!.length + 1
      continue
    }
    const from = i
    const line = lines[i]!
    const kind = kindOf(i, false)
    if (kind === 'wait') break
    let part: Part | undefined
    i++

    if (kind === 'fence') {
      const [, mark, info] = fenceOf(line)!
      const size = indentOf(line)
      const code: string[] = []
      let isClosed = false
      for (; i < lines.length && !isClosed; i++) {
        const now = lines[i]!.trim()
        isClosed = i !== growing && now.length >= mark!.length && now === mark![0]!.repeat(now.length)
        if (!isClosed) code.push(size ? outdent(lines[i]!, size) : lines[i]!)
      }
      if (!isClosed && code.length && (!code.at(-1)!.trim() || open && /^\s*(`+|~+)\s*$/.test(code.at(-1)!))) code.pop()
      const [, language = '', name] = /^\s*(\S*)([^]*)$/.exec(info!)!
      const source = shownWords(code.join('\n'))
      const tag = isClosed && !isBlank(source) ? specialFences.get(language.toLowerCase()) : undefined
      const title = clean(name, 200)
      if (tag === 'ubc-formula') part = el(tag, [source], { block: '' })
      else if (tag) part = el(tag, [source], title ? { name: title } : undefined)
      else part = el('pre', [el('code', source ? [source] : [])], /^[\w+#.-]{1,40}$/.test(language) ? { 'data-language': language } : undefined)
    } else if (kind === 'maths') {
      i = endOfMaths(from)! + 1
      const source = shownWords(lines.slice(from, i).join('\n').trim().slice(2, -2)).trim()
      part = isBlank(source) ? el('p', finish([lines.slice(from, i).join(' ')]), dir) : el('ubc-formula', [source], { block: '' })
    } else if (kind === 'heading') {
      const [mark] = /^#+/.exec(line.trimStart())!
      let words = line.trimStart().slice(mark.length).trim()
      let size = words.length
      while (words[size - 1] === '#') size--
      if (size && /\s/.test(words[size - 1]!)) words = words.slice(0, size).trim()
      part = el(`h${Math.min(6, reading.heading + mark.length - 1)}`, inline(words, reading, from === growing), dir)
    } else if (kind === 'rule') part = el('hr')
    else if (kind === 'quote') {
      while (i < end && lines[i]!.trimStart()[0] === '>') i++
      const inside = lines.slice(from, i).map((each) => each.trimStart().slice(1).replace(/^ /, ''))
      part = el('blockquote', read(inside.join('\n'), reading, open && i === end, depth + 1).map((block) => block.part), dir)
    } else if (kind === 'list') part = list(from)
    else if (kind === 'table') {
      i++
      while (i < end && lines[i]!.trimStart()[0] === '|') i++
      const head = cellsOf(line)
      const row = (at: number, tag: string, attrs?: Record<string, string>) => {
        const cells = cellsOf(lines[at]!)
        // Words past the last column stay, in the last cell.
        if (cells.length > head.length) cells.push(cells.splice(head.length - 1).join(' | '))
        return el('tr', cells.map((cell, n) => el(tag, inline(cell, reading, at === growing && n === cells.length - 1), attrs)))
      }
      const rows = [el('thead', [row(from, 'th', { scope: 'col' })])]
      if (i > from + 2) rows.push(el('tbody', lines.slice(from + 2, i).map((_, n) => row(from + 2 + n, 'td'))))
      part = el('div', [el('table', rows)], { ...dir, class: 'table-scroll', role: 'region', tabindex: '0', 'aria-label': 'Table' })
    } else {
      while (i < end && !isBlank(lines[i]!) && !kindOf(i, true)) i++
      const kids = inline(lines.slice(from, i).map((each) => each.trim()).join('\n'), reading, open && i === end)
      part = el('p', kids, dir)
    }

    if (typeof part === 'string' || part.kids.length || part.tag === 'hr') blocks.push({ at: place, part, marks: reading.marks.length })
    for (let j = from; j < i; j++) place += lines[j]!.length + 1
  }
  return blocks

  function list(from: number): Part {
    const first = indentOf(lines[from]!)
    const number = /\d/.test(itemOf(lines[from]!)![1]!) ? parseInt(lines[from]!) : undefined
    const items: string[][] = []
    i = from
    for (let next = from; next < end; next++) {
      const line = lines[next]!
      if (isBlank(line)) continue // what comes after it decides
      if (next > from && indentOf(line) >= first + 2) for (; i <= next; i++) items.at(-1)!.push(lines[i]!)
      else {
        const item = itemOf(line)
        if (!item || isRule(line) || /\d/.test(item[1]!) !== (number !== undefined)) break
        items.push([line])
        i = next + 1
      }
    }
    const kids = items.map(([line, ...rest], n) => {
      const [mark] = itemOf(line!)!
      // Many writers move the next line in by less than the width of the mark.
      const more = rest.find((each) => !isBlank(each))
      const size = Math.min(indentOf(mark) + mark.trimStart().length, more ? indentOf(more) : 0)
      const inside = [line!.slice(mark.length), ...rest.map((each) => outdent(each, size))].join('\n')
      const parts = read(inside, reading, open && n === items.length - 1 && i === end, depth + 1).map((block) => block.part)
      // The first words are in the item itself. So nothing changes when a second paragraph comes.
      const [start] = parts
      if (typeof start === 'object' && start.tag === 'p') parts.splice(0, 1, ...start.kids)
      return el('li', parts)
    })
    const attrs = { ...dir, ...(number !== undefined && number !== 1 && { start: `${number}` }) }
    return el(number === undefined ? 'ul' : 'ol', kids.filter((kid) => typeof kid === 'object' && kid.kids.length), Object.keys(attrs).length ? attrs : undefined)
  }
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

/**
 * The list of sources for these marks, or nothing. Words from a source that the app does not know are in quotation marks,
 * and our words on trust are in a paragraph of their own, so the text of a source cannot take their place.
 */
export function sourceList(marks: Mark[], options: ProseOptions): Part[] {
  if (!marks.length) return []
  const key = keyOf(options)
  const isPerson = options.from === 'person'
  const known = new Map<string, Source>()
  for (const source of Array.isArray(options.sources) ? options.sources : []) if (typeof source?.id === 'string' && !known.has(source.id)) known.set(source.id, source)
  const listed = readLinks(options.links)
  const ours = (words: string) => el('p', [words], { lang: 'en' })

  /** For each source, for each place in it, the number of each mark. */
  const cited = new Map<string, Map<number, number[]>>()
  marks.forEach(({ source, place }, n) => {
    const places = cited.get(source) ?? cited.set(source, new Map()).get(source)!
    places.set(place, [...(places.get(place) ?? []).slice(0, backs.length), n + 1])
  })

  const items = [...cited].map(([id, places], n) => {
    const source = known.get(id)
    const isKnown = source?.known === true
    const theirs = (words: string) => (isKnown || isPerson ? words : `“${words.replace(/[“”„‟"]/g, '"')}”`)
    const kids: Part[] = []
    if (source) {
      const words: Part[] = [theirs(clean(source.title, 1000, '…') || id)]
      const href = isKnown ? readAddress(source.href)?.href : listedAddress(typeof source.href === 'string' ? source.href : '', listed)
      const line: Part[] = []
      if (href && isHonest(words, source.href!)) push(line, anchor(href, words, { target: '_blank' }), ' (opens in a new tab)')
      else push(line, ...words, typeof source.href === 'string' && source.href ? ` (${shownAddress(tidy(source.href))})` : '')
      const by = clean(source.by, 200, '…')
      push(line, by && `, by ${theirs(by)}`)
      kids.push(el('p', line, { dir: 'auto' }))
    }
    const order = [...places.values()].flat().sort((a, b) => a - b)
    for (const [number, numbers] of places) {
      const place = Array.isArray(source?.places) ? source.places[number - 1] : undefined
      const page = clean(place?.page, 40, '…')
      const quote = clean(place?.quote, 2000, '…')
      if (page) kids.push(el('p', [`Page ${theirs(page)}`], { dir: 'auto' }))
      if (quote) kids.push(el('blockquote', [quote], { dir: 'auto' }))
      if (!source) kids.push(ours(isPerson ? 'Source not found.' : `Source not found. The AI named "${id}".`))
      else if (!isPerson)
        kids.push(ours(!isKnown ? 'The AI named this source. Nobody has checked it.'
          : quote && place!.checked === true ? 'This quotation is in the source. Check that it supports the sentence.'
          : 'From this app\'s own sources. We have not checked that it says this.'))
      const ways: Part[] = []
      if (key) for (const mark of numbers) {
        const nth = backs[order.indexOf(mark)]
        if (nth) push(ways, ways.length ? ' ' : '', el('a', ['Back'], { href: `#cite-${key}-${mark}`, 'aria-label': `Back to mark ${n + 1}${order.length > 1 ? `, ${nth}` : ''}`, lang: 'en' }))
      }
      if (ways.length) kids.push(el('p', ways))
      if (!source) break
    }
    return el('li', kids, key ? { id: `source-${key}-${n + 1}` } : undefined)
  })
  return [el('section', [el(`h${headingOf(options)}`, ['Sources'], { lang: 'en' }), el('ol', items)], { class: 'ubc-sources' })]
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

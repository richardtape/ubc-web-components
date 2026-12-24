// The tree that the reader makes, and the characters in it.

export type Part = string | { tag: string; attrs?: Record<string, string> | undefined; kids: Part[] }

/** It always writes `attrs`. Without it, an `attrs` that other code put on every object would count. */
export const el = (tag: string, kids: Part[] = [], attrs?: Record<string, string>) => ({ tag, attrs, kids })

/** The name of an element, and nothing for words. */
export const tagOf = (part: Part | undefined) => (typeof part === 'object' ? part.tag : undefined)
export const kidsOf = (part: Part | undefined) => (typeof part === 'object' ? part.kids : [])
export const wordsOf = (kids: Part[]): string => kids.map((kid) => (typeof kid === 'string' ? kid : wordsOf(kid.kids))).join('')

/** Adds parts. Two texts side by side become one, because a browser that reads HTML makes one of them.
 * It takes a list, and never one argument for each part: a text can make a list that is longer than the most arguments of a function. */
export function push(kids: Part[], parts: Part[]): void {
  for (const part of parts)
    if (typeof part === 'string' && typeof kids.at(-1) === 'string') kids[kids.length - 1] += part
    else if (part) kids.push(part)
}

/** The own values of an object that we do not trust. What other code put on every object does not count, and each value is read once. */
export const ownOf = <T extends object>(data: T | null | undefined): Partial<T> => Object.assign(Object.create(null), data)

/** Characters that nobody can see: control, direction and invisible ones, private ones, which have a picture only in a font of their own,
 * and three that have no ink. */
const unseen = '\\p{Cc}\\p{Cf}\\p{Co}\\p{Zl}\\p{Zp}\\p{Default_Ignorable_Code_Point}\\u2800\\ufffc\\u{1d159}'
/** Accents that are letters for Unicode. The last two are of Thai and Lao: a long row of them does not break, and makes a page too wide. */
const accentLetters = '\\ufe70\\ufe72\\ufe74\\ufe76\\ufe78\\ufe7a\\ufe7c\\ufe7e\\u0e33\\u0eb3'

export const hidden = new RegExp(`[${unseen}]`, 'gu')
export const withoutHidden = (text: string) => text.replace(hidden, '')
const ink = new RegExp(`[^\\s${unseen}${accentLetters}\\p{Mn}\\p{Me}]`, 'u')
const accents = new RegExp(`[\\p{M}${accentLetters}]`, 'gu')
export const withoutAccents = (text: string) => text.replace(accents, '')
/** Whether there is nothing to see: only spaces, hidden characters, and accents with no letter. */
export const isBlank = (text: string) => !ink.test(text)

/**
 * Each text goes through this before we read it. The server and the browser must see the same characters. A browser drops a zero byte in
 * HTML, and half of a two-part character cannot be sent. After this, a space for JavaScript (`\s`, `trim`) is a space for a person too:
 * nobody sees U+FEFF, so it goes, and the four rare ends of a line become a space.
 */
export const tidy = (text: string) =>
  text.replace(/[\ud800-\udfff]/gu, '\ufffd').replace(/\r\n?/g, '\n').replace(/[\0\ufeff]/g, '').replace(/[\v\f\u2028\u2029]/g, ' ')

/** The first characters of a text. It never cuts a character in two. */
export const cut = (text: string, most: number) => (text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text)

/** A text that was cut, without the word at its end: half of an address is another address. A longer row of letters is no address. */
export function withoutLastWord(text: string): string {
  let size = text.length
  while (size && /\S/.test(text[size - 1]!) && text.length - size <= 2000) size--
  return text.length - size > 2000 ? text : text.slice(0, size)
}

/** Plain words in one line, for a name or a source. */
export function clean(text: string, most: number, end = ''): string {
  const words = limitAccents(withoutHidden(tidy(text).replace(/\s+/g, ' '))).replace(/ +/g, ' ').trim()
  return words.length > most ? cut(words, most).trim() + end : words
}

// ---- Words as they show

/** What was last seen in a paragraph. `isApart` says that a space that a person sees stands after the last letter.
 * `row` is the length of the line until now, and `isPlain` says that it has only plain (ASCII) letters. The counts go on from one element to the next, or `~~` could start each of them again. */
type Seen = { breaks: number; spaces: number; isApart: boolean; accents: number; letters: number; noSpaces: number; isJoined: boolean; row: number; isPlain: boolean }

/** Spaces and hidden characters, or accents, or all other characters. */
const pieces = new RegExp(`(?:(?!\\p{M})[\\s${unseen}])+|[\\p{M}${accentLetters}]+|(?:(?!\\p{M})[^\\s${unseen}${accentLetters}])+`, 'gu')
const isAccent = new RegExp(`^[\\p{M}${accentLetters}]`, 'u')
const isSpace = new RegExp(`^[\\s${unseen}]`, 'u')
/** Chinese and Japanese letters and their marks. A line can break after nearly each, so a long row of them is no work for a browser. */
const noSpaces = /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}]/u
/** Languages that write spaces only between phrases. A browser knows their words, so we put a break only in a very long row. */
const phrases = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u
/** A letter that a line can start with. */
const startsLine = /[\p{L}\p{N}\p{S}]/u
/** A space that a line can break at. */
const breaks = /[^\S\u00a0\u2007\u202f]|\u200b/
const flag = /^[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f}/u

const mostSpaces = 4
const mostAccents = 8
/** Safari took 2 s for 200,000 Arabic letters with a break after each 100, and 0.03 s with one after each 60. */
const mostLetters = 60
/** How many letters more we wait for a better place to break. Without an end, a hidden letter after each letter would take every break away. */
const mostWait = 10
/** The longest line. Chromium took 2.5 s for one line of 200,000 Arabic letters with spaces, and 0.3 s when a new line begins after each 20,000.
 * Code in a block takes twice as long, so there it is half. */
const mostRow = 20_000

/**
 * Words with the characters out that do harm on the screen. Characters that turn a line round could make an address look like another one.
 * A letter has at most eight accents, or a pile of them covers the lines above. A gap has at most four spaces of any kind, but in a block,
 * which has a box, it stays. A line can break in a word of more than 60 letters, because a very long word of another alphabet than ours
 * takes a browser very long. Copying the words gives them without the breaks. A line of more than 20,000 characters goes on in a new line at
 * its next space, but not in a block when all of it is plain. Only what is kept starts a count again.
 */
function show(text: string, seen: Seen, isBlock: boolean, isBeforeSite = false): Part[] {
  const done: Part[] = []
  let last = ''
  text = text.replace(/[\u202a-\u202e\u2066-\u2069\ufffc]/g, '')
  for (const { 0: found, index } of text.matchAll(pieces)) {
    let piece = found
    if (isAccent.test(piece)) {
      const all = Array.from(piece)
      piece = all.slice(0, Math.max(0, mostAccents - seen.accents)).join('')
      seen.accents += all.length
      seen.isPlain = false
      seen.letters += piece.length
      seen.row += piece.length
    } else if (isSpace.test(piece)) {
      // The hidden signs after a black flag make it the flag of a country. All others of their kind are words that only a machine reads.
      const country = last.endsWith('\u{1f3f4}') ? flag.exec(piece)?.[0] ?? '' : ''
      const rest = piece.slice(country.length).replace(/[\u{e0000}-\u{e007f}]/gu, '')
      const spaces = rest.replace(/\S/gu, '')
      // One space that a person sees always stays. Without it, the words on both sides would read as one.
      const room = isBlock ? rest.length : Math.max(spaces && !seen.isApart ? 1 : 0, mostSpaces - seen.spaces)
      const kept = rest.length <= room ? rest : (spaces || rest).slice(0, room)
      seen.spaces += rest.length
      seen.isApart ||= spaces !== '' && kept !== ''
      if (spaces && kept) seen.accents = 0
      seen.letters = breaks.test(kept) ? 0 : seen.letters + kept.length
      seen.isJoined = !spaces && kept !== ''
      piece = country + kept
      // In a block, a new line of its own starts the count again.
      const end = isBlock ? kept.lastIndexOf('\n') : -1
      if (end >= 0) Object.assign(seen, { row: kept.length - end - 1, isPlain: true })
      // The site after a link stays beside it, so the last space before it is no new line.
      else if (seen.row > (isBlock ? mostRow / 2 : mostRow) && breaks.test(kept) && !(isBlock && seen.isPlain) && !(isBeforeSite && text.slice(index) === ' (')) {
        push(done, [country, el('br')])
        Object.assign(seen, { breaks: 1, row: 0, isPlain: true })
        piece = ''
      } else seen.row += piece.length
    } else {
      Object.assign(seen, { breaks: 0, spaces: 0, isApart: false, accents: 0 })
      seen.row += piece.length
      piece = breakWord(piece, seen, done)
      seen.isJoined = false
    }
    last = piece || last
    push(done, [piece])
  }
  return done
}

/** Puts places to break in a very long word. It puts all but the last piece in `done`, and gives that one back. A break is never before a
 * plain letter: a long word of only those, such as a code or an address, is no work for a browser. */
function breakWord(word: string, seen: Seen, done: Part[]): string {
  if (/^[\x00-\x7f]*$/.test(word)) {
    seen.letters += word.length
    seen.noSpaces = 0
    return word
  }
  seen.isPlain = false
  let rest = ''
  for (const letter of word) {
    seen.noSpaces = noSpaces.test(letter) ? seen.noSpaces + 1 : 0
    const tooMany = ++seen.letters - (phrases.test(letter) ? 200 : mostLetters)
    if (seen.noSpaces > 20) seen.letters = 0
    else if (letter > '\x7f' && (tooMany > mostWait || tooMany > 0 && !seen.isJoined && startsLine.test(letter))) {
      push(done, [rest, el('wbr')])
      rest = ''
      seen.letters = 1
    }
    rest += letter
    seen.isJoined = false
  }
  return rest
}

const nothingSeen = (): Seen => ({ breaks: 2, spaces: 0, isApart: false, accents: 0, letters: 0, noSpaces: 0, isJoined: false, row: 0, isPlain: true })

/** Words of one line, with at most eight accents on a letter. */
const limitAccents = (text: string) => wordsOf(show(text, nothingSeen(), true))
/** A block of code. */
export const showCode = (text: string) => show(text, nothingSeen(), true)
/** The source of maths or of a drawing, or nothing. Such an element holds one text, so a source with a very long word in it is code. */
export function sourceOf(text: string, isBlock: boolean): string | undefined {
  const parts = show(text, nothingSeen(), isBlock)
  return !parts[1] && typeof parts[0] === 'string' && !isBlank(parts[0]) ? parts[0] : undefined
}

/**
 * The parts of a paragraph as they show. `instead` has other parts for some links. At most two new lines stand side by side, and none at the
 * start: after a long gap, words look like the message of another person.
 */
export function finish(kids: Part[], instead?: Map<Part, Part[]>, seen = nothingSeen()): Part[] {
  const done: Part[] = []
  for (const [n, kid] of kids.entries()) {
    const other = instead?.get(kid)
    if (other) push(done, finish(other, undefined, seen))
    else if (typeof kid === 'string') push(done, show(kid, seen, false, tagOf(kids[n + 1]) === 'bdi'))
    else if (kid.tag === 'br') {
      if (++seen.breaks > 2) continue
      done.push(kid)
      Object.assign(seen, { accents: 0, letters: 0, row: 0, isPlain: true })
    } else if (kid.tag === 'ubc-formula' || kid.tag === 'ubc-cite') {
      done.push(kid)
      // An accent after it has no letter, and could go on the last one inside it.
      Object.assign(seen, nothingSeen(), { breaks: 0, accents: mostAccents, row: seen.row + wordsOf(kid.kids).length, isPlain: false })
    } else {
      const inside = finish(kid.kids, instead, seen)
      if (inside[0]) done.push({ ...kid, kids: inside })
    }
  }
  return done
}

// ---- Direction

const rtl = '\\u0590-\\u08ff\\u200f\\ufb1d-\\ufdff\\ufe70-\\ufeff\\u{10800}-\\u{10fff}\\u{1e800}-\\u{1efff}'
const isRtl = new RegExp(`[${rtl}]`, 'u')
/** The direction of the first letter that has one, or nothing. A part with a direction of its own does not count. */
function firstDirection(kids: Part[]): string | undefined {
  for (const kid of kids) {
    if (typeof kid === 'object' && (kid.tag === 'bdi' || kid.attrs && Object.hasOwn(kid.attrs, 'dir'))) continue
    const [letter] = typeof kid === 'string' ? /[\p{L}\u200e\u200f\u061c]/u.exec(kid) ?? [] : []
    const found = letter ? (isRtl.test(letter) ? 'rtl' : 'ltr') : firstDirection(kidsOf(kid))
    if (found) return found
  }
  return
}
/** What `dir="auto"` gives. We do not write "auto", because a browser then looks through a block again for each part that it adds. */
export const directionOf = (kids: Part[]) => firstDirection(kids) ?? 'ltr'

// ---- The most parts of a text

/** The most parts of a text. A browser needs a time for each. It needs about as long for each turn of direction in a line and for each place
 * to break in a long word, and longer when one line has many: they count for more and more. */
export const mostParts = 5000
/** A mark brings its source into the list, so it counts for more. */
const markSize = 8
/** How much of a text is there: its parts, its marks, and whether something was left out. */
export type Size = { parts: number; marks: number; isCut: boolean }
type Line = { side: string; turns: number }
const turns = new RegExp(`\n|[${rtl}]+|(?:(?![${rtl}])[\\p{L}\\p{N}])+`, 'gu')

/** Counts one part, or nothing when there is no room. */
function count(size: Size, parts = 1): boolean {
  size.isCut ||= (size.parts += parts) > mostParts
  return !size.isCut
}
const countTurn = (size: Size, line: Line) => count(size, 1 + Math.floor(line.turns++ / 50))

/** A block with lines of its own. */
const isBlockTag = /^(p|h\d|li|t[hd]|pre|blockquote|div)$/
/** What is there whole or not at all. Half of an address, of maths or of a mark is wrong, and not only short. */
const isOneThing = /^(a|bdi|ubc-.*)$/

/** The part as far as there is room, or nothing. After the first thing that is left out, everything is. */
export function fit(part: Part, size: Size, line: Line = { side: '', turns: 0 }): Part | undefined {
  if (size.isCut) return
  if (typeof part === 'string') {
    if (!isRtl.test(part) && line.side !== 'rtl') {
      // There is no turn here. But the next part can turn from what this one ends with.
      const end = part.lastIndexOf('\n')
      if (end >= 0) Object.assign(line, { side: '', turns: 0 })
      if (/[\p{L}\p{N}]/u.test(part.slice(end + 1))) line.side = 'ltr'
      return part
    }
    for (const { 0: word, index } of part.matchAll(turns)) {
      const side = word === '\n' ? '' : isRtl.test(word) ? 'rtl' : 'ltr'
      if (!side) line.turns = 0
      else if (line.side && side !== line.side && !countTurn(size, line)) return part.slice(0, index) || undefined
      line.side = side
    }
    return part
  }
  if (part.tag === 'wbr' ? !countTurn(size, line) : !count(size, part.tag === 'ubc-cite' ? markSize : 1)) return
  if (part.tag === 'br') Object.assign(line, { side: '', turns: 0 })
  if (isBlockTag.test(part.tag)) line = { side: '', turns: 0 }
  const kids: Part[] = []
  for (const kid of part.kids) {
    const fits = fit(kid, size, line)
    if (fits) kids.push(fits)
    if (size.isCut) {
      // The address or the site after a link had no room. Then the link has none too.
      const last = kids.at(-1)
      if (tagOf(kid) === 'bdi' && typeof last === 'string' && last.endsWith(' (')) {
        kids[kids.length - 1] = last.slice(0, -2)
        if (!kids.at(-1)) kids.pop()
        if (last === ' (' && tagOf(kids.at(-1)) === 'a') kids.pop()
      }
      break
    }
  }
  if (size.isCut && isOneThing.test(part.tag)) return
  if (part.tag === 'ubc-cite') size.marks++
  return kids[0] || !part.kids[0] ? { ...part, kids } : undefined
}

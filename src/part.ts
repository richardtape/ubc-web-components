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

/** Characters that nobody can see: control, direction and invisible ones, and three that have no ink. */
const unseen = '\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}\\p{Default_Ignorable_Code_Point}\\u2800\\ufffc\\u{1d159}'
/** Accents that are letters for Unicode. The last two are of Thai and Lao: a long row of them does not break, and makes a page too wide. */
const accentLetters = '\\ufe70\\ufe72\\ufe74\\ufe76\\ufe78\\ufe7a\\ufe7c\\ufe7e\\u0e33\\u0eb3'

export const hidden = new RegExp(`[${unseen}]`, 'gu')
export const withoutHidden = (text: string) => text.replace(hidden, '')
const ink = new RegExp(`[^\\s${unseen}${accentLetters}\\p{Mn}\\p{Me}]`, 'u')
/** Whether there is nothing to see: only spaces, hidden characters, and accents with no letter. */
export const isBlank = (text: string) => !ink.test(text)

/** The server and the browser must see the same characters. A browser drops a zero byte in HTML, and half of a two-part character cannot be sent. */
export const tidy = (text: string) => text.replace(/[\ud800-\udfff]/gu, '\ufffd').replace(/\r\n?/g, '\n').replaceAll('\0', '')

/** The first characters of a text. It never cuts a character in two. */
export const cut = (text: string, most: number) => (text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text)

/** Plain words in one line, for a name or a source. */
export function clean(text: string, most: number, end = ''): string {
  const words = limitAccents(withoutHidden(tidy(text).replace(/\s+/g, ' '))).replace(/ +/g, ' ').trim()
  return words.length > most ? cut(words, most).trim() + end : words
}

// ---- Words as they show

/** What was last seen in a paragraph. The counts go on from one element to the next, or `~~` could start each of them again. */
type Seen = { breaks: number; spaces: number; accents: number; letters: number; pieces: number; isJoined: boolean }

/** Spaces and hidden characters, or accents, or all other characters. */
const pieces = new RegExp(`(?:(?!\\p{M})[\\s${unseen}])+|[\\p{M}${accentLetters}]+|(?:(?!\\p{M})[^\\s${unseen}${accentLetters}])+`, 'gu')
const isAccent = new RegExp(`^[\\p{M}${accentLetters}]`, 'u')
const isSpace = new RegExp(`^[\\s${unseen}]`, 'u')
/** Chinese and Japanese letters. A line can break after each, so a long row of them is no work for a browser. */
const noSpaces = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
/** Languages that write spaces only between phrases. A browser knows their words, so we put a break only in a very long row. */
const phrases = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u
const flag = /^[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f}/u

const mostSpaces = 4
const mostAccents = 8
/** Safari took 2 s for 200,000 Arabic letters with a break after each 100, and 0.03 s with one after each 60. */
const mostLetters = 60

/**
 * Words with the characters out that do harm on the screen. Characters that turn a line round could make an address look like another one.
 * A letter has at most eight accents, or a pile of them covers the lines above. A gap has at most four spaces of any kind, but in a block of
 * code it stays. With `canBreak`, a line can break in a word of more than 60 letters, because a very long word takes a browser very long.
 */
function show(text: string, seen: Seen, isBlock: boolean, canBreak: boolean): Part[] {
  const done: Part[] = []
  let last = ''
  for (let [piece] of text.replace(/[\u202a-\u202e\u2066-\u2069\ufffc]/g, '').matchAll(pieces)) {
    if (isAccent.test(piece)) {
      const all = Array.from(piece)
      piece = all.slice(0, Math.max(0, mostAccents - seen.accents)).join('')
      seen.accents += all.length
    } else if (isSpace.test(piece)) {
      // The hidden signs after a black flag make it the flag of a country. All others of their kind are words that only a machine reads.
      const country = last.endsWith('\u{1f3f4}') ? flag.exec(piece)?.[0] ?? '' : ''
      const rest = piece.slice(country.length).replace(/[\u{e0000}-\u{e007f}]/gu, '')
      const spaces = rest.replace(hidden, '')
      if (spaces) seen.accents = 0
      if (spaces || rest.includes('\u200b')) seen.letters = seen.pieces = 0
      const room = Math.max(0, mostSpaces - seen.spaces)
      seen.spaces += rest.length
      piece = country + (isBlock || rest.length <= room ? rest : (spaces || rest).slice(0, room))
      seen.isJoined = !spaces && rest !== ''
    } else {
      Object.assign(seen, { breaks: 0, spaces: 0, accents: 0 })
      if (canBreak) piece = breakWord(piece, seen, done)
      seen.isJoined = false
    }
    last = piece || last
    push(done, [piece])
  }
  return done
}

/** Puts places to break in a very long word. It puts all but the last piece in `done`, and gives that one back. */
function breakWord(word: string, seen: Seen, done: Part[]): string {
  if (seen.letters + word.length <= mostLetters && !noSpaces.test(word)) {
    seen.letters += word.length
    return word
  }
  let rest = ''
  for (const letter of word) {
    if (noSpaces.test(letter)) seen.letters = 0
    else if (++seen.letters > mostLetters && !seen.isJoined && (seen.letters > 200 || !phrases.test(letter))) {
      // Firefox is slow with thousands of places to break in one line. So in a word that nobody writes, each hundredth is a new line.
      push(done, [rest, el(++seen.pieces % 100 ? 'wbr' : 'br')])
      rest = ''
      seen.letters = 1
    }
    rest += letter
    seen.isJoined = false
  }
  return rest
}

const nothingSeen = (): Seen => ({ breaks: 2, spaces: 0, accents: 0, letters: 0, pieces: 0, isJoined: false })

/** Words of one line, with at most eight accents on a letter. */
const limitAccents = (text: string) => wordsOf(show(text, nothingSeen(), true, false))
/** A block of code, or the source of maths or a drawing. */
export const showCode = limitAccents

/**
 * The parts of a paragraph as they show. `instead` has other parts for some links. At most two new lines stand side by side, and none at the
 * start: after a long gap, words look like the message of another person.
 */
export function finish(kids: Part[], instead?: Map<Part, Part[]>, seen = nothingSeen(), isCode = false): Part[] {
  const done: Part[] = []
  for (const kid of kids) {
    const other = instead?.get(kid)
    if (other) push(done, finish(other, undefined, seen))
    else if (typeof kid === 'string') push(done, show(kid, seen, false, !isCode))
    else if (kid.tag === 'br') {
      if (++seen.breaks <= 2) done.push(kid)
      Object.assign(seen, { accents: 0, letters: 0 })
    } else if (kid.tag === 'ubc-formula' || kid.tag === 'ubc-cite') {
      done.push(kid)
      Object.assign(seen, nothingSeen(), { breaks: 0 })
    } else {
      const inside = finish(kid.kids, instead, seen, kid.tag === 'code')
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
    if (typeof kid === 'object' && (kid.tag === 'bdi' || kid.attrs?.dir)) continue
    const [letter] = typeof kid === 'string' ? /[\p{L}\u200e\u200f\u061c]/u.exec(kid) ?? [] : []
    const found = letter ? (isRtl.test(letter) ? 'rtl' : 'ltr') : firstDirection(kidsOf(kid))
    if (found) return found
  }
  return
}
/** What `dir="auto"` gives. We do not write "auto", because a browser then looks through a block again for each part that it adds. */
export const directionOf = (kids: Part[]) => firstDirection(kids) ?? 'ltr'

// ---- The most parts of a text

/** The most parts of a text. A browser needs a time for each, and for each turn of direction in a line about as long. */
export const mostParts = 5000
/** A mark brings its source into the list, so it counts for more. */
const markSize = 8
/** How much of a text is there: its parts, its marks, and whether something was left out. */
export type Size = { parts: number; marks: number; isCut: boolean }
const turns = new RegExp(`[${rtl}]+|(?:(?![${rtl}])[\\p{L}\\p{N}])+`, 'gu')

/** The part as far as there is room, or nothing. After the first thing that is left out, everything is. */
export function fit(part: Part, size: Size, line = { side: '' }): Part | undefined {
  if (size.isCut) return
  if (typeof part === 'string') {
    if (!isRtl.test(part) && line.side !== 'rtl') return part
    for (const { 0: word, index } of part.matchAll(turns)) {
      const side = isRtl.test(word) ? 'rtl' : 'ltr'
      if (line.side && side !== line.side && ++size.parts > mostParts) {
        size.isCut = true
        return part.slice(0, index) || undefined
      }
      line.side = side
    }
    return part
  }
  size.parts += part.tag === 'ubc-cite' ? markSize : 1
  if (size.parts > mostParts) {
    size.isCut = true
    return
  }
  if (part.tag === 'ubc-cite') size.marks++
  const kids: Part[] = []
  for (const kid of part.kids) {
    const fits = fit(kid, size, line)
    if (fits) kids.push(fits)
    if (size.isCut) break
  }
  return kids[0] || !part.kids[0] ? { ...part, kids } : undefined
}

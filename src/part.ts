// The tree that the reader makes, and the characters in it.
import type { Passed } from './budget.ts'

export type Part = string | { tag: string; attrs?: Record<string, string> | undefined; kids: Part[] }

/** It always writes `attrs`. Without it, an `attrs` that other code put on every object would count.
 * An element passed the gate of budget.ts when all of its children did. */
export function el(tag: string, kids: Passed[], attrs?: Record<string, string>): Passed
export function el(tag: string, kids?: Part[], attrs?: Record<string, string>): Exclude<Part, string>
export function el(tag: string, kids: Part[] = [], attrs?: Record<string, string>): Part {
  return { tag, attrs, kids }
}

/** The name of an element, and nothing for words. */
export const tagOf = (part: Part | undefined) => (typeof part === 'object' ? part.tag : undefined)
export const kidsOf = (part: Part | undefined) => (typeof part === 'object' ? part.kids : [])
export const wordsOf = (kids: Part[]): string =>
  kids.map((kid) => (typeof kid === 'string' ? kid : wordsOf(kid.kids))).join('')

/** Adds parts. Two texts side by side become one, because a browser that reads HTML makes one of them.
 * It takes a list, and never one argument for each part: a text can make a list that is longer than the most arguments of a function. */
export function push<P extends Part>(kids: P[], parts: P[]): P[] {
  for (const part of parts)
    if (typeof part === 'string' && typeof kids.at(-1) === 'string')
      kids[kids.length - 1] = `${kids.at(-1)}${part}` as P
    else if (part) kids.push(part)
  return kids
}

/** The own values of an object that we do not trust. What other code put on every object does not count, and each value is read once. */
export const ownOf = <T extends object>(data: T | null | undefined): Partial<T> =>
  Object.assign(Object.create(null), data)

/** Characters that nobody can see, by what Unicode says of them: control, direction and invisible ones, and private ones, which have a picture
 * only in a font of their own. `tidy` takes out those that Unicode gave to nobody. Five are left that Unicode calls a letter or a sign, and
 * that have no ink by their own meaning: an empty Braille cell, a place for an object, two empty hieroglyphs and a note with no head. */
const unseen =
  '\\p{Cc}\\p{Cf}\\p{Co}\\p{Zl}\\p{Zp}\\p{Default_Ignorable_Code_Point}\\u2800\\ufffc\\u{13441}\\u{13442}\\u{1d159}'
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
 * nobody sees U+FEFF, so it goes, and the four rare ends of a line become a space. A code that Unicode gave to no character becomes U+FFFD:
 * a font can have an empty picture for it, and Safari took 17 s to look for a font for 99,000 of them.
 */
export const tidy = (text: string) =>
  text
    .replace(/[\ud800-\udfff]|\p{Cn}/gu, '\ufffd')
    .replace(/\r\n?/g, '\n')
    .replace(/[\0\ufeff]/g, '')
    .replace(/[\v\f\u2028\u2029]/g, ' ')

/** The first characters of a text. It never cuts a character in two. */
export const cut = (text: string, most: number) =>
  text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text

const joiner = /^[\u200c\u200d\ufe0f]$/
/** A hidden sign that joins nothing: U+200C or U+200D with no letter or sign on both sides, and U+FE0F with no sign before it. */
const joinsNothing = /(?<![\p{L}\p{M}\p{S}\ufe0f])[\u200c\u200d]|[\u200c\u200d](?![\p{L}\p{M}\p{S}])|(?<!\p{S})\ufe0f/gu

/** Plain words in one line, for a name or a source. With `joins`, the hidden signs that Persian, Hindi and emoji need stay between their letters. */
export function clean(text: string, most: number, end = '', joins = false): string {
  // A small multiple is enough: only spaces and hidden characters go.
  const start = cut(text, most * 4)
  const seen = tidy(start)
    .replace(/\s+/g, ' ')
    .replace(hidden, (each) => (joins && joiner.test(each) ? each : ''))
    .replace(joinsNothing, '')
  const words = limitAccents(seen).replace(/ +/g, ' ').trim()
  return words.length > most || start !== text ? cut(words, most).trim() + end : words
}

// ---- Words as they show

/** What was last seen in a paragraph. `isApart` says that a space that a person sees stands after the last letter.
 * `run` is the length of the row since the last place where it can break, `tail` is what stands there, and `kind` is its writing. `isWhole` says
 * that a plain row must stay in one piece, for maths. `row` is the length of the line until now, and `isPlain` says that it has only plain (ASCII) letters. The counts go on from one element to the next, or `~~` could start each of them again. */
type Seen = {
  breaks: number
  spaces: number
  isApart: boolean
  accents: number
  run: number
  tail: string
  kind: Kind | undefined
  isWhole: boolean
  row: number
  isPlain: boolean
}

/** Spaces and hidden characters, or accents, or all other characters. */
const pieces = new RegExp(
  `(?:(?!\\p{M})[\\s${unseen}])+|[\\p{M}${accentLetters}]+|(?:(?!\\p{M})[^\\s${unseen}${accentLetters}])+`,
  'gu',
)
const isAccent = new RegExp(`^[\\p{M}${accentLetters}]`, 'u')
const isSpace = new RegExp(`^[\\s${unseen}]`, 'u')
/** Chinese and Japanese letters and their marks. A line can break after nearly each, so a long row of them is no work for a browser. */
export const noSpaces =
  /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\uff01-\uff60]/u
/** Languages that write spaces only between phrases. A browser knows their words, so we put a break only in a very long row. */
const phrases = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u
/** The writing of a row: only plain (ASCII) characters, only one of the two above, or anything else. */
type Kind = 'plain' | 'phrases' | 'noSpaces' | 'mixed'
const kindOf = (letter: string): Kind =>
  letter <= '\x7f' ? 'plain' : phrases.test(letter) ? 'phrases' : noSpaces.test(letter) ? 'noSpaces' : 'mixed'
/** A letter that a line can start with. */
const startsLine = /[\p{L}\p{N}\p{S}]/u
/** A space that a line can break at. */
const breaks = /[^\S\u00a0\u2007\u202f]|\u200b/
const flag = /^[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f}/u

const mostSpaces = 4
/** Accents on one letter, in characters. A few rare accents take two. */
const mostAccents = 8
/**
 * The most characters in a row with no place to break, whatever they are. Safari has another, much slower way for more than 64: a Thai letter with
 * a sign before each took 6 ms with rows of 64, and 3 s with rows of 100. Chromium took 10 s for 200,000 quotation marks in one row.
 * A row of only one of these is quick, and a break would stand inside a word. A formula or a molecule with no space must stay whole.
 */
const mostRun = 64
const longRuns = { phrases: 200, noSpaces: 1000, plain: 1000 }
/** So many characters before the end, a row breaks at a good place, and then between any two signs that a person sees. After the last letter,
 * there is still room for its accents. Not earlier than that: Firefox needs longer when there are more breaks. */
const good = 18
const any = 13
/** The longest line. Chromium took 2.5 s for one line of 200,000 Arabic letters with spaces, and 0.3 s when a new line begins after each 20,000.
 * Code in a block takes twice as long, so there it is half. */
const mostRow = 20_000

/**
 * Words with the characters out that do harm on the screen. Characters that turn a line round could make an address look like another one.
 * A letter has at most eight accents, or a pile of them covers the lines above. A gap has at most four spaces of any kind, but in a block,
 * which has a box, it stays. A line can break in a row of more than 64 characters, because a very long one takes a browser very
 * long. Copying the words gives them without the breaks. A line of more than 20,000 characters goes on in a new line at
 * its next space, but not in a block when all of it is plain. Only what is kept starts a count again.
 */
function show(text: string, seen: Seen, isBlock: boolean, isBeforeAddress = false): Part[] {
  const done: Part[] = []
  let last = ''
  text = text.replace(/[\u202a-\u202e\u2066-\u2069\ufffc]/g, '')
  for (const { 0: found, index } of text.matchAll(pieces)) {
    let piece = found
    if (isAccent.test(piece)) {
      const room = Math.max(0, mostAccents - seen.accents)
      seen.accents += piece.length
      piece = cut(piece, room)
      seen.isPlain = false
      if (piece) seen.kind = seen.kind === kindOf(piece[0]!) ? seen.kind : 'mixed'
      seen.tail += piece
      seen.run += piece.length
      seen.row += piece.length
    } else if (isSpace.test(piece)) {
      // The hidden signs after a black flag make it the flag of a country. All others of their kind are words that only a machine reads.
      const country = last.endsWith('\u{1f3f4}') ? (flag.exec(piece)?.[0] ?? '') : ''
      const rest = piece.slice(country.length).replace(/[\u{e0000}-\u{e007f}]/gu, '')
      const spaces = rest.replace(/\S/gu, '')
      // One space that a person sees always stays. Without it, the words on both sides would read as one.
      const room = isBlock ? rest.length : Math.max(spaces && !seen.isApart ? 1 : 0, mostSpaces - seen.spaces)
      const kept = rest.length <= room ? rest : (spaces || rest).slice(0, room)
      seen.spaces += rest.length
      seen.isApart ||= spaces !== '' && kept !== ''
      if (spaces && kept) seen.accents = 0
      piece = country + kept
      // In a block, a new line of its own starts the count again.
      const end = isBlock ? kept.lastIndexOf('\n') : -1
      if (end >= 0) Object.assign(seen, { row: kept.length - end - 1, isPlain: true })
      // Our address after a link stays beside it, so the space before it is no new line.
      else if (
        seen.row > (isBlock ? mostRow / 2 : mostRow) &&
        breaks.test(kept) &&
        !(isBlock && seen.isPlain) &&
        !(isBeforeAddress && index + found.length === text.length)
      ) {
        push(done, [country, el('br')])
        Object.assign(seen, { breaks: 1, row: 0, isPlain: true, run: 0, tail: '', kind: undefined })
        piece = ''
      } else seen.row += piece.length
      // Only a space that a line can break at ends the row. All others, such as U+00A0, are a part of it, and in a block they have no other limit.
      for (const [part] of piece.matchAll(
        /[^\S\u00a0\u2007\u202f]+|\u200b+|(?:(?!\u200b)[\S\u00a0\u2007\u202f]){1,32}/gu,
      )) {
        // 32 signs are at most 64 characters
        if (breaks.test(part)) Object.assign(seen, { run: 0, tail: '', kind: undefined })
        else {
          if (seen.run && seen.run + part.length > mostRun) {
            push(done, [el('wbr')])
            Object.assign(seen, { run: 0, tail: '' })
          }
          Object.assign(seen, { run: seen.run + part.length, tail: seen.tail + part, kind: 'mixed' })
        }
        push(done, [part])
      }
      last = piece || last
      continue
    } else {
      Object.assign(seen, { breaks: 0, spaces: 0, isApart: false, accents: 0 })
      seen.row += piece.length
      piece = breakWord(piece, seen, done)
    }
    last = piece || last
    push(done, [piece])
  }
  return done
}

const signs = globalThis.Intl?.Segmenter && new Intl.Segmenter('en', { granularity: 'grapheme' })
/** Whether a new sign starts with this letter, for a person: not the second half of a flag, a colour of skin, or a part of a Korean syllable. */
const startsSign = (before: string, letter: string) =>
  signs ? [...signs.segment(before + letter)].at(-1)!.segment === letter : !/(?:\u200d|\p{RI})$/u.test(before)
/** The best place is not after one of these: Indian letters can be one sign there, and the browsers do not agree on which. And an opening
 * bracket stays with its word. */
const canJoin = /[\p{Mn}\u200c\u200d\p{Ps}\p{Pi}]$/u

/** Puts places to break in a very long row. It puts all but the last piece in `done`, and gives that one back. */
function breakWord(word: string, seen: Seen, done: Part[]): string {
  const isAscii = /^[\x00-\x7f]*$/.test(word)
  seen.isPlain &&= isAscii
  // Nearly all words are short.
  if (isAscii && seen.run + word.length <= mostRun - good) {
    Object.assign(seen, {
      run: seen.run + word.length,
      tail: seen.tail + word,
      kind: (seen.kind ?? 'plain') === 'plain' ? 'plain' : 'mixed',
    })
    return word
  }
  let rest = ''
  for (const letter of word) {
    const kind = kindOf(letter)
    const now = (seen.kind ?? kind) === kind ? kind : 'mixed'
    const most = now === 'mixed' || (now === 'plain' && !seen.isWhole) ? mostRun : longRuns[now]
    /** How many characters have room after this one, without its accents. */
    const room = most - mostAccents - seen.run - letter.length
    // In plain words, a good place is after a sign, such as the / of an address.
    const isGood = () =>
      letter > '\x7f'
        ? startsLine.test(letter) && !canJoin.test(seen.tail)
        : /[^A-Za-z0-9]$/.test(seen.tail) && /[A-Za-z0-9]/.test(letter)
    if (
      seen.run &&
      room < good - mostAccents &&
      (room < 0 || ((room < any - mostAccents || isGood()) && startsSign(seen.tail, letter)))
    ) {
      push(done, [rest, el('wbr')])
      rest = ''
      Object.assign(seen, { run: 0, tail: '', kind })
    } else seen.kind = now
    rest += letter
    seen.run += letter.length
    seen.tail = seen.tail.length < 200 ? seen.tail + letter : letter
  }
  return rest
}

export const nothingSeen = (): Seen => ({
  breaks: 2,
  spaces: 0,
  isApart: false,
  accents: 0,
  run: 0,
  tail: '',
  kind: undefined,
  isWhole: false,
  row: 0,
  isPlain: true,
})

/** Words of one line, with at most eight accents on a letter. */
const limitAccents = (text: string) => wordsOf(show(text, nothingSeen(), true))
/** A block of code. */
export const showCode = (text: string) => show(text, nothingSeen(), true)
/** The source of maths or of a drawing, or nothing. Such an element holds one text, so a source with a very long word in it is code. */
export function sourceOf(text: string, isBlock: boolean): string | undefined {
  const parts = show(text, { ...nothingSeen(), isWhole: true }, isBlock)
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
    else if (typeof kid === 'string') push(done, show(kid, seen, false, tagOf(kids[n + 1]) === 'small'))
    else if (kid.tag === 'br') {
      if (++seen.breaks > 2) continue
      done.push(kid)
      Object.assign(seen, { accents: 0, run: 0, tail: '', kind: undefined, row: 0, isPlain: true })
    } else if (kid.tag === 'ubc-formula' || kid.tag === 'ubc-cite') {
      const size = wordsOf(kid.kids).length
      // Nothing can break inside it, so it counts as a part of the row that it stands in, and only a real place to break starts the count again.
      if (seen.run && seen.run + size > mostRun) {
        done.push(el('wbr'))
        seen.run = 0
      }
      done.push(kid)
      // A long one at the start of a row leaves room for a comma after it.
      const run = seen.run ? seen.run + size : Math.min(size, mostRun - good)
      // An accent after it has no letter, and could go on the last one inside it.
      Object.assign(seen, nothingSeen(), {
        breaks: 0,
        accents: mostAccents,
        row: seen.row + size,
        run,
        kind: 'mixed',
        isPlain: false,
      })
    } else {
      const inside = finish(kid.kids, instead, seen)
      if (inside[0]) done.push({ ...kid, kids: inside })
    }
  }
  return done
}

// ---- Direction

export const rtl = '\\u0590-\\u08ff\\u200f\\ufb1d-\\ufdff\\ufe70-\\ufeff\\u{10800}-\\u{10fff}\\u{1e800}-\\u{1efff}'
export const isRtl = new RegExp(`[${rtl}]`, 'u')
/** A letter that a person sees. A hidden sign of direction decides nothing: nobody would know why the line turned round. */
const letterWithInk = new RegExp(`(?![${unseen}])\\p{L}`, 'u')
/** The direction of the first letter with ink, or nothing. An address does not count: it always goes from left to right. */
function firstDirection(kids: Part[]): string | undefined {
  for (const kid of kids) {
    if (typeof kid === 'object' && /^(a|small)$/.test(kid.tag) && kid.attrs && Object.hasOwn(kid.attrs, 'dir')) continue
    const [letter] = typeof kid === 'string' ? (letterWithInk.exec(kid) ?? []) : []
    const found = letter ? (isRtl.test(letter) ? 'rtl' : 'ltr') : firstDirection(kidsOf(kid))
    if (found) return found
  }
  return
}
/** Nearly what `dir="auto"` gives. We do not write "auto", because a browser then looks through a block again for each part that it adds. */
export const directionOf = (kids: Part[]) => firstDirection(kids) ?? 'ltr'

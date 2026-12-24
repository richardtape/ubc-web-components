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

/** Characters that nobody can see, by what Unicode says of them: control, direction and invisible ones, and private ones, which have a picture
 * only in a font of their own. `tidy` takes out those that Unicode gave to nobody. Five are left that Unicode calls a letter or a sign, and
 * that have no ink by their own meaning: an empty Braille cell, a place for an object, two empty hieroglyphs and a note with no head. */
const unseen = '\\p{Cc}\\p{Cf}\\p{Co}\\p{Zl}\\p{Zp}\\p{Default_Ignorable_Code_Point}\\u2800\\ufffc\\u{13441}\\u{13442}\\u{1d159}'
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
  text.replace(/[\ud800-\udfff]|\p{Cn}/gu, '\ufffd').replace(/\r\n?/g, '\n').replace(/[\0\ufeff]/g, '').replace(/[\v\f\u2028\u2029]/g, ' ')

/** The first characters of a text. It never cuts a character in two. */
export const cut = (text: string, most: number) => (text.length > most ? text.slice(0, most).replace(/[\ud800-\udbff]$/, '') : text)

/** The most different signs of a text, without the plain letters. A letter with other accents is another sign. A browser looks for a font for
 * each new one, in one stop. A Chinese novel of 200,000 characters has 3,500. */
const mostDifferent = 4000
/** The signs that a text had until now, and its last one, which can still get an accent. */
export type Signs = { seen: Set<string>; last: string }
export const noSigns = (): Signs => ({ seen: new Set(), last: '' })
/** The text before the character that makes one sign too many. */
export function cutDifferent(text: string, signs: Signs): string {
  let at = 0
  for (const letter of text) {
    // A pile of accents is cut later, so it need not be a new sign each time.
    if (!/\p{M}/u.test(letter)) signs.last = letter
    else if (signs.last.length < 20) signs.last += letter
    if (letter > '\x7f' && letter !== '\ufffd' && !signs.seen.has(signs.last)) {
      if (signs.seen.size >= mostDifferent) return text.slice(0, at)
      signs.seen.add(signs.last)
    }
    at += letter.length
  }
  return text
}

/** A text that was cut, without the word at its end: half of an address is another address. A longer row of letters is no address. */
export function withoutLastWord(text: string): string {
  let size = text.length
  while (size && /\S/.test(text[size - 1]!) && text.length - size <= 2000) size--
  return text.length - size > 2000 ? text : text.slice(0, size)
}

const joiner = /^[\u200c\u200d\ufe0f]$/
/** A hidden sign that joins nothing: U+200C or U+200D with no letter or sign on both sides, and U+FE0F with no sign before it. */
const joinsNothing = /(?<![\p{L}\p{M}\p{S}\ufe0f])[\u200c\u200d]|[\u200c\u200d](?![\p{L}\p{M}\p{S}])|(?<!\p{S})\ufe0f/gu

/** Plain words in one line, for a name or a source. With `joins`, the hidden signs that Persian, Hindi and emoji need stay between their letters. */
export function clean(text: string, most: number, end = '', joins = false): string {
  const seen = tidy(text).replace(/\s+/g, ' ').replace(hidden, (each) => (joins && joiner.test(each) ? each : '')).replace(joinsNothing, '')
  const words = limitAccents(seen).replace(/ +/g, ' ').trim()
  return words.length > most ? cut(words, most).trim() + end : words
}

// ---- Words as they show

/** What was last seen in a paragraph. `isApart` says that a space that a person sees stands after the last letter.
 * `tail` is what stands after the last place where the word could break. `row` is the length of the line until now, and `isPlain` says that it has only plain (ASCII) letters. The counts go on from one element to the next, or `~~` could start each of them again. */
type Seen = { breaks: number; spaces: number; isApart: boolean; accents: number; letters: number; noSpaces: number; run: number; isPlainWord: boolean; tail: string; row: number; isPlain: boolean }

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
/** How many letters more we wait for a good place to break, and then for the end of a sign. No real sign is as long as that. Without an end,
 * a hidden letter after each letter would take every break away. */
const mostWait = 10
const mostSign = 40
/** The most characters with no place to break, whatever they are. A browser tries again from the start of such a row for each line: 200,000
 * quotation marks took Chromium 10 s. Longer than any formula or molecule that a person writes with no space, because those must stay whole. */
const mostRun = 1000
/** Only these need no place to break: a word of them takes no time. A sign such as `"` or `/` has its own rule for the end of a line. */
const isPlainWord = /^[A-Za-z0-9]*$/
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
function show(text: string, seen: Seen, isBlock: boolean, isBeforeAddress = false): Part[] {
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
      seen.tail += piece
      seen.letters += piece.length
      Object.assign(seen, { run: seen.run + piece.length, isPlainWord: false })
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
      piece = country + kept
      Object.assign(seen, breaks.test(kept) ? { letters: 0, run: 0, isPlainWord: true, tail: '' }
        : { letters: seen.letters + kept.length, run: seen.run + piece.length, isPlainWord: seen.isPlainWord && !piece, tail: seen.tail + piece })
      // In a block, a new line of its own starts the count again.
      const end = isBlock ? kept.lastIndexOf('\n') : -1
      if (end >= 0) Object.assign(seen, { row: kept.length - end - 1, isPlain: true })
      // Our address after a link stays beside it, so the space before it is no new line.
      else if (seen.row > (isBlock ? mostRow / 2 : mostRow) && breaks.test(kept) && !(isBlock && seen.isPlain) && !(isBeforeAddress && index + found.length === text.length)) {
        push(done, [country, el('br')])
        Object.assign(seen, { breaks: 1, row: 0, isPlain: true })
        piece = ''
      } else seen.row += piece.length
      // In a block, spaces have no limit, and not all of them can break.
      while (piece.length > mostRun) {
        push(done, [piece.slice(0, mostRun), el('wbr')])
        piece = piece.slice(mostRun)
        seen.run = piece.length
      }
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
/** The best place is not after one of these: Indian letters can be one sign there, and the browsers do not agree on which. */
const canJoin = /[\p{Mn}\u200c\u200d]$/u

/** Puts places to break in a very long word. It puts all but the last piece in `done`, and gives that one back.
 * There are two counts. After 60 letters, a break comes at the next good place in the writing of a language that needs one, and Chinese and
 * Japanese letters start this count again. After 1,000 characters, one comes between any two signs, whatever they are: only a word of
 * nothing but A to Z and digits has none. */
function breakWord(word: string, seen: Seen, done: Part[]): string {
  if (/^[\x00-\x7f]*$/.test(word)) seen.noSpaces = 0
  else seen.isPlain = false
  if (seen.isPlainWord && isPlainWord.test(word) || seen.noSpaces === 0 && seen.run + word.length <= mostRun && /^[\x00-\x7f]*$/.test(word)) {
    Object.assign(seen, { letters: seen.letters + word.length, run: seen.run + word.length, tail: word.at(-1), isPlainWord: seen.isPlainWord && isPlainWord.test(word) })
    return word
  }
  let rest = ''
  for (const letter of word) {
    seen.isPlainWord &&= isPlainWord.test(letter)
    seen.noSpaces = noSpaces.test(letter) ? seen.noSpaces + 1 : 0
    if (seen.noSpaces > 20) seen.letters = 0
    const tooMany = ++seen.letters - (phrases.test(letter) ? 200 : mostLetters)
    const over = ++seen.run - mostRun
    const isGood = letter > '\x7f' && tooMany > 0 && (tooMany > mostWait || startsLine.test(letter) && !canJoin.test(seen.tail))
    if ((isGood || over > 0 && !seen.isPlainWord) && (tooMany > mostSign && letter > '\x7f' || over > mostSign || startsSign(seen.tail, letter))) {
      push(done, [rest, el('wbr')])
      rest = ''
      Object.assign(seen, { letters: 1, run: 1, tail: '', isPlainWord: isPlainWord.test(letter) })
    }
    rest += letter
    seen.tail = seen.tail.length < 200 ? seen.tail + letter : letter
  }
  return rest
}

const nothingSeen = (): Seen => ({ breaks: 2, spaces: 0, isApart: false, accents: 0, letters: 0, noSpaces: 0, run: 0, isPlainWord: true, tail: '', row: 0, isPlain: true })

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
    else if (typeof kid === 'string') push(done, show(kid, seen, false, tagOf(kids[n + 1]) === 'small'))
    else if (kid.tag === 'br') {
      if (++seen.breaks > 2) continue
      done.push(kid)
      Object.assign(seen, { accents: 0, letters: 0, run: 0, isPlainWord: true, tail: '', row: 0, isPlain: true })
    } else if (kid.tag === 'ubc-formula' || kid.tag === 'ubc-cite') {
      const size = wordsOf(kid.kids).length
      // Nothing can break inside it, so it counts as a part of the word that it stands in.
      if (seen.run && seen.run + size > mostRun) {
        done.push(el('wbr'))
        seen.run = 0
      }
      done.push(kid)
      // An accent after it has no letter, and could go on the last one inside it.
      Object.assign(seen, nothingSeen(), { breaks: 0, accents: mostAccents, row: seen.row + size, run: seen.run + size, isPlainWord: false, isPlain: false })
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
/** A letter that a person sees. A hidden sign of direction decides nothing: nobody would know why the line turned round. */
const letterWithInk = new RegExp(`(?![${unseen}])\\p{L}`, 'u')
/** The direction of the first letter with ink, or nothing. An address does not count: it always goes from left to right. */
function firstDirection(kids: Part[]): string | undefined {
  for (const kid of kids) {
    if (typeof kid === 'object' && /^(a|small)$/.test(kid.tag) && kid.attrs && Object.hasOwn(kid.attrs, 'dir')) continue
    const [letter] = typeof kid === 'string' ? letterWithInk.exec(kid) ?? [] : []
    const found = letter ? (isRtl.test(letter) ? 'rtl' : 'ltr') : firstDirection(kidsOf(kid))
    if (found) return found
  }
  return
}
/** Nearly what `dir="auto"` gives. We do not write "auto", because a browser then looks through a block again for each part that it adds. */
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
    if (size.isCut) break
  }
  if (size.isCut && isOneThing.test(part.tag)) return
  if (part.tag === 'ubc-cite') size.marks++
  return kids[0] || !part.kids[0] ? { ...part, kids } : undefined
}

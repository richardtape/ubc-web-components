// The one gate for the words of a message. Each limit on its size is here, and the text and its sources spend one budget.
// Nothing reaches a page around it: only this file makes a `Passed`, and the functions that write HTML or nodes take nothing else.
import { cut, el, finish, isRtl, kidsOf, nothingSeen, push, rtl, tidy, type Part } from './part.ts'

declare const passed: unique symbol
/** A part whose words are counted, or are ours. `el` makes one from others. */
export type Passed = Part & { readonly [passed]: true }

/** The most characters of a message, with its sources: about 8,000 words of English. A text can be long to stop a page or a server. */
export const longest = 50_000

/** What a message used until now. */
export type Budget = { characters: number; signs: Signs; size: Size }

/** The most different signs of a message, without the plain letters. A letter with other accents is another sign. A browser looks for a font for
 * each new one, in one stop. The first 50,000 characters of a Chinese novel have 2,500. */
const mostDifferent = 4000
/** The signs that a text had until now, and its last one, which can still get an accent. */
type Signs = { seen: Set<string>; last: string }
const noSigns = (): Signs => ({ seen: new Set(), last: '' })
/** The text before the character that makes one sign too many. */
function cutDifferent(text: string, signs: Signs): string {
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

/** A text that was cut, without the word at its end: half of an address is another address. When that word is very long, only an address that
 * goes to its end is left out, because an address can also start after a sign such as a quotation mark. */
function withoutLastWord(text: string): string {
  let size = text.length
  while (size && /\S/.test(text[size - 1]!) && text.length - size <= 2000) size--
  if (text.length - size <= 2000) return text.slice(0, size)
  // One expression for both steps would read to the end again from each address.
  let start = text.length
  while (start && !/[\s<>"`*[\]]/.test(text[start - 1]!)) start--
  const at = text.slice(start).search(/https?:\/\//i)
  return at < 0 ? text : text.slice(0, start + at)
}

/**
 * The characters of a text, whole or in pieces. The server and the page both read a text through this, so both end it at the same character.
 */
export class Intake {
  /** How many characters came. */
  characters = 0
  signs = noSigns()
  /** The text was too long, so nothing more is read. */
  isCut = false
  /** Half of a two-part character, or of the end of a line. It counts already. */
  half = ''

  /** Adds words to a text, and gives the text. */
  add(text: string, words: string): string {
    if (this.isCut) return text
    const all = this.half + cut(words, longest - this.characters)
    this.characters += words.length
    const size = all.length - (/[\r\ud800-\udbff]$/.test(all) ? 1 : 0)
    const now = tidy(all.slice(0, size))
    const kept = cutDifferent(now, this.signs)
    this.half = all.slice(size)
    this.isCut = this.characters > longest || kept.length < now.length
    if (!this.isCut) return text + kept
    // This is the end of what we read. The other half of the last character is past it, and the last word is not whole.
    const end = this.half === '\r' && kept.length === now.length ? '\n' : ''
    this.half = ''
    return withoutLastWord(text + kept + end)
  }

  /** What is left for the sources of this text, and nothing when it was cut. A copy, because more text can come. */
  rest(size: Size): Budget {
    return { characters: this.isCut || size.isCut ? longest : this.characters, signs: { seen: new Set(this.signs.seen), last: '' }, size: { ...size } }
  }
}

/**
 * The words of a source, whole, or nothing when there is no room for them. They get places to break, with room for our marks around them. With `canCut`, for a title, they end with
 * "…" where the budget ends, and then it is full.
 */
export function admit(words: string, budget: Budget, canCut = false): Passed[] | undefined {
  const { signs } = budget
  const room = longest - budget.characters
  if (!words || !canCut && words.length > room) return
  const count = signs.seen.size
  signs.last = ''
  const size = { ...budget.size }
  const start = cutDifferent(cut(words, room), signs)
  const isCut = start !== words
  const kids = isCut && !canCut ? [] : kidsOf(fit(el('p', finish([start], undefined, { ...nothingSeen(), run: 3 })), size)) as Passed[]
  if (!kids[0] || (isCut || size.isCut) && !canCut) {
    // They are not there, so they count for nothing.
    if (signs.seen.size > count) for (const sign of [...signs.seen].slice(count)) signs.seen.delete(sign)
    return
  }
  if (isCut || size.isCut) push(kids, [ours('…')])
  budget.characters = isCut || size.isCut ? longest : budget.characters + words.length
  budget.size = size
  return kids
}

type Sentence = 'This text is too long to show whole.' | 'The rest of the list is left out, because it is too long.'
  | 'The AI named this source. Nobody has checked it.' | 'This quotation is in the source. Check that it supports the sentence.'
  | 'From this app\'s own sources. We have not checked that it says this.' | 'From this app\'s own sources. There is no room for the quotation.'
  | `Source not found. The AI named "${string}".`
type Label = '…' | ' ' | ' “' | '“' | '”' | '(' | ')' | 'Sources' | 'Notes' | 'By' | 'Page' | 'Back' | '(opens in a new tab)'
/** Words of ours. There are no others, so nobody can give the words of a writer here by mistake. */
export const ours = (words: Sentence | Label): Passed => words as Part as Passed

// ---- Parts, and turns of direction

/** The most parts of a text. A browser needs a time for each. It needs about as long for each turn of direction in a line, and
 * longer when one line has many: they count for more and more. */
const mostParts = 5000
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

/** Half a flag, or a colour of skin with no emoji before it. Chromium looks for a font for each of them again, 0.3 ms each. Whole ones are quick. */
const broken = /\p{RI}{2}|\p{Emoji_Modifier_Base}\p{EMod}|([\p{RI}\p{EMod}])/gu
/** So about 1,700 of them have room. */
const brokenSize = 3

/** A block with lines of its own. */
const isBlockTag = /^(p|h\d|li|t[hd]|pre|blockquote|div)$/
/** What is there whole or not at all. Half of an address, of maths or of a mark is wrong, and not only short. */
const isOneThing = /^(a|bdi|ubc-.*)$/

/** The part as far as there is room, or nothing. After the first thing that is left out, everything is. */
export const fit = (part: Part, size: Size) => fitIn(part, size, { side: '', turns: 0 }) as Passed | undefined

function fitIn(part: Part, size: Size, line: Line): Part | undefined {
  if (size.isCut) return
  if (typeof part === 'string') {
    if (/[\p{RI}\p{EMod}]/u.test(part)) for (const { 1: half, index } of part.matchAll(broken)) if (half && !count(size, brokenSize)) return part.slice(0, index) || undefined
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
  const { marks } = size
  if (!count(size, part.tag === 'ubc-cite' ? markSize : 1)) return
  if (part.tag === 'br') Object.assign(line, { side: '', turns: 0 })
  if (isBlockTag.test(part.tag)) line = { side: '', turns: 0 }
  const kids: Part[] = []
  for (const kid of part.kids) {
    const fits = fitIn(kid, size, line)
    if (fits) kids.push(fits)
    if (size.isCut) break
  }
  if (size.isCut && isOneThing.test(part.tag) || !kids[0] && part.kids[0]) {
    size.marks = marks // what is left out has no mark in it
    return
  }
  if (part.tag === 'ubc-cite') size.marks++
  return { ...part, kids }
}

// The one gate for the words of a message. Each limit on its size is here, and the text and its sources spend one budget.
// Nothing reaches a page around it: only this file makes a `Passed`, and the functions that write HTML or nodes take nothing else.
import { cut, el, finish, isRtl, kidsOf, noSpaces, nothingSeen, push, rtl, tidy, type Part } from './part.ts'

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
/** Takes back all signs after the first `count`. A set keeps their order. */
function keepSigns(seen: Set<string>, count: number): void {
  if (seen.size > count) for (const sign of [...seen].slice(count)) seen.delete(sign)
}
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
 * "…" where the budget ends, and then it is full. An address after a title is `small`.
 */
export function admit(words: string, budget: Budget, canCut = false, tag = 'p'): Passed[] | undefined {
  const { signs } = budget
  const room = longest - budget.characters
  if (!words || !canCut && words.length > room) return
  const count = signs.seen.size
  signs.last = ''
  const size = { ...budget.size }
  const start = cutDifferent(cut(words, room), signs)
  const isCut = start !== words
  // The list has letters of its own size, so a sign of the text counts again in it.
  const kids = isCut && !canCut ? [] : kidsOf(fit(el(tag, finish([start], undefined, { ...nothingSeen(), run: 3 })), size, 'list')) as Passed[]
  if (!kids[0] || (isCut || size.isCut) && !canCut) {
    // They are not there, so they count for nothing.
    keepSigns(signs.seen, count)
    keepSigns(size.seen, budget.size.styled)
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

/** The most parts of a text. It is one sum for all that takes a browser time, so a text that has a little of everything is not slower than one
 * that is full of one thing. A part of 1 stands for at most 0.5 ms in the slowest browser. An element is 1. So is a turn of direction in a line,
 * and more when one line has many: they count for more and more. */
const mostParts = 5000
/** A mark brings its source into the list, so it counts for more. */
const markSize = 8
/** How much of a text is there: its parts, its marks, its signs in each style, and whether something was left out. A copy has the same `seen`,
 * and `styled` says how many of them are its own. */
export type Size = { parts: number; marks: number; styled: number; seen: Set<string>; isCut: boolean }
export const noSize = (): Size => ({ parts: 0, marks: 0, styled: 0, seen: new Set(), isCut: false })
/** A copy to go on from. What was read after it is not there any more. */
export function sizeAgain(size: Size): Size {
  keepSigns(size.seen, size.styled)
  return { ...size }
}
type Line = { side: string; turns: number }
const turns = new RegExp(`\n|[${rtl}]+|(?:(?![${rtl}])[\\p{L}\\p{N}])+`, 'gu')

/** Counts one part, or nothing when there is no room. */
function count(size: Size, parts = 1): boolean {
  size.isCut ||= (size.parts += parts) > mostParts
  return !size.isCut
}
/** What costs something in some words: where it is, and its price. */
type Costs = [at: number, price: number][]

/** Half a flag, or a colour of skin with no emoji before it. Chromium looks for a font for each of them again, 0.3 ms each. Whole ones are quick. */
const broken = /\p{RI}{2}|\p{Emoji_Modifier_Base}\p{EMod}|([\p{RI}\p{EMod}])/gu
/** So about 1,700 of them have room. */
const brokenSize = 3

/** A sign costs something in each new style, because Safari looks for its font again. Chinese and Japanese letters with no accent are quick, and
 * an ordinary long text has very many. */
const signSize = 0.5
const quickSize = 0.125
/** What an accent costs each time when the font of its letter does not have it. Safari looks for a font for each of them again, also when the same
 * pair stood there before: up to 1.9 ms in a heading, and 4 ms with turns of direction and many other fonts beside it. */
const strangeSize = 8
/** Letters that take any accent in no time, but for the ones below. */
const takesAll = /^[\x00-\x7f\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u
/** Signs that choose a picture. */
const picture = /[\ufe00-\ufe0f]/
/** Accents that belong to no writing, or are so new that the fonts do not have them. */
const inNoFont = /[\u20d0-\u20ff\u302a-\u302f\ufe20-\ufe2f\u09fe\u0afa-\u0aff\u0b55\u0c04\u0c3c\u0cf3\u0d00\u0d01\u0d3b\u0d3c\u0d81]/
/** The part of Unicode that a letter or an accent is in: one for Arabic, and for most other writings one of 128 or of 256 places. */
function blockOf(letter: string): number {
  const at = letter.codePointAt(0)!
  if (at >= 0x3000 && at < 0x3040) return 1 // the marks 、 and 。 are no Japanese letters
  return at >= 0x600 && at < 0x700 || at >= 0x880 && at < 0x900 ? 0 : at >= 0x700 && at < 0xe00 ? -(at >> 7) : at >> 8
}
/** An accent of another writing than its letter, such as U+0301 on a Chinese letter, or one that no font has. No language needs many. */
const isStrange = (letter: string, accent: string) =>
  inNoFont.test(accent) || !takesAll.test(letter) && !picture.test(accent) && blockOf(letter) !== blockOf(accent)

/** The signs that need a font. */
function signsIn(text: string, seen: Set<string>, style: string): Costs {
  const costs: Costs = []
  let at = 0
  let last = ''
  for (const letter of text) {
    const isAccent = /\p{M}/u.test(letter)
    last = isAccent ? last + letter : letter
    if (letter > '\x7f') {
      const sign = style + last
      if (isAccent && isStrange(last, letter)) costs.push([at, strangeSize])
      else if (!seen.has(sign)) costs.push([at, !isAccent && noSpaces.test(letter) ? quickSize : signSize])
      seen.add(sign)
    }
    at += letter.length
  }
  return costs
}

/** A block with lines of its own. */
const isBlockTag = /^(p|h\d|li|t[hd]|pre|blockquote|div)$/
/** What is there whole or not at all. Half of an address, of maths or of a mark is wrong, and not only short. */
const isOneThing = /^(a|bdi|ubc-.*)$/

/** What changes the font: weight, slant, size, the code font, or numbers of one width in a table. Safari looks for the font of a sign again in
 * each: 4,000 signs in twelve styles took 8 s. */
const isStyle = /^(strong|em|code|h\d|t[hd]|small|ubc-.*)$/

/** The turns of direction. `line` goes on from one text to the next. */
function turnsIn(text: string, line: Line): Costs {
  const costs: Costs = []
  if (!isRtl.test(text) && line.side !== 'rtl') {
    // There is no turn here. But the next part can turn from what this one ends with.
    const end = text.lastIndexOf('\n')
    if (end >= 0) Object.assign(line, { side: '', turns: 0 })
    if (/[\p{L}\p{N}]/u.test(text.slice(end + 1))) line.side = 'ltr'
    return costs
  }
  for (const { 0: word, index } of text.matchAll(turns)) {
    const side = word === '\n' ? '' : isRtl.test(word) ? 'rtl' : 'ltr'
    if (!side) line.turns = 0
    else if (line.side && side !== line.side) costs.push([index, 1 + Math.floor(line.turns++ / 50)])
    line.side = side
  }
  return costs
}
const brokenIn = (text: string): Costs =>
  /[\p{RI}\p{EMod}]/u.test(text) ? [...text.matchAll(broken)].flatMap(({ 1: half, index }): Costs => (half ? [[index, brokenSize]] : [])) : []

/** The part as far as there is room, or nothing. After the first thing that is left out, everything is. */
export const fit = (part: Part, size: Size, style = '') => fitIn(part, size, { side: '', turns: 0 }, style) as Passed | undefined

function fitIn(part: Part, size: Size, line: Line, style: string): Part | undefined {
  if (size.isCut) return
  if (typeof part === 'string') {
    const costs = [...turnsIn(part, line), ...brokenIn(part), ...signsIn(part, size.seen, style)].sort(([one], [other]) => one - other)
    size.styled = size.seen.size
    for (const [at, price] of costs) if (!count(size, price)) return part.slice(0, at) || undefined
    return part
  }
  if (isStyle.test(part.tag)) style += part.tag
  const { marks } = size
  if (!count(size, part.tag === 'ubc-cite' ? markSize : 1)) return
  if (part.tag === 'br') Object.assign(line, { side: '', turns: 0 })
  if (isBlockTag.test(part.tag)) line = { side: '', turns: 0 }
  const kids: Part[] = []
  for (const kid of part.kids) {
    const fits = fitIn(kid, size, line, style)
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

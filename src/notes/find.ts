// Finds the words of a note again after the text changed. A note on the wrong words is worse than a lost note.
// So when it is not sure, there is no place.

/** The words of a note, and up to 32 characters on each side. An empty `before` says that the text starts there, and an empty `after` that it ends there. */
export type Anchor = { quote: string; before?: string; after?: string; at?: number }
export type Place = { start: number; end: number }

/** Our own buttons in the text have this attribute. They are no part of the text. */
export const ours = 'data-ubc-note'

// A list of names, not the look: the look can be another one on a phone, and then the places would move.
const block =
  /^(address|article|aside|blockquote|br|caption|center|d[dlt]|details|dialog|div|fieldset|fig(caption|ure)|footer|form|h[1-6r]|header|hgroup|legend|li|main|menu|nav|[ou]l|p|pre|search|section|summary|t(able|body|d|foot|h|head|r))$/
const noWords = /^(script|style|noscript)$/

/**
 * The text of an element, with one space for each gap and between two blocks. It is the text at this moment: read it again after a change.
 * `starts` are the places where a block begins, such as a paragraph.
 * `rangeOf` needs a place with at least one character. `placeOf` takes the part of a Range that is in the element.
 */
export function textOf(root: Element): {
  text: string
  starts: number[]
  rangeOf(start: number, end: number): Range
  placeOf(range: Range): Place | undefined
} {
  let text = ''
  let gap = false
  let isNew = true
  const starts: number[] = []
  // For each character: its text node, and the place just after it. A space stands just after the word before it, and has no width.
  const nodes: Text[] = []
  const ends: number[] = []
  const add = (sign: string, node: Text, end: number) => {
    text += sign
    nodes.push(node)
    ends.push(end)
  }
  const read = (parent: Element) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === 1) {
        const element = node as Element
        if (element.hasAttribute(ours) || noWords.test(element.localName)) continue
        const isBlock = block.test(element.localName)
        gap ||= isBlock
        isNew ||= isBlock
        read(element)
        gap ||= isBlock
        isNew ||= isBlock
      } else if (node.nodeType === 3) {
        const { data } = node as Text
        let last = 0
        for (const { 0: run, index } of data.matchAll(/\S+/g)) {
          if ((gap || index > last) && text) add(' ', nodes.at(-1)!, ends.at(-1)!)
          gap = false
          if (isNew) starts.push(text.length)
          isNew = false
          last = index + run.length
          for (let i = index; i < last; i++) add(data[i]!, node as Text, i + 1)
        }
        gap ||= last < data.length
      }
    }
  }
  read(root)
  const startOf = (i: number) => ends[i]! - (text[i] === ' ' ? 0 : 1)

  return {
    text,
    starts,
    rangeOf(start, end) {
      const range = root.ownerDocument.createRange()
      range.setStart(nodes[start]!, startOf(start))
      range.setEnd(nodes[end - 1]!, ends[end - 1]!)
      return range
    },
    placeOf(range) {
      if (range.startContainer.getRootNode() !== root.getRootNode()) return
      /** The first character that passes. All after it pass too. */
      const first = (passes: (i: number) => boolean) => {
        let low = 0,
          high = text.length
        while (low < high) {
          const middle = (low + high) >> 1
          if (passes(middle)) high = middle
          else low = middle + 1
        }
        return low
      }
      const place = trim(
        text,
        first((i) => range.comparePoint(nodes[i]!, startOf(i)) >= 0),
        first((i) => range.comparePoint(nodes[i]!, ends[i]!) > 0),
      )
      return place.start < place.end ? place : undefined
    },
  }
}

/** The place with no space at its ends. */
function trim(text: string, start: number, end: number): Place {
  while (start < end && /\s/.test(text[start]!)) start++
  while (end > start && /\s/.test(text[end - 1]!)) end--
  return { start, end }
}

/** A gap, or a letter with its accents. The letters of Korean can come in pieces too. */
const signs = /\s+|[\u1100-\u11ff]+|\P{M}\p{M}*|\p{M}+/gu

/** A text with one space for each gap, and each accent written in one way. `from` gives the place in the text as it was. It has no place inside a letter with accents. */
type Same = { text: string; from: (number | undefined)[] }
function same(was: string): Same {
  const from: (number | undefined)[] = []
  let text = ''
  let end = 0
  let gap: number | undefined
  for (const { 0: sign, index } of was.matchAll(signs)) {
    if (/^\s/.test(sign)) {
      gap = index
      continue
    }
    if (gap !== undefined && text) {
      from[text.length] = gap
      text += ' '
    }
    gap = undefined
    from[text.length] = index
    text += sign.length > 32 ? sign : sign.normalize('NFC') // a pile of accents takes minutes
    end = index + sign.length
  }
  from[text.length] = end
  return { text, from }
}
// All the notes of a page are in one text, so it is read once.
let lastText: string | undefined
let last: Same

// Chinese, Japanese, Thai, Lao, Khmer and Burmese have no space between two words, so nobody sees a cut there.
const letter = String.raw`(?![\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Thai}\p{scx=Lao}\p{scx=Khmer}\p{scx=Myanmar}])[\p{L}\p{M}\p{N}]`
const endsInWord = new RegExp(`${letter}$`, 'u')
const startsInWord = new RegExp(`^${letter}`, 'u')
export const isCut = (before: string, after: string) => endsInWord.test(before) && startsInWord.test(after)

/** The whole words of a text. */
let splitter: Intl.Segmenter | undefined
const wordsIn = (text: string) =>
  [...(splitter ??= new Intl.Segmenter(undefined, { granularity: 'word' })).segment(text)]
    .filter((each) => each.isWordLike)
    .map((each) => each.segment)

/**
 * The words that a note has on one side of its quotation, and how many of them still stand there. It counts from the quotation outward, until
 * the first word that differs. The start or the end of the text counts as a word when the note had it. `step`: -1 goes back, and 1 goes on.
 */
function countBeside(
  side: string | null | undefined,
  now: string,
  step: -1 | 1,
  isAtEdge = false,
): { all: number; agree: number } {
  if (side == null) return { all: 0, agree: 0 }
  const known = same(side).text
  const read = (text: string) => (step < 0 ? wordsIn(text).reverse() : wordsIn(text))
  const far = known.length + 64
  const old = read(known)
  const there = read(step < 0 ? now.slice(-far) : now.slice(0, far))
  const hasEdge = isAtEdge || !old.length
  // `anchorFor` can cut the last word, and nobody sees it. A side that is much shorter than 32 was not cut.
  const isLastCut =
    !hasEdge && side.length >= 28 && (step < 0 ? /^[\p{L}\p{M}\p{N}]/u : /[\p{L}\p{M}\p{N}]$/u).test(known)
  let agree = 0
  while (agree < old.length && old[agree] === there[agree]) agree++
  if (agree === old.length) {
    if (isLastCut) agree--
    else if (hasEdge && there.length === agree && now.length <= far) agree++
  }
  return { all: old.length + (hasEdge ? 1 : 0), agree }
}

/** The place of the words in this text, or nothing when they are gone or when it is not sure. White space of each kind is equal. */
export function find(text: string, anchor: Anchor): Place | undefined {
  if (text !== lastText) [lastText, last] = [text, same(text)]
  const { text: all, from } = last
  const quote = same(anchor.quote).text
  if (!quote) return
  // An app can keep "no words" as an empty text. When both are empty, the note says nothing about its sides.
  const hasSides = !!(anchor.before || anchor.after)
  const side = (words: string | null | undefined) => (hasSides && words != null ? same(words).text : undefined)
  const before = side(anchor.before)
  const after = side(anchor.after)

  const places: number[] = []
  for (let i = all.indexOf(quote); i >= 0; i = all.indexOf(quote, i + 1))
    if (from[i] !== undefined && from[i + quote.length] !== undefined) places.push(i)
  const give = (i: number): Place => ({ start: from[i]!, end: from[i + quote.length]! })
  const here = places.find((i) => from[i] === anchor.at)
  if (here !== undefined && !hasSides) return give(here)

  // "heat" is not in "wheat", but a note can be on a part of a word from its start.
  const cutBefore = isCut(anchor.before ?? '', quote)
  const cutAfter = isCut(quote, anchor.after ?? '')
  const fair = places.filter((i) => {
    const end = i + quote.length
    return (
      (cutBefore || !isCut(all.slice(Math.max(0, i - 2), i), quote)) &&
      (cutAfter || !isCut(quote, all.slice(end, end + 2)))
    )
  })
  // A server can cut the space at the ends of `before` and `after`, so the space beside the quotation does not count.
  const whole = fair.filter((i) => {
    const left = all[i - 1] === ' ' ? i - 1 : i
    const end = i + quote.length
    const right = all[end] === ' ' ? end + 1 : end
    return (
      (before === undefined || (before ? all.slice(Math.max(0, left - before.length), left) === before : !left)) &&
      (after === undefined || (after ? all.startsWith(after, right) : right === all.length))
    )
  })
  if (here !== undefined && whole.includes(here)) return give(here)
  if (whole.length === 1) return give(whole[0]!)
  const [only] = fair
  if (only === undefined || fair.length > 1 || !hasSides) return
  // One or two common words, such as "in the", stand beside too many words.
  const left = countBeside(anchor.before, all.slice(0, only), -1, anchor.before?.length === anchor.at)
  const right = countBeside(anchor.after, all.slice(only + quote.length), 1)
  return left.agree + right.agree >= Math.min(3, left.all + right.all) ? give(only) : undefined
}

/** What a note keeps to find its words again. A space at the ends of the words is left out. */
export function anchorFor(text: string, from: number, to: number): Required<Anchor> {
  const { start, end } = trim(text, from, to)
  let left = Math.max(0, start - 32)
  let right = Math.min(text.length, end + 32)
  // Half a letter is another letter.
  const isInside = (i: number) => /^[\p{M}\udc00-\udfff]/u.test(text.slice(i, i + 2))
  while (left < start && isInside(left)) left++
  while (right > end && isInside(right)) right--
  return { quote: text.slice(start, end), before: text.slice(left, start), after: text.slice(end, right), at: start }
}

// One label of a diagram, as words: what it says, and the HTML of those words.
// `fitting` keeps the tags of a whole list under a limit. It is here because `toHtml` decides about each tag.

import { inlineSpans, labelSource, layoutLabel, Style, type Measurer } from '@mermaid-js/core/text'
import { parseGenericTypes, REFERENCES } from '@mermaid-js/shared/parser/generic-types'
import { clean, escape, partsOf } from '../safe.ts'

/** We need the words of a label and not their size, so every word is 0 wide and no line breaks. */
const noSizes: Measurer = { id: 'none', width: () => 0, metrics: () => ({ ascent: 1, descent: 0, lineHeight: 1 }) }
const font = { family: '', size: 16, weight: 400 }
/** Characters that no text can have. They keep the place of a tag while `clean` and `escape` read the words. */
const tags: Record<string, [html: string, plain: string]> = {
  '\u{1fffe}': ['<sup>', '^'],
  '\u{1ffff}': ['</sup>', ''],
  '\u{2fffe}': ['<sub>', '_'],
  '\u{2ffff}': ['</sub>', ''],
}
const [supStart, supEnd, subStart, subEnd] = Object.keys(tags) as [string, string, string, string]
const tagMarks = /[\u{1fffe}\u{1ffff}\u{2fffe}\u{2ffff}]/gu
/** The same, and `split` keeps each one. */
const tagMark = new RegExp(`(${tagMarks.source})`, 'u')

/** The words of a label, read by the code of Mermaid that reads them for the drawing. So `<br>`, `**` and `&lt;` mean the same in both.
 * That is true only when the renderer sets `markdownAlwaysOn: false`: the packages of states and entities turn it on by themselves. */
export function read(label: string, isMarkdown = false): string {
  const source = labelSource(label.replace(tagMarks, ''), { markdown: isMarkdown })
  const { lines } = layoutLabel(source.text, font, Infinity, noSizes, {
    markup: source.markup,
    inline: inlineSpans([], () => {}),
  })
  let all = ''
  for (const line of lines) {
    let isOut = false
    for (const { text, style } of line) {
      const isStruck = (style & Style.Strike) > 0
      if (isOut && !isStruck) all += ' (crossed out)'
      isOut = isStruck
      const words = text.replace(tagMarks, '')
      if (style & Style.Sup) all += supStart + words + supEnd
      else if (style & Style.Sub) all += subStart + words + subEnd
      else all += words
    }
    all += isOut ? ' (crossed out) ' : ' '
  }
  return clean(all)
}
/** Words of a person, each in its own `<bdi>`: a name in Arabic or Hebrew then moves nothing that stands beside it, such as its number. */
export function toHtml(words: string): string {
  if (!words) return ''
  const inside = words
    .split(tagMark)
    .map((each) => tags[each]?.[0] ?? escape(each))
    .join('')
  return isLarge && !isRightToLeft.test(words) ? inside : `<bdi>${inside}</bdi>`
}
/** `draw` allows 10,000 tags, and the drawings can have 9,000 of them. */
const mostTags = 900
const isRightToLeft = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u
/** A large list has `<bdi>` only where it changes something. It is known when the list is written, so it is written again then. */
let isLarge = false
/** Writes a list, and writes it again with fewer tags when it has too many for one drawing. */
export function fitting(write: () => string): string {
  isLarge = false
  const list = write()
  if (partsOf(list) <= mostTags) return list
  isLarge = true
  try {
    return write()
  } finally {
    isLarge = false
  }
}
/** Words that were read, as plain text: `x^2`. */
export const toPlain = (words: string) => words.replace(tagMarks, (each) => tags[each]![1])
/** A label as HTML. */
export const html = (label: string, isMarkdown?: boolean) => toHtml(read(label, isMarkdown))
/** Mermaid keeps the backticks of some labels, and says beside them that they are markdown. */
export const inTicks = (label: string, isMarkdown: boolean | undefined) =>
  isMarkdown ? read(label.trim().slice(1, -1), true) : read(label)
/** `List~int~` is `List<int>`. */
export const generic = (label: string) => read(parseGenericTypes(label, REFERENCES))

// Reads a table that is inside an element. The elements that improve a table share this.

/** The words of a node, with a mark at each edge of a part: U+E000, or U+E001 and U+E002 around what is raised or lowered. */
function marked(node: Node): string {
  if (node instanceof Text) return node.data
  // A menu is left out too, but the words on its two sides stay apart.
  if (node instanceof HTMLBRElement || (node instanceof HTMLElement && node.matches('ubc-menu:not([hidden])')))
    return ' \uE000'
  if (!(node instanceof Element) || node.matches('svg, canvas') || (node instanceof HTMLElement && node.hidden))
    return ''
  const words = markedIn(node)
  if (node.matches('sup, sub')) return words.trim() && `\uE001${words}\uE002`
  const space = /^(inline|contents|)$/.test(getComputedStyle(node).display) ? '' : ' '
  return `${space}\uE000${words}${space}\uE000`
}
const markedIn = (part: Node) => [...part.childNodes].map(marked).join('')

/** The words of a cell, on one line. A `<br>` or the edge of a block is a space. A picture, or a part with the `hidden` attribute, is left out. A `<ubc-menu>` is a space: its words are of its actions. */
export const wordsIn = (part: Node): string =>
  markedIn(part)
    .replace(/[\uE000-\uE002]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Whether the words join what is not one number: "70" with a raised "1", or "8" above "500". "CO" with a lowered "2" is not a number, so it is whole. */
export const isBroken = (part: Element): boolean =>
  part.childElementCount > 0 &&
  /\d[\s\uE000\uE002]*\uE001|\uE002[\s\uE000\uE001]*\d|^\P{L}*\d(\s*\uE000)+\s*\d/u.test(markedIn(part))

/** The rows that hold data. A head, a foot, a row of headings only, and a row that is hidden or in a hidden part of the table, do not. */
export const dataRows = (table: HTMLTableElement): HTMLTableRowElement[] =>
  [...table.rows].filter(
    (row) => row.querySelector('td') && !row.matches('[hidden], :is(thead, tfoot, tbody[hidden]) > tr'),
  )

/** The number that the words are, such as "1,234.5". Undefined when they are not a number, or when they can mean two numbers, such as "1,5" and "0,125". */
export const numberIn = (words: string): number | undefined =>
  /^-?(\d+|[1-9]\d{0,2}([, ])\d{3}(\2\d{3})*)(\.\d+)?$/.test(words) ? Number(words.replace(/[, ]/g, '')) : undefined

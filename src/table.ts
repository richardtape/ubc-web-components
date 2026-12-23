// Reads a table that is inside an element. The elements that improve a table share this.

/** The words of a cell, on one line. A `<br>` is a space, and a part with the `hidden` attribute is left out. */
export function wordsIn(part: Node): string {
  const read = (node: Node): string =>
    node instanceof Text ? node.data
    : node instanceof HTMLBRElement ? ' '
    : node instanceof HTMLElement && node.hidden ? ''
    : [...node.childNodes].map(read).join('')
  return read(part).replace(/\s+/g, ' ').trim()
}

/** The rows that hold data. A head, a foot, a row of headings only, and a row that is hidden or in a hidden part of the table, do not. */
export const dataRows = (table: HTMLTableElement): HTMLTableRowElement[] =>
  [...table.rows].filter((row) => row.querySelector('td') && !row.matches('[hidden], :is(thead, tfoot, tbody[hidden]) > tr'))

/** The number that the words are, such as "1,234.5". Undefined when they are not a number, or when they can mean two numbers, such as "1,5" and "0,125". */
export const numberIn = (words: string): number | undefined =>
  /^-?(\d+|[1-9]\d{0,2}([, ])\d{3}(\2\d{3})*)(\.\d+)?$/.test(words) ? Number(words.replace(/[, ]/g, '')) : undefined

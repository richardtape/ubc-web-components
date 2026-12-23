// Reads a table that is inside an element. The elements that improve a table share this.

/** The words of a cell, as a person sees them. */
export const wordsIn = (part: Element): string => part.textContent!.replace(/\s+/g, ' ').trim()

/** The rows that hold data. A head, a foot, a row of headings only and a hidden row do not. */
export const dataRows = (table: HTMLTableElement): HTMLTableRowElement[] =>
  [...table.rows].filter((row) => !row.hidden && !row.closest('thead, tfoot') && row.querySelector('td'))

/** The number that the words are, such as "1,234.5". Undefined when they are not a number, or when they can mean two numbers, such as "1,5". */
export const numberIn = (words: string): number | undefined =>
  /^-?(\d+|\d{1,3}([, ]\d{3})+)(\.\d+)?$/.test(words) ? Number(words.replace(/[, ]/g, '')) : undefined

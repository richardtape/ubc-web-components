// The words of a message as plain text, to count them, to compare them and to say them.

/** The words of a text without the numbers of its sources. Two blocks have a space between them. */
export function wordsOf(node: Node): string {
  if (node.nodeType === 3) return node.textContent!
  if (node.nodeName === 'UBC-CITE') return ''
  return (
    [...node.childNodes].map(wordsOf).join('') +
    (/^(P|LI|H\d|T[DHR]|PRE|BR|BLOCKQUOTE)$/.test(node.nodeName) ? ' ' : '')
  )
}

/** Only letters and digits, to compare Markdown with what it became. */
export const bare = (text: string): string => text.replace(/[^\p{L}\p{N}]/gu, '')

/** The text with one space for each line end and each row of spaces. */
export const inOneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

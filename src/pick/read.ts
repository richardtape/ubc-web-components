// Reads one box of the page, and the words around it. It changes nothing.
import type { Choice } from '../elements/pick.ts'

/** Text with one space between its words, as the browser shows it. */
export const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** The words of a label or a legend, and the words of its `<small>`. It changes no part of the page, and makes no copy: that is slow for 300. */
export function wordsOf(part: Element | null | undefined): [string, string] {
  let [words, note] = ['', '']
  const read = (node: Node, isNote: boolean) => {
    for (const child of node.childNodes)
      if (child instanceof Text) {
        if (isNote) note += child.data
        else words += child.data
      } else if (child.nodeName !== 'SMALL') read(child, isNote)
      else {
        read(child, true)
        note += ' '
      }
  }
  if (part) read(part, false)
  return [tidy(words), tidy(note)]
}

/** What a search hides: the whole label, or a box with its label somewhere else. */
export const lineOf = (input: HTMLInputElement): Element => input.closest('label') ?? input

/** The app did not close this box, so it posts. */
export const isOpen = ({ input }: Choice): boolean => !input.matches(':disabled')

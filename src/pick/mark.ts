// Marks what a search found in the labels of the app, and changes nothing in them. A browser without this API shows no mark.
import { parts } from './search.ts'

/** All the elements of a page share one highlight. */
const marks = typeof Highlight === 'function' ? new Highlight() : undefined

/** Safari and Chrome draw the line, and Firefox draws only the background. */
export const markStyles = `::highlight(ubc-pick) { background-color: var(--ubc-color-surface); text-decoration: underline 2px }`

/** Marks the words in these labels, in place of the `old` marks. It returns the new ones. */
export function mark(typed: string, labels: readonly Element[], old: readonly Range[]): Range[] {
  if (!marks) return []
  for (const range of old) marks.delete(range)
  const ranges: Range[] = []
  if (typed.trim()) for (const label of labels) {
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      let at = 0
      for (const { text, hit } of parts(typed, walker.currentNode.nodeValue!)) {
        if (hit) {
          const range = new Range()
          range.setStart(walker.currentNode, at)
          range.setEnd(walker.currentNode, at + text.length)
          marks.add(range)
          ranges.push(range)
        }
        at += text.length
      }
    }
  }
  CSS.highlights.set('ubc-pick', marks)
  return ranges
}

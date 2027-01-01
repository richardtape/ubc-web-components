// The message in place of a drawing, for what `draw` could not say itself.
import type { Kind } from '../draw.ts'
import { span } from './span.ts'

/** Nothing here can clean a source or make a message of HTML. So the source shows as it is, with our words before it.
 * The words are a copy of those of `problem` in safe.ts, and a test compares them. An equation on a line of its own keeps its number. */
export function makeProblem(kind: Kind, isBlock: boolean, number: string, message: string): HTMLElement {
  const words = span(
    'ubc-problem',
    kind === 'formula' && !isBlock
      ? 'We could not read this maths: '
      : `We could not ${kind === 'formula' ? 'read this maths' : `draw this ${kind}`}. ${message} Here is what was written: `,
  )
  words.lang = 'en'
  const word = span('ubc-word', 'Equation ')
  word.lang = 'en'
  return isBlock ? span('ubc-equation', ...(number ? [span('ubc-number', word, number), ' '] : []), words) : words
}

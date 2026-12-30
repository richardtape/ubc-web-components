// The marked result of the look "lines".
import { drawClosed } from './closed.ts'
import { make } from './draw.ts'
import { copyOf, type Question } from './model.ts'

/** The closed view that all looks share. In a sentence, this look puts each mark at its blank. */
export function drawResult(question: Question, face: HTMLElement): void {
  drawClosed(question, face)
  const { kind, parts } = question
  // In a formula with small blanks, the words of the marks would push its parts away from each other. So they stay below it.
  if (kind !== 'blank' || parts.some(({ field }) => field.matches('[size="1"], [size="2"], [size="3"]'))) return
  face.querySelectorAll('.ubc-given, .ubc-none').forEach((given, i) => {
    const { mark, answer } = parts[i]!
    if (!mark && !answer) return
    const box = make('span', 'ubc-result')
    given.removeAttribute('data-mark') // the mark itself stands below it
    given.replaceWith(box)
    box.append(given, ...(mark ? [' ', copyOf(mark)] : []))
    if (answer) box.after(' ', make('span', 'ubc-result', copyOf(answer)))
  })
  face.querySelector('.ubc-rows')?.remove()
}

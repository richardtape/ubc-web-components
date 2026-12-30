// The look "lines": a calm form with everything in sight. For match, blank and number, the fields of the page stay in sight,
// and this look makes them better. Only an order needs its own list, because there the lines themselves move.
import { keepTogether } from './lines-blank.ts'
import { match } from './lines-match.ts'
import { number } from './lines-number.ts'
import { order } from './lines-order.ts'
import { drawResult } from './lines-result.ts'
import type { Look } from './model.ts'

export const look: Look = (question, face) => {
  const { kind, parts, isClosed } = question
  face.classList.toggle(
    'ubc-long',
    parts.some(({ name }) => name.length > 48),
  )
  if (isClosed)
    return {
      draw() {
        drawResult(question, face)
      },
      focus() {},
    }
  if (kind === 'order') return order(question, face)
  if (kind === 'match') return match(question, face)
  if (kind === 'number') return number(question, face)
  keepTogether(question)
  return {
    draw() {},
    focus(part) {
      part.field.focus()
    },
  }
}

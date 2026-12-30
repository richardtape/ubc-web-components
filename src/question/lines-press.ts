// The presses on the arrows of an order.
import type { Lines } from './lines-order.ts'

/** The last press on an arrow: its button, its place in the window, when it was, and where the list stood. */
type Press = { button: HTMLButtonElement; x: number; y: number; at: number; top: number }

/** Moves a line for each press on its arrows.
 *
 * The line moves away from below the pointer. A second press at the same spot would hit another line, and take the move back.
 * So quick presses at one spot all go to the line that moved. */
export function hearPresses(lines: Lines): void {
  const { list } = lines
  let last: Press | undefined
  const isNear = (x: number, y: number) => !!last && Math.hypot(x - last.x, y - last.y) < 12
  // A pointer that goes away and comes back means what is there now. A finger leaves after each tap.
  list.addEventListener('pointermove', ({ clientX, clientY }) => {
    if (!isNear(clientX, clientY)) last = undefined
  })
  list.addEventListener('pointerleave', ({ pointerType }) => {
    if (pointerType !== 'touch') last = undefined
  })
  list.addEventListener('click', ({ detail, target, clientX: x, clientY: y, timeStamp: at }) => {
    const { top } = list.getBoundingClientRect() // it is another one after a scroll
    const isSame = detail && last && at - last.at < 1200 && Math.abs(top - last.top) < 1 && isNear(x, y)
    const button = isSame ? last!.button : (target as Element).closest('button')
    if (!button) return
    last = detail ? { button, x, y, at, top } : undefined
    lines.step(button.closest('li')!, button.value === 'up' ? -1 : 1, !detail)
    button.focus({ preventScroll: true })
  })
}

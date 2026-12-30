// The drag of a line by its number. It is only an addition. The words stay free, so a person can select them.
import type { Lines } from './lines-order.ts'
import { isLocked, type Part } from './model.ts'

/** How near to an edge the page begins to move, in px. */
const zone = 64

/** What scrolls around a part. A stage scrolls inside its shadow root. */
function scrollerOf(inside: Element): Element {
  for (
    let part: Element | null = inside;
    part;
    part = part.assignedSlot ?? part.parentElement ?? (part.getRootNode() as Partial<ShadowRoot>).host ?? null
  )
    if (
      /auto|scroll/.test(getComputedStyle(part).overflowY) &&
      part.scrollHeight > part.clientHeight &&
      part !== document.body
    )
      return part
  return document.scrollingElement!
}

/** The line below the pointer. */
type Dragged = {
  id: number
  row: HTMLElement
  part: Part
  /** Where the pointer began, and where it is now. */
  start: number
  y: number
  /** How far below the top of the line the pointer holds it. */
  hold: number
  /** The order at the start. */
  before: readonly Part[]
  isMoving: boolean
}

/** Moves a line with the pointer, and the page with it at an edge. Make it when the list is in the page. */
export class Drag {
  #lines: Lines
  #drag: Dragged | undefined
  #scroller: Element

  constructor(lines: Lines) {
    const { list } = lines
    this.#lines = lines
    this.#scroller = scrollerOf(list)
    list.addEventListener('pointerdown', (event) => this.#take(event))
    list.addEventListener('pointermove', (event) => this.#onMove(event))
    for (const name of ['pointerup', 'pointercancel'] as const)
      list.addEventListener(name, (event) => this.#drop(event))
  }

  /** The line that a person drags now. */
  get row(): HTMLElement | undefined {
    return this.#drag?.row
  }

  #take(event: PointerEvent): void {
    const grip = (event.target as Element).closest('.ubc-place'),
      { clientY: y, pointerId: id } = event
    if (!grip || event.button || this.#drag) return
    const row = grip.closest('li')!,
      part = this.#lines.partOf(row)
    if (isLocked(part)) return
    event.preventDefault()
    this.#drag = {
      id,
      row,
      part,
      start: y,
      y,
      hold: y - row.getBoundingClientRect().top,
      before: this.#lines.now,
      isMoving: false,
    }
    grip.setPointerCapture(id)
  }

  #onMove({ pointerId, clientY }: PointerEvent): void {
    const drag = this.#drag
    if (pointerId !== drag?.id || (!drag.isMoving && Math.abs(clientY - drag.start) < 5)) return
    drag.y = clientY
    if (!drag.isMoving) {
      drag.isMoving = true
      drag.row.classList.add('ubc-dragged')
      requestAnimationFrame(() => this.#roll())
    }
    this.#follow()
  }

  /** Puts the line below the pointer, and the others around it. */
  #follow(): void {
    const { list } = this.#lines,
      { row, part, hold, y } = this.#drag!,
      top = y - hold
    row.style.translate = ''
    // Without this line, the others stand one below the other. It goes after each one whose middle is above its top.
    let edge = list.getBoundingClientRect().top,
      to = 0
    for (const { offsetHeight } of [...list.children].filter((each) => each !== row) as HTMLElement[]) {
      if (edge + offsetHeight / 2 < top) to++
      edge += offsetHeight
    }
    this.#lines.move(part, to)
    this.#lines.show()
    row.style.translate = `0 ${top - row.getBoundingClientRect().top}px`
  }

  /** Near an edge of what scrolls, the page moves on, until the end of the list is in sight. Only toward the side to which the person drags. */
  #roll(): void {
    const drag = this.#drag,
      { list } = this.#lines,
      scroller = this.#scroller
    if (!drag || !list.isConnected) return
    const isPage = scroller === document.scrollingElement,
      box = scroller.getBoundingClientRect()
    const first = isPage ? 0 : box.top,
      end = isPage ? innerHeight : box.bottom,
      { top, bottom } = list.getBoundingClientRect(),
      { y, start } = drag
    let by = 0
    if (y > start && bottom > end) by = Math.max(0, y - end + zone)
    else if (y < start && top < first + zone) by = Math.min(0, y - first - zone)
    if (by) {
      scroller.scrollBy({ top: by / 4, behavior: 'instant' })
      this.#follow()
    }
    requestAnimationFrame(() => this.#roll())
  }

  /** The end of a drag. A line that is back at its place is no answer, and neither is a drag that the browser stopped. */
  #drop({ type, pointerId }: PointerEvent): void {
    const lines = this.#lines
    if (!this.#drag || pointerId !== this.#drag.id) return
    const { row, part, before } = this.#drag
    this.#drag = undefined
    row.classList.remove('ubc-dragged')
    row.removeAttribute('style')
    if (type === 'pointercancel') lines.putBack(before)
    if (lines.now.indexOf(part) === before.indexOf(part)) return lines.show()
    lines.write()
    lines.tell(part)
  }
}

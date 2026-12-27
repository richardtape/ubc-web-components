import type { Host, Shown } from '../elements/notes.ts'
import { ours } from './find.ts'

/**
 * The panel at the bottom of the window. `one` has it always, and `margin` on a phone. one.ts adds these styles, and the
 * styles of all layouts are always there. So they are in the page once. On paper the notes stand below the text.
 */
export const panelStyles = `
  @media print { .ubc-notes-close { display: none } }
  @media screen {
    .ubc-notes-panel ul { margin: 0; padding: 0 }
    .ubc-notes-panel > div {
      --_side: max(1.25rem, (100% - 42rem) / 2);
      position: fixed;
      inset: auto 0 0;
      z-index: 5;
      box-sizing: border-box;
      max-block-size: 60dvh;
      overflow: auto;
      padding: 1rem var(--_side) 1.25rem;
      border-block-start: 2px solid var(--ubc-color-text);
      background: var(--ubc-color-page);
      box-shadow: 0 -8px 24px rgb(0 0 0 / 0.16);
    }
    .ubc-notes-panel [data-ubc-number] { padding: 0; background: none }
    .ubc-notes-panel [data-ubc-number]::before { display: none }
    /* The end of the page scrolls above the panel, and the keyboard goes to nothing behind it. */
    :root:has(.ubc-notes-panel) { padding-block-end: var(--_ubc-notes-room); scroll-padding-block-end: calc(var(--_ubc-notes-room) + 1rem) }
  }
`

/** The room above and below the words. */
const air = 24

/** The panels that show now. Two elements in one page can each have one, and the page has room for the highest. */
const boxes = new Set<HTMLElement>()
const makeRoom = () => {
  const { style } = document.documentElement
  if (boxes.size) style.setProperty('--_ubc-notes-room', `${Math.max(...[...boxes].map((box) => box.offsetHeight))}px`)
  else style.removeProperty('--_ubc-notes-room')
}

/**
 * Makes the panel. Call `show` at each `draw`: with all notes, and the open one. Without an open one, the panel goes. The other
 * notes stand in the list in the order of the text, for the keyboard, a screen reader and paper. `above` and `below` are parts of the layout around the note. Give the same ones each time, so the focus stays in them.
 */
export function panel(host: Host): {
  show(shown: readonly Shown[], note?: Shown, above?: Node, below?: Node): void
  stop(): void
} {
  const room = document.createElement('div')
  const box = document.createElement('div')
  const list = document.createElement('ul')
  room.className = 'ubc-notes-panel'
  room.setAttribute(ours, '')
  room.append(box)
  list.role = 'list'
  let last: Shown | undefined
  let size = 0
  /** The panel grows while a person writes in it. Words that were in sight above it stay there. */
  const sizes = new ResizeObserver(() => {
    makeRoom()
    const was = size
    size = box.offsetHeight
    if (!last || size <= was) return
    const { top, bottom } = last.range.getBoundingClientRect()
    const by = Math.min(bottom + air - innerHeight + size, top - air)
    if (bottom <= innerHeight - was && by > 0) scrollBy({ top: by, behavior: 'instant' })
  })
  /** Firefox scrolls to nothing that is in the window, also when the panel covers it. Not for a press of the mouse, or it would miss. */
  const uncover = (event: FocusEvent) => {
    const target = event.composedPath()[0] as Element
    if (box.contains(target) || !target.matches(':focus-visible')) return
    const { top, bottom } = target.getBoundingClientRect()
    const by = Math.min(bottom + air - innerHeight + box.offsetHeight, top - air)
    if (by > 0) scrollBy({ top: by, behavior: 'instant' })
  }
  const stop = () => {
    document.removeEventListener('focusin', uncover)
    room.remove()
    boxes.delete(box)
    sizes.unobserve(box)
    makeRoom()
  }

  return {
    show(shown, note, above, below) {
      const isNew = note?.id !== last?.id
      const old = last?.item
      last = note
      const rest = shown.flatMap(({ number, item }) => (number && item !== note?.item ? item : []))
      if (rest.some((item, i) => item !== host.list.children[i])) host.list.append(...rest)
      if (old && old !== note?.item && box.contains(old)) host.element.append(old) // the form
      if (!note) return stop()

      const { item, range } = note
      const isLine = item.matches('li') // and not the form
      if (isLine && item.parentNode !== list) list.replaceChildren(item)
      const parts = [above, isLine ? list : item, below].filter((part) => part !== undefined)
      if (box.childNodes.length !== parts.length || parts.some((part, i) => part !== box.childNodes[i]))
        box.replaceChildren(...parts)
      if (!room.isConnected) host.list.after(room)
      boxes.add(box)
      document.addEventListener('focusin', uncover)
      sizes.observe(box)
      makeRoom()

      // Only for another note: a person can scroll away from the words.
      if (!isNew) return
      box.scrollTop = 0
      const { top, bottom, height } = range.getBoundingClientRect()
      const free = innerHeight - box.offsetHeight
      if (top < air || bottom > free - air)
        scrollBy({ top: top - Math.max(air, (free - height) / 2), behavior: 'instant' })
    },
    stop,
  }
}

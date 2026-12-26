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
    .ubc-notes-panel { block-size: var(--_ubc-room) }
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
    /* The keyboard goes to a number in the text, and the panel does not cover it. */
    ubc-notes:has(.ubc-notes-panel) .ubc-notes-number { scroll-margin-block-end: 62dvh }
  }
`

/**
 * Makes the panel. Call `show` at each `draw`: with the open note, or with nothing, and then the panel goes and its item is
 * back in the list. `above` and `below` are parts of the layout around the note. Give the same ones each time, so the focus stays in them.
 */
export function panel(host: Host): { show(note?: Shown, above?: Node, below?: Node): void; stop(): void } {
  // In the text flow it has the height of the panel, so a person can scroll the end of the page above the panel.
  const room = document.createElement('div')
  const box = document.createElement('div')
  const list = document.createElement('ul')
  room.className = 'ubc-notes-panel'
  room.setAttribute(ours, '')
  room.append(box)
  list.role = 'list'
  let last: Shown | undefined

  return {
    show(note, above, below) {
      const isNew = note?.id !== last?.id
      const old = last?.item
      last = note
      if (old && old !== note?.item && box.contains(old)) (old.matches('li') ? host.list : host.element).append(old)
      if (!note) return room.remove()

      const { item, range } = note
      const isLine = item.matches('li') // and not the form
      if (isLine && item.parentNode !== list) list.replaceChildren(item)
      const parts = [above, isLine ? list : item, below].filter((part) => part !== undefined)
      if (box.childNodes.length !== parts.length || parts.some((part, i) => part !== box.childNodes[i])) box.replaceChildren(...parts)
      if (!room.isConnected) host.list.after(room)
      room.style.setProperty('--_ubc-room', `${box.offsetHeight}px`)

      // Only for another note: a person can scroll away from the words.
      if (!isNew) return
      box.scrollTop = 0
      const { top, bottom, height } = range.getBoundingClientRect()
      const free = innerHeight - box.offsetHeight
      const air = 24
      if (top < air || bottom > free - air) scrollBy({ top: top - Math.max(air, (free - height) / 2), behavior: 'instant' })
    },
    stop: () => room.remove(),
  }
}

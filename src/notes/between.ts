import type { Layout } from '../elements/notes.ts'
import { ours } from './find.ts'

/** A plain start: an open note stands below the paragraph of its number. The real layout has “Open all notes” too. */
export const between: Layout = {
  styles: `
    ubc-notes[data-ubc-layout="between"] article > ul { margin: 0 0 1.25em; padding: 0; font-size: 1rem; line-height: 1.5 }
  `,
  many: true,
  start({ text, list: home }) {
    const lists = new Set<HTMLElement>()
    return {
      draw(shown) {
        const used = new Map<Element, HTMLElement[]>()
        for (const { item, button, isOpen } of shown) {
          item.hidden = !isOpen
          if (!isOpen && item.parentNode !== home) home.append(item)
          let block: Element = button!
          while (block.parentElement !== text) block = block.parentElement!
          if (isOpen) used.set(block, [...used.get(block) ?? [], item])
        }
        for (const list of lists) if (![...used.keys()].includes(list.previousElementSibling!)) { list.remove(); lists.delete(list) }
        for (const [block, items] of used) {
          let list = block.nextElementSibling as HTMLElement
          if (!lists.has(list)) {
            list = document.createElement('ul')
            list.role = 'list'
            list.setAttribute(ours, '')
            block.after(list)
            lists.add(list)
          }
          if (items.some((item, i) => list.children[i] !== item)) list.append(...items)
        }
      },
      stop() { for (const list of lists) list.remove() },
    }
  },
}

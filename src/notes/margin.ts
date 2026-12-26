import type { Layout } from '../elements/notes.ts'
import { panel } from './panel.ts'

const wide = 'ubc-notes[data-ubc-wide]'
const paper = 'ubc-notes[data-ubc-layout="margin"]'

/** Beside the text, all notes show, each at the height of its number. In a narrow element the open note stands in the panel at the bottom, and one.ts has its styles. On paper all stand below the text. */
export const margin: Layout = {
  styles: `
    @media screen {
      /* The last row takes the height of the notes, so what the element shows below the text stays near it. */
      ${wide} { display: grid; grid-template: repeat(9, auto) 1fr / minmax(0, 36rem) minmax(15rem, 1fr); column-gap: 2.5rem }
      ${wide} > * { grid-column: 1 }
      ${wide} > :is(ol, ul) { position: relative; grid-area: 1 / 2 / -1; margin: 0; padding: 0 }
      /* The circle of a note is as high as its number, so its box begins a little higher. */
      ${wide} > form, ${wide} > :is(ol, ul) > li { position: absolute; inset-inline: 0; grid-column: 2; margin-block: -0.625rem 0; font-size: 0.9375rem }
    }
    @media print {
      ${paper} > :is(ol, ul) { min-block-size: 0 !important; padding: 0 }
      ${paper} [data-ubc-number] { display: block !important; inset: auto !important; break-inside: avoid }
      ${paper} .ubc-notes-close { display: none }
    }
  `,
  many: false,
  start(host) {
    const { element, list, changed } = host
    const bottom = panel(host)
    // A note can grow, for example when a person writes in it. Then the others make room.
    const sizes = new ResizeObserver(() => changed())
    const seen = new WeakSet<Element>()
    let last: string | undefined
    return {
      draw(shown) {
        const open = shown.find(({ isOpen }) => isOpen)
        const isNew = open?.id !== last
        last = open?.id
        // The width counts in rem, because the text can be large. It has some play, or a scroll bar that comes and goes could change the form for ever.
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        const isWide = element.clientWidth >= rem * (element.hasAttribute('data-ubc-wide') ? 49 : 51)
        element.toggleAttribute('data-ubc-wide', isWide)
        for (const { item, isOpen } of shown) {
          item.hidden = !isWide && !isOpen
          // To observe an item again would report it again, for ever.
          if (!seen.has(item)) sizes.observe(item)
          seen.add(item)
        }
        bottom.show(isWide ? undefined : open)
        if (!isWide) {
          list.style.minBlockSize = ''
          if (open) open.item.style.top = ''
          return
        }

        // Read all places first, then write. So the browser measures the page once.
        const { top } = list.getBoundingClientRect()
        const notes = shown.map(({ item, button, range, isOpen }) => ({ item, isOpen, y: (button ?? range).getBoundingClientRect().top - top, size: item.offsetHeight + 12 }))
        if (open) {
          // It stands at its words. The ones before it that have no room above it go below it.
          const before = notes.splice(0, shown.indexOf(open))
          let room = notes[0]!.y
          const above = before.filter(({ size }) => (room -= size) >= 0)
          notes.splice(1, 0, ...before.slice(above.length))
          notes.unshift(...above)
        }
        // Down the page, a note stands at its number, or below the last one. Then up the page, the ones above the open note make room.
        let end = 0
        for (const note of notes) {
          if (!note.isOpen) note.y = Math.max(note.y, end)
          end = note.y + note.size
        }
        list.style.minBlockSize = `${end}px`
        for (const note of notes.reverse()) {
          end = Math.min(note.y, end - note.size)
          note.item.style.top = `${end}px`
        }
        if (isNew) open?.item.scrollIntoView({ block: 'nearest' })
      },
      stop() {
        sizes.disconnect()
        bottom.stop()
        element.removeAttribute('data-ubc-wide')
        list.style.minBlockSize = ''
      },
    }
  },
}

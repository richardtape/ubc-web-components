import type { Layout } from '../elements/notes.ts'
import { panel } from './panel.ts'

const marginStyles = `
  @media screen {
    /* The last row takes the height of the notes, so what the element shows below the text stays near it. */
    ubc-notes[data-ubc-wide] { display: grid; grid-template: repeat(9, auto) 1fr / minmax(0, 36rem) minmax(15rem, 1fr); column-gap: 2.5rem }
    ubc-notes[data-ubc-wide] > * { grid-column: 1 }
    ubc-notes[data-ubc-wide] > :is(ol, ul) { position: relative; grid-area: 1 / 2 / -1; margin: 0; padding: 0 }
    /* The circle of a note is as high as its number, so its box begins a little higher. */
    ubc-notes[data-ubc-wide] > form, ubc-notes[data-ubc-wide] > :is(ol, ul) > li { position: absolute; inset-inline: 0; grid-column: 2; margin-block: -0.625rem 0; font-size: 0.9375rem }
    /* The form stands at its words, on top of the notes there. A note with the focus comes above it. */
    ubc-notes[data-ubc-wide] > form { z-index: 2; border: 1px solid var(--ubc-color-control); background: var(--ubc-color-page); box-shadow: 0 8px 24px rgb(0 0 0 / 0.16) }
    ubc-notes[data-ubc-wide] > :is(ol, ul) > li:focus-within { z-index: 3; background: var(--ubc-color-surface) }
  }
  @media print {
    ubc-notes[data-ubc-layout="margin"] > :is(ol, ul) { min-block-size: 0 !important; padding: 0 }
    ubc-notes[data-ubc-layout="margin"] [data-ubc-number] { display: block !important; inset: auto !important; break-inside: avoid }
  }
`

/** Beside the text, all notes show, each at the height of its number. In a narrow element the open note stands in the panel at the bottom, and one.ts has its styles. On paper all stand below the text. */
export const margin: Layout = {
  styles: marginStyles,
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
        bottom.show(shown, isWide ? undefined : open)
        if (!isWide) {
          list.style.minBlockSize = ''
          if (open) open.item.style.top = ''
          return
        }

        // Read all places first, then write. So the browser measures the page once.
        const { top } = list.getBoundingClientRect()
        const notes = shown.map(({ item, button, range }) => ({
          item,
          isForm: !button,
          y: (button ?? range).getBoundingClientRect().top - top,
          size: item.offsetHeight + 12,
        }))
        // Always in the order of the text. A note stands at its number, or below the last one.
        // The form of a new note stands at its words, and moves no note.
        let end = 0
        let low = 0
        for (const { item, isForm, y, size } of notes) {
          const place = isForm ? y : Math.max(y, end)
          item.style.top = `${place}px`
          low = Math.max(low, place + size)
          if (!isForm) end = place + size
        }
        list.style.minBlockSize = `${low}px`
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

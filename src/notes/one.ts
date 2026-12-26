import type { Layout } from '../elements/notes.ts'

/** A plain start: the open note stands below the text. The real layout has a panel with Before and Next. */
export const one: Layout = {
  styles: ``,
  many: false,
  start: () => ({
    draw(shown) { for (const { item, isOpen } of shown) item.hidden = !isOpen },
    stop() {},
  }),
}

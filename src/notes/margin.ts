import type { Layout } from '../elements/notes.ts'

/** A plain start: all notes stand below the text. The real layout puts each one beside its words. */
export const margin: Layout = {
  styles: ``,
  many: false,
  start: () => ({ draw() {}, stop() {} }),
}

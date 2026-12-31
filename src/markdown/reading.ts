// What the reader of words and the reader of blocks share: the marks and the size so far, the deepest level, and maths.
import type { Address } from '../address.ts'
import { noSize, type Passed, type Size } from '../budget.ts'
import { el, isBlank, sourceOf } from '../part.ts'

/** One source mark in the text. The marks before a block give the numbers in it. */
export type Mark = { source: string; place: number }
/** `at` is the line where the block starts. `size` is how much of the text there is up to its end. */
export type Block = { at: number; part: Passed; size: Size }
/** How much of a text was read before, and after the next blocks. */
export type Progress = { marks: Mark[]; size: Size }
/** The progress of a text of which nothing was read yet. */
export const nothingYet = (): Progress => ({ marks: [], size: noSize() })

/** What each block and each line of one reading needs: what the app allows, and the marks and the size so far. */
export type Reading = {
  links: Address[]
  heading: number
  key: string | undefined
  marks: Mark[]
  numbers: Map<string, number>
  size: Size
  isSource: (id: string) => boolean
}

/** How many marks can be open inside each other, and how many blocks can be inside each other. */
export const levels = 8

/** For each sign that opens maths, the sign that ends it. */
export const maths: Record<string, string> = { __proto__: null as never, '\\(': '\\)', '\\[': '\\]', $$: '$$' }

/** Maths, or code when nobody can draw it. */
export const formula = (source: string, isBlock: boolean) => {
  const shown = sourceOf(source, isBlock)
  if (isBlank(source)) return ''
  return shown ? el('ubc-formula', [shown], isBlock ? { block: '' } : undefined) : el('code', [source])
}

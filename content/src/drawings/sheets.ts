// The sheet with the rules of a drawing. The elements of a document share it.
import type { Kind } from '../draw.ts'
import { drawFile, stylesOf } from './load.ts'

/** One sheet for all elements of a kind, and one for all equations on a line of their own. Another sheet costs each element time. A sheet works
 * only in the document that made it, and an element can move to an iframe. */
const sheets = new WeakMap<Document, Map<string, CSSStyleSheet>>()
/** The sheet for a kind in this document. It is undefined before the first of its files came, and in a document with no window. */
export function sheetOf(kind: Kind, isBlock: boolean, page: Document): CSSStyleSheet | undefined {
  if (!page.defaultView || !(drawFile || stylesOf.has(kind))) return
  const own = sheets.get(page) ?? new Map<string, CSSStyleSheet>()
  sheets.set(page, own)
  const key = [kind, isBlock, !!drawFile, stylesOf.has(kind)].join() // the two files can come one after the other
  let sheet = own.get(key)
  if (!sheet) {
    sheet = new page.defaultView.CSSStyleSheet()
    sheet.replaceSync(
      (drawFile?.styles[kind] ?? '') + (stylesOf.get(kind) ?? '') + (isBlock ? (drawFile?.styles.look ?? '') : ''),
    )
    own.set(key, sheet)
  }
  return sheet
}

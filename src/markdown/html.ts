// Writes the parts that passed the gate as HTML, for a server.
// The text is never trusted: read the top of src/markdown.ts before you change a rule here.
import type { Passed } from '../budget.ts'
import type { Part } from '../part.ts'

const codes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = (text: string) => text.replace(/[&<>"']/g, (each) => codes[each]!)

/** Only what passed the gate becomes HTML. */
export const toHtml = (parts: Passed[]) => parts.map(htmlOf).join('')

function htmlOf(part: Part): string {
  if (typeof part === 'string') return escape(part)
  const attrs = Object.entries(part.attrs ?? {})
    .map(([name, value]) => (value ? ` ${name}="${escape(value)}"` : ` ${name}`))
    .join('')
  return `<${part.tag}${attrs}>${/^([bh]r|wbr)$/.test(part.tag) ? '' : `${part.kids.map(htmlOf).join('')}</${part.tag}>`}`
}

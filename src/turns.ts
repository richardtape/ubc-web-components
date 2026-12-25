// A message of a chat, as data. The server writes it as HTML, and ubc-chat reads it from the app.
import { markdownToHtml, notesToHtml } from './markdown.ts'
import { type Source } from './source.ts'

export type Turn = {
  /** Unique in the page. */
  id: string
  from: 'me' | 'person' | 'model'
  by?: string
  /** Markdown when an AI wrote it, and plain words when a person did. */
  text: string
  lang?: string
  state?: 'done' | 'writing' | 'stopped' | 'cut' | 'failed'
  sources?: Source[]
}

const safe = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`)

/**
 * For the server: messages as HTML, to write inside `ubc-chat`. The words of people and of an AI are safe in it.
 * Give the same `links`, `heading` and `by` as the ones of the `ubc-chat`. `links` is a list, or text with spaces between, as on the element.
 */
export function turnsToHtml(turns: readonly Turn[], { links: listed = [], heading = 2, by = 'Assistant' }: { links?: string[] | string; heading?: number; by?: string } = {}): string {
  const links = typeof listed === 'string' ? listed.match(/\S+/g) ?? [] : listed
  return turns.map((turn) => {
    const { id, from, text = '', lang, state, sources = [] } = turn
    const name = turn.by ?? (from === 'model' ? by : undefined)
    const attributes = Object.entries({ id, from, by: name, lang, state: state === 'done' ? undefined : state, heading: heading === 2 ? undefined : heading })
      .filter(([, value]) => value !== undefined && value !== null).map(([key, value]) => ` ${key}="${safe(String(value))}"`).join('')
    const options = { links, sources, heading: Math.min(6, heading + 1) as 3, ...(/^[\w-]{1,64}$/.test(id) && { key: id }) }
    const words = from === 'model'
      ? `<ubc-prose heading="${options.heading}"${links[0] ? ` links="${safe(links.join(' '))}"` : ''}>${markdownToHtml(text, options)}</ubc-prose><ubc-sources>${notesToHtml(text, options)}</ubc-sources>`
      : text ? `<p>${safe(text)}</p>` : ''
    return `<ubc-turn${attributes}>${words}</ubc-turn>`
  }).join('\n')
}

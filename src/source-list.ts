// The list of sources of a text, with our words on what the app checked.
import { link, listedAddress, readAddress, readLinks } from './address.ts'
import type { Mark, ProseOptions } from './markdown.ts'
import { clean, directionOf, el, ownOf, push, tidy, withoutHidden, type Part } from './part.ts'
import { readSource, type Source } from './source.ts'

const ordinals = 'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ')

/** The sources by their id. What does not have the shape of a source is not one, and the first of two with one id counts. */
function sourcesById({ sources }: ProseOptions): Map<string, Source> {
  const found = new Map<string, Source>()
  for (const data of Array.isArray(sources) ? sources : []) {
    const source = readSource(data, () => {})
    if (source && !found.has(source.id)) found.set(source.id, ownOf(source) as Source)
  }
  return found
}

/** Words of a source, with nothing in them that could seem to end the quotation marks around them. */
const quotes = /['‘’‚‛′ʹʼʽ]{2,}|[“”„‟"«»❝❞❠〝〞〟＂″‶ˮʺ״\u{1f676}-\u{1f678}]/gu
const inQuotes = (words: string) => words.replace(quotes, '"')
const quoted = (words: string) => `“${inQuotes(words)}”`
const ours = (words: string) => el('span', [words], { lang: 'en' })

/** Whether the address of a source that is no link shows. An AI can write any words in it, so only a plain address does. */
export const isShown = (address: string) => /^https?:\/\/\S+$/i.test(address) && address === withoutHidden(address)

/** The title of a source, which can be a link, and its writer. Only a plain footnote of a person has no quotation marks. */
function headOf({ id, title, by, href, known, places }: Source, options: ProseOptions): Part[] {
  const words = clean(title, 1000, '…') || id
  if (options.from === 'person' && !by && !href && !places?.length) return [el('p', [words], { dir: directionOf([words]) })]
  const address = tidy(href ?? '')
  const to = known ? readAddress(address)?.href : listedAddress(address, readLinks(options.links))
  const { parts, after } = link([inQuotes(words)], address, to, { target: '_blank' })
  const isLink = typeof parts[0] === 'object'
  const line: Part[] = []
  // The title stands apart, so its letters do not turn our marks and our words round.
  push(line, ['“', el('bdi', parts), '”', ...(isLink || isShown(address) ? after : []), ...(isLink ? [' ', ours('(opens in a new tab)')] : [])])
  const head = [el('p', line, { dir: directionOf([words]) })]
  const writer = clean(by ?? '', 200, '…')
  if (writer) head.push(el('p', [ours('By'), ' ', el('bdi', [quoted(writer)])]))
  return head
}

/** One place in a source: its page, its quotation, and what the app checked. `ways` are the links back to the marks that name it. */
function placeOf(id: string, source: Source | undefined, number: number, { from }: ProseOptions, ways: Part[] = []): Part {
  const place = ownOf(source?.places?.[number - 1])
  // A page has only the characters of a page. It has no quotation marks only when it is numbers, such as "14 to 16" or "iv".
  const page = clean((place.page ?? '').replace(quotes, '').replace(/[^\p{L}\p{M}\p{N}\s\-–,.;:]/gu, ''), 40, '…')
  const quote = clean(place.quote ?? '', 2000, '…')
  const trust = !source ? `Source not found.${from === 'person' ? '' : ` The AI named "${id}".`}`
    : from === 'person' ? ''
    : !source.known ? 'The AI named this source. Nobody has checked it.'
    : quote && place.checked ? 'This quotation is in the source. Check that it supports the sentence.'
    : 'From this app\'s own sources. We have not checked that it says this.'
  const kids: Part[] = []
  if (page) kids.push(el('p', [ours('Page'), ' ', el('bdi', [/^(?:[\p{Nd}ivxlcdm\s\-–,.]|\bto\b)+$/iu.test(page) ? page : quoted(page)])]))
  if (quote) kids.push(el('blockquote', [quote], { dir: directionOf([quote]) }))
  if (trust) kids.push(el('p', [trust], { class: 'ubc-trust', lang: 'en' }))
  if (ways[0]) kids.push(el('p', ways))
  return el('div', kids, { class: 'ubc-place', 'data-place': `${number}` })
}

/** What a card shows for one mark: the source, and the one place that the mark names. An id or a place that no mark can have gives nothing. It has the same parts as the list, but no ids and no links back. */
export function sourceParts(id: string, place: number, options: ProseOptions): Part[] {
  if (typeof id !== 'string' || !/^[\w.-]{1,64}$/.test(id) || !Number.isInteger(place) || place < 1 || place > 999) return []
  const source = sourcesById(options).get(id)
  return [...(source ? headOf(source, options) : []), placeOf(id, source, place, options)]
}

/**
 * The list of sources for these marks, or nothing. Each place that a mark names has its own element, with its number, so our words on
 * trust are always about that place. theme.css gives the list and those words a look that Markdown cannot make.
 */
export function sourceList(marks: Mark[], options: ProseOptions, heading: number, key: string | undefined): Part[] {
  if (!marks[0]) return []
  const sources = sourcesById(options)
  const cited = new Map<string, { number: number; place: number }[]>()
  marks.forEach(({ source, place }, n) => {
    const all = cited.get(source)
    if (all) all.push({ place, number: n + 1 })
    else cited.set(source, [{ place, number: n + 1 }])
  })
  const items = [...cited].map(([id, all], n) => {
    /** For each place, the links back. The first ten marks of a source have one. */
    const places = new Map<number, Part[]>()
    all.forEach(({ number, place }, nth) => {
      const ways = places.get(place) ?? []
      places.set(place, ways)
      if (!key || !ordinals[nth]) return
      if (ways[0]) ways.push(' ')
      ways.push(el('a', ['Back'], { href: `#cite-${key}-${number}`, 'aria-label': `Back to mark ${n + 1}${all[1] ? `, ${ordinals[nth]}` : ''}`, lang: 'en' }))
    })
    const source = sources.get(id)
    return el('li', [...(source ? headOf(source, options) : []), ...[...places].map(([place, ways]) => placeOf(id, source, place, options, ways))], key ? { id: `source-${key}-${n + 1}` } : undefined)
  })
  return [el('section', [el(`h${heading}`, ['Sources'], { lang: 'en' }), el('ol', items)], { class: 'ubc-sources', 'aria-label': 'Sources, listed by this app' })]
}

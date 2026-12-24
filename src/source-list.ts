// The list of what a text cites. For a model it is ours, with our words on what the app checked, and it stands outside the text.
// For a person it is the notes of that person, at the end of the text, with no word of ours on trust.
import { link, listedAddress, readAddress, readLinks, small } from './address.ts'
import type { Mark, ProseOptions } from './markdown.ts'
import { clean, directionOf, el, finish, isBlank, ownOf, push, tidy, withoutHidden, type Part } from './part.ts'
import { readSource, type Source } from './source.ts'

const ordinals = 'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ')

/** The sources by their id. What does not have the shape of a source is not one, and the first of two with one id counts. */
export function sourcesById({ sources }: ProseOptions): Map<string, Source> {
  const found = new Map<string, Source>()
  for (const data of Array.isArray(sources) ? sources : []) {
    const source = readSource(data, () => {})
    if (source && !found.has(source.id)) found.set(source.id, ownOf(source) as Source)
  }
  return found
}

/** Words of a source, with nothing in them that could seem to end the quotation marks around them. An AI can write them, and they stand beside our words. */
const quotes = /['‘’‚‛′ˊˋʹʼʽ´׳＇](?:[\u200c\u200d]*['‘’‚‛′ˊˋʹʼʽ´׳＇])+|[“”„‟"«»❝❞❠〝〞〟〃＂″‶ˮʺ˝˶״\u{1f676}-\u{1f678}]/gu
const inQuotes = (words: string) => words.replace(quotes, '"')
const quoted = (words: string) => `“${inQuotes(words)}”`
/** A title, a writer or a quotation. */
const wordsFrom = (words: string | undefined, most: number) => {
  const all = clean(words ?? '', most, '…', true)
  return isBlank(all) ? '' : all
}
const apart = (words: string) => el('bdi', [words], { dir: directionOf([words]) })
const ours = (words: string) => el('span', [words], { lang: 'en' })

/** Whether the address of a source that is no link shows. An AI can write any words in it, so only a plain address does. */
export const isShown = (address: string) => /^https?:\/\/\S+$/i.test(address) && address === withoutHidden(address)

/** The title of a source, which can be a link, and its writer. */
function headOf({ id, title, by, href, known }: Source, options: ProseOptions): Part[] {
  const isPerson = options.from === 'person'
  const words = wordsFrom(title, 1000) || id
  const writer = wordsFrom(by, 200)
  const address = tidy(href ?? '')
  const to = known ? readAddress(address)?.href : listedAddress(address, readLinks(options.links))
  const { parts, shown } = link([isPerson ? words : inQuotes(words)], address, to, isPerson ? undefined : { target: '_blank' })
  const isLink = typeof parts[0] === 'object'
  const line: Part[] = []
  // The title stands apart, so its letters do not turn our marks and our words round.
  push(line, [isPerson ? '' : '“', el('bdi', parts, { dir: directionOf([words]) }), isPerson ? '' : '”'])
  if (shown && (isLink || isShown(address))) push(line, [' ', small(shown)])
  if (isLink && !isPerson) push(line, [' ', ours('(opens in a new tab)')])
  const head = [el('p', finish(line), { dir: directionOf([words]) })]
  if (writer) head.push(el('p', [ours('By'), ' ', apart(isPerson ? writer : quoted(writer))]))
  return head
}

/** One place in a source: its page, its quotation, and what the app checked. `ways` are the links back to the marks that name it. */
function placeOf(id: string, source: Source | undefined, number: number, { from }: ProseOptions, ways: Part[] = []): Part {
  const place = ownOf(source?.places?.[number - 1])
  const page = wordsFrom(place.page, 40)
  const quote = wordsFrom(place.quote, 2000)
  const isPerson = from === 'person'
  // Nothing of ours on trust ever stands in the words of a person, so this comes first.
  const trust = isPerson ? ''
    : !source ? `Source not found. The AI named "${id}".`
    : !source.known ? 'The AI named this source. Nobody has checked it.'
    : quote && place.checked ? 'This quotation is in the source. Check that it supports the sentence.'
    : 'From this app\'s own sources. We have not checked that it says this.'
  const kids: Part[] = []
  // A page has no quotation marks only when it is numbers, such as "14 to 16" or "iv".
  if (page) kids.push(el('p', [ours('Page'), ' ', apart(isPerson || /^(?:[\p{Nd}ivxlcdm\s\-–,.]|\bto\b)+$/iu.test(page) ? page : quoted(page))]))
  if (quote) kids.push(el('blockquote', finish([quote]), { dir: directionOf([quote]) }))
  if (trust) kids.push(el('p', [trust], { class: 'ubc-trust', lang: 'en' }))
  if (ways[0]) kids.push(el('p', ways))
  return el('div', kids, { class: 'ubc-place', 'data-place': `${number}` })
}

/** What a card shows for one mark: the source, and the one place that the mark names. An id or a place that no mark can have gives nothing, and so does a note that a person did not write. It has the same parts as the list, but no ids and no links back. */
export function sourceParts(id: string, place: number, options: ProseOptions): Part[] {
  if (typeof id !== 'string' || !/^[\w.-]{1,64}$/.test(id) || !Number.isInteger(place) || place < 1 || place > 999) return []
  const source = sourcesById(options).get(id)
  if (!source && options.from === 'person') return []
  return [...(source ? headOf(source, options) : []), placeOf(id, source, place, options)]
}

/**
 * The list of what these marks name, with its heading, or nothing. Each place that a mark names has its own element, with its number, so our
 * words on trust are always about that place.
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
  return [el(`h${heading}`, [options.from === 'person' ? 'Notes' : 'Sources'], { lang: 'en' }), el('ol', items)]
}

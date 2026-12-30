// The list of what a text cites. For a model it is ours, with our words on what the app checked, and it stands outside the text.
// For a person it is the notes of that person, at the end of the text, with no word of ours on trust.
import { link, linkAttrs, listedAddress, mostAddress, readAddress, readLinks } from './address.ts'
import { admit, Intake, noSize, ours, type Budget, type Passed } from './budget.ts'
import type { Mark, ProseOptions } from './markdown.ts'
import { clean, cut, directionOf, el, isBlank, ownOf, push, tidy, withoutHidden } from './part.ts'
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
const quotes =
  /['‘’‚‛′ˊˋʹʼʽ´׳＇](?:[\u200c\u200d]*['‘’‚‛′ˊˋʹʼʽ´׳＇])+|[“”„‟"«»❝❞❠〝〞〟〃＂″‶ˮʺ˝˶״\u{1f676}-\u{1f678}]/gu
const inQuotes = (words: string) => words.replace(quotes, '"')
/** A title, a writer, a page or a quotation. One with no letter and no digit, such as "-…", says nothing, so it is none. */
const wordsFrom = (words: string | undefined, most: number) => {
  const all = clean(words ?? '', most, '…', true)
  return isBlank(all) || !/[\p{L}\p{N}]/u.test(all) ? '' : all
}
const label = (words: 'By' | 'Page' | '(opens in a new tab)') => el('span', [ours(words)], { lang: 'en' })
/** Children with no two texts side by side. */
const joined = (parts: Passed[]): Passed[] => push([], parts)

/** Whether the address of a source that is no link shows. An AI can write any words in it, so only a plain address does. */
export const isShown = (address: string) => /^https?:\/\/\S+$/i.test(address) && address === withoutHidden(address)

/** The most characters of each part of a source. */
const most = { title: 300, by: 200, page: 40, quote: 500 }
/** The most places in one list. */
const mostPlaces = 200

/** A source that the text names, the places in it that the marks name, and the links back to those marks. */
type Entry = { id: string; places: { number: number; ways: Passed[] }[] }

/**
 * The parts of these sources, for a list or for a card. All words of a writer pass `admit`. The titles come first, then writers and pages, and
 * then the quotations with the room that is left. Our own sentences have their place always, and do not count.
 */
function partsOf(entries: Entry[], options: ProseOptions, budget: Budget): Passed[][] {
  const isPerson = options.from === 'person'
  const links = readLinks(options.links)
  const sources = sourcesById(options)
  /** Only the words of a person have no quotation marks: they stand in the text of that person. */
  const words = (text: string | undefined, name: keyof typeof most) =>
    isPerson ? wordsFrom(text, most[name]) : inQuotes(wordsFrom(text, most[name]))
  const line = (name: 'By' | 'Page', kids: Passed[], isPlain: boolean) =>
    el('p', [
      label(name),
      ours(isPlain ? ' ' : ' “'),
      el('bdi', kids, { dir: directionOf(kids) }),
      ...(isPlain ? [] : [ours('”')]),
    ])

  const titles = entries.map(({ id }) => {
    const source = sources.get(id)
    if (!source) return []
    const kids = admit(words(source.title, 'title') || id, budget, true)
    // With no room at all, the item keeps its number, our sentence and its way back.
    if (!kids) return []
    // Only the start of a long address is read, to show it as words. It is never a link: the start of an address is another address.
    const address = tidy(cut(source.href ?? '', mostAddress + 1))
    const to =
      (source.href ?? '').length > mostAddress
        ? undefined
        : source.known
          ? readAddress(address)?.href
          : listedAddress(address, links)
    const { parts, shown, isOwn } = link(kids, address, to)
    const isLink = to !== undefined && parts !== kids
    const place = shown && (isLink || isShown(address)) ? admit(shown, budget, false, 'small') : undefined
    // A link never stands without its site.
    const hasLink = isLink && (!shown || !!place)
    const title = hasLink
      ? [el('a', kids, linkAttrs(to, { ...(!isPerson && { target: '_blank' }), ...(isOwn && { dir: 'ltr' }) }))]
      : kids
    const dir = directionOf(kids)
    // The title stands apart, so its letters do not turn our marks and our words round.
    return [
      el(
        'p',
        joined([
          ...(isPerson ? [] : [ours('“')]),
          el('bdi', title, { dir }),
          ...(isPerson ? [] : [ours('”')]),
          ...(place ? [ours(' '), el('small', joined([ours('('), ...place, ours(')')]), { dir: 'ltr' })] : []),
          ...(hasLink && !isPerson ? [ours(' '), label('(opens in a new tab)')] : []),
        ]),
        { dir },
      ),
    ]
  })
  const writers = entries.map(({ id, places }) => {
    const source = sources.get(id)
    const by = admit(words(source?.by, 'by'), budget)
    return {
      by,
      pages: places.map(({ number }) => {
        const page = words(ownOf(source?.places?.[number - 1]).page, 'page')
        const kids = admit(page, budget)
        // A page has no quotation marks only when it is numbers, such as "14 to 16" or "iv".
        return kids && line('Page', kids, isPerson || /^(?:[\p{Nd}ivxlcdm\s\-–,.]|\bto\b)+$/iu.test(page))
      }),
    }
  })
  return entries.map(({ id, places }, n) => {
    const source = sources.get(id)
    const { by, pages } = writers[n]!
    return [
      ...titles[n]!,
      ...(by ? [line('By', by, isPerson)] : []),
      ...places.map(({ number, ways }, m) => {
        const place = ownOf(source?.places?.[number - 1])
        const quote = words(place.quote, 'quote')
        const kids = admit(quote, budget)
        const trust = !source
          ? ours(`Source not found. The AI named "${id}".`)
          : !source.known
            ? ours('The AI named this source. Nobody has checked it.')
            : quote && !kids
              ? ours("From this app's own sources. There is no room for the quotation.")
              : quote && place.checked
                ? ours('This quotation is in the source. Check that it supports the sentence.')
                : ours("From this app's own sources. We have not checked that it says this.")
        return el(
          'div',
          [
            ...(pages[m] ? [pages[m]] : []),
            ...(kids ? [el('blockquote', kids, { dir: directionOf(kids) })] : []),
            // Nothing of ours on trust ever stands in the words of a person.
            ...(isPerson ? [] : [el('p', [trust], { class: 'ubc-trust', lang: 'en' })]),
            ...(ways[0] ? [el('p', ways)] : []),
          ],
          { class: 'ubc-place', 'data-place': `${number}` },
        )
      }),
    ]
  })
}

/** What a card shows for one mark: the source, and the one place that the mark names. An id or a place that no mark can have gives nothing, and so does a note that a person did not write. It has the same parts as the list, but no ids and no links back. */
export function sourceParts(id: string, place: number, options: ProseOptions): Passed[] {
  if (typeof id !== 'string' || !/^[\w.-]{1,64}$/.test(id) || !Number.isInteger(place) || place < 1 || place > 999)
    return []
  if (options.from === 'person' && !sourcesById(options).has(id)) return []
  return partsOf([{ id, places: [{ number: place, ways: [] }] }], options, new Intake().rest(noSize()))[0]!
}

/**
 * The list of what these marks name, with its heading, or nothing. Each place that a mark names has its own element, with its number, so our
 * words on trust are always about that place. `budget` is what the text left.
 */
export function sourceList(marks: Mark[], options: ProseOptions, heading: number, budget: Budget): Passed[] {
  if (!marks[0]) return []
  const isPerson = options.from === 'person'
  const { key } = options
  const cited = new Map<string, { number: number; place: number }[]>()
  marks.forEach(({ source, place }, n) => {
    const all = cited.get(source)
    if (all) all.push({ place, number: n + 1 })
    else cited.set(source, [{ place, number: n + 1 }])
  })
  let room = mostPlaces
  let isWhole = true
  const entries: Entry[] = []
  for (const [id, all] of cited) {
    /** For each place, the links back. The first ten marks of a source have one. */
    const places = new Map<number, Passed[]>()
    all.forEach(({ number, place }, nth) => {
      if (!places.has(place) && !room) return void (isWhole = false)
      const ways = places.get(place) ?? []
      if (!places.has(place)) room--
      places.set(place, ways)
      if (!key || !ordinals[nth]) return
      if (ways[0]) ways.push(ours(' '))
      ways.push(
        el('a', [ours('Back')], {
          href: `#cite-${key}-${number}`,
          'aria-label': `Back to mark ${entries.length + 1}${all[1] ? `, ${ordinals[nth]}` : ''}`,
          lang: 'en',
        }),
      )
    })
    if (places.size) entries.push({ id, places: [...places].map(([number, ways]) => ({ number, ways })) })
  }
  const items = partsOf(entries, options, budget).map((parts, n) =>
    // A mark opens only the item of its own source. Two answers of an app can have one key by mistake, so the id is not enough.
    el('li', parts, { ...(key && { id: `source-${key}-${n + 1}` }), 'data-source': entries[n]!.id }),
  )
  const rest = isPerson
    ? el('p', [ours('…')])
    : el('p', [ours('The rest of the list is left out, because it is too long.')], { lang: 'en' })
  return [
    el(`h${heading}`, [ours(isPerson ? 'Notes' : 'Sources')], { lang: 'en' }),
    el('ol', items),
    ...(isWhole ? [] : [rest]),
  ]
}

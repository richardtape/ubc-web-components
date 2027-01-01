// What the tests of GUIDE.md and EXTRAS.md share. Each fault is a sentence that says what to write, and where.
import { tagShape, type ElementDoc, type Entry } from '../scripts/manifest.ts'

/** Names of HTML and of JavaScript, and not of an element. */
const ofTheWeb =
  `code class input label legend slot table textarea th thead fieldset disabled checked value scope location autocomplete maxlength form method required
  data-mark data-sort right partly wrong id event customElements whenDefined then detail null true false Date`.split(
    /\s+/,
  )
/** For EXTRAS.md: each element of HTML, the attributes that any element can have, and a few names of JavaScript. An app writes data-ubc-more on its own button.
 * The third last line has the functions of our server, and what they take.
 * Other attributes are not here, such as "size", because an extra can have a setting with that name. */
const ofHtml =
  `a abbr address area article aside audio b base bdi bdo blockquote body br button canvas caption cite code col colgroup data datalist dd del details
  dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label legend li link
  main map mark math menu meta meter nav noscript object ol optgroup option output p picture pre progress q rp rt ruby s samp script search section select slot small
  source span strong style sub summary sup svg table tbody td template textarea tfoot th thead time title tr track u ul var video wbr
  data-note data-at data-before data-after data-ubc-more data-card data-choices data-choice preventDefault round aria-label aria-labelledby aria-describedby aria-hidden autofocus class dir hidden id inert lang role tabindex translate
  markdownToHtml notesToHtml turnsToHtml startReply res ids sent reply add end turns links message fetch detail request answer quoteIsIn quote sourceText sources checked options key
  target src srcset alt href type datetime await document querySelector addEventListener requestSubmit submit noValidate reset`.split(
    /\s+/,
  )

const wordsOf = (code: string) => code.match(/(?<![\w-])[A-Za-z][\w-]*/g) ?? []
const spansOf = (section: string) =>
  [...section.replace(/```[\s\S]*?```/g, '').matchAll(/`([^`]+)`/g)].map((match) => match[1]!)
const ownOf = ({ attributes, members, events, slots }: ElementDoc) =>
  // The slot with no name has no name to look for. The examples show it.
  [...attributes, ...members.filter(({ attribute }) => !attribute), ...events, ...slots]
    .map(({ name }) => name)
    .filter(Boolean)
const typeOf = ({ type }: Entry) => type?.text ?? ''

/** The sections of a guide, by the name of their element. */
export const sectionsOf = (text: string) =>
  new Map(
    text
      .split(/^## /m)
      .slice(1)
      .map((part) => [part.slice(0, part.indexOf('\n')), part] as const),
  )

/** What the element has, and the section does not name in code. */
export function notNamed(section: string, element: ElementDoc): string[] {
  const named = new Set(spansOf(section).flatMap(wordsOf))
  return ownOf(element).filter((name) => !named.has(name))
}

/** What the section names in code, and the element does not have. `others` are more names that are right. */
export function notThere(section: string, element: ElementDoc, others: readonly string[] = []): string[] {
  const { tagName, attributes, members, events, slots } = element
  const spans = spansOf(section)
  const types = [...attributes, ...members, ...events].flatMap((entry) => wordsOf(typeOf(entry)))
  const known = new Set([
    ...ownOf(element),
    ...types,
    ...ofTheWeb,
    ...others,
    tagName,
    tagName.slice(tagName.indexOf('-') + 1),
  ])
  // The words in quotes are values, and [^week3] is a mark in a text. So only the names are left.
  const names = spans
    .flatMap((span) => wordsOf(span.replace(/"[^"]*"|'[^']*'|\[\^[^\]]*\]/g, '')))
    .filter((name) => !known.has(name))
  const values = [...spans.join(' ').matchAll(/([\w-]+)="([^"]*)"/g)]
    .filter(([, name, value]) => {
      if (name === 'slot') return !slots.some((slot) => slot.name === value)
      const type = typeOf(attributes.find((each) => each.name === name) ?? { name: '' })
      return type.includes('"') && !type.includes(`"${value}"`)
    })
    .map(([written]) => written)
  return [...names, ...values]
}

/** The most characters of one section of EXTRAS.md. An agent reads one section, with SKILL.md. */
const most = 1000
/** An extra that needs more, and why. */
const mostOf: Record<string, number> = {
  'ubc-plot': 1300, // four kinds that each read a table in their own way, and what a table cannot have
  'ubc-upload': 1300, // its server must be safe, also when an agent reads only this
  'ubc-record': 1300, // a voice of a person, which must not be lost, or reach another person
  'ubc-pick': 1300, // a search on a server, which must not give a name to the wrong person
  'ubc-notes': 1300, // a script that sends a note must not take the words that a person writes meanwhile
  'ubc-question': 1300, // four kinds, each with its own HTML, and a server that must keep the right answers
  'ubc-flashcards': 1300, // four layouts, and an app that chooses the next card or waits for its server
  'ubc-speak': 1300, // a voice is private, and a wrong app sends it to a company or loses it
}
const write = 'Write it in pages/EXTRAS.md, then run `npm run docs`.'

/** The sections at the end of EXTRAS.md that are no element: HTML that theme.css gives a look. Add the heading of a new one here. */
export const patterns = ['Chat server', 'Join code', 'Steps']

/** The most characters of EXTRAS.md. An agent needs one section of it, so it can be longer than GUIDE.md. A faculty needs room for an extra of its own.
 * On 2026-12-31 it went from 20,000 to 21,000 for ubc-flashcards, a new extra: Rich prefers a higher limit over cut words. Then it went to
 * 24,000, because three elements left the core, and their sections came from GUIDE.md. */
const mostInAll = 24_000

/** What is wrong with what SKILL.md says of the extras. An agent that does not see the name of an extra there makes its own. */
export function faultsOfSkill(text: string, extras: Record<string, string>): string[] {
  const ours = Object.keys(extras).filter((tag) => tag.startsWith('ubc-'))
  if (!ours.length)
    return /extra/i.test(text) ? ['SKILL.md speaks of extras, and this version has none of ours. Remove that.'] : []
  return [
    ...ours
      .filter((tag) => !new RegExp(`${tag}(?![\\w-])`).test(text))
      .map(
        (tag) =>
          `SKILL.md does not name ${tag}. Write in SKILL.md what it is for, with its tag, and that EXTRAS.md has more.`,
      ),
    ...(text.split('EXTRAS.md').length === 2 ? [] : ['SKILL.md must name EXTRAS.md one time, with the extras.']),
  ]
}

/** What is wrong with EXTRAS.md. `elements` is the whole reference, and `extras` is the list of src/extras.ts. `others` are more names that exist, and
 * `ofHtmlOnly` are the headings of the patterns. */
export function faultsOfExtras(
  text: string,
  elements: readonly ElementDoc[],
  extras: Record<string, string>,
  others: readonly string[] = [],
  ofHtmlOnly: readonly string[] = [],
): string[] {
  const faults: string[] = []
  if (text.length > mostInAll)
    faults.push(
      `EXTRAS.md has ${text.length} characters, and ${mostInAll} is the most. Make the longest sections of pages/EXTRAS.md shorter.`,
    )
  const sections = sectionsOf(text)
  const tags = elements.map(({ tagName }) => tagName)
  for (const tag of Object.keys(extras)) {
    if (!tagShape.test(tag))
      faults.push(`src/extras.ts: "${tag}" is not a tag as ${tagShape} in scripts/manifest.ts says.`)
    const element = elements.find(({ tagName }) => tagName === tag)
    if (!element) {
      faults.push(
        `src/extras.ts has "${tag}", and no file in src/elements/ has "@element ${tag}" in its comment. Write the element, or remove the line.`,
      )
      continue
    }
    const section = sections.get(tag)
    if (!section) {
      faults.push(
        `EXTRAS.md has no section "## ${tag}": what it is for, "Do not use it" for what, the smallest example, its settings, data and events. ${write}`,
      )
      continue
    }
    const limit = mostOf[tag] ?? most
    if (section.length > limit)
      faults.push(
        `EXTRAS.md, ${tag}: the section has ${section.length} characters, and ${limit} is the most. Move words to pages/${tag}.html.`,
      )
    if (!section.includes('```'))
      faults.push(
        `EXTRAS.md, ${tag}: there is no example. Put <!-- part <file of examples/> | <first text> | <last text> --> in pages/EXTRAS.md.`,
      )
    if (!/\bDo not use it\b/.test(section))
      faults.push(`EXTRAS.md, ${tag}: nothing says when not to use it. Write a sentence that starts "Do not use it".`)
    const missing = notNamed(section, element).filter((name) => name !== 'ubc-refit') // the stage listens for it, and an app does not
    if (missing.length) faults.push(`EXTRAS.md, ${tag}: the section does not name ${missing.join(', ')}. ${write}`)
    const wrong = notThere(section, element, [...tags, ...ofHtml])
    if (wrong.length)
      faults.push(
        `EXTRAS.md, ${tag}: the element does not have ${wrong.join(', ')}. Correct the name in pages/EXTRAS.md. If it is an attribute of HTML or a name of JavaScript, add it to ofHtml in tests/guides.ts.`,
      )
  }
  for (const name of ofHtmlOnly) {
    const section = sections.get(name)
    if (!section)
      faults.push(`EXTRAS.md has no section "## ${name}", and \`patterns\` in tests/guides.ts has it. ${write}`)
    else if (section.length > most)
      faults.push(
        `EXTRAS.md, ${name}: the section has ${section.length} characters, and ${most} is the most. Move words to its page in pages/.`,
      )
    else if (!section.includes('```')) faults.push(`EXTRAS.md, ${name}: there is no example. ${write}`)
  }
  for (const name of sections.keys())
    if (!(name in extras) && !ofHtmlOnly.includes(name))
      faults.push(
        `EXTRAS.md has a section "## ${name}", and src/extras.ts has no such extra. Add the line there, or remove the section from pages/EXTRAS.md. A pattern that is only HTML goes into \`patterns\` in tests/guides.ts.`,
      )

  // A name with one of our prefixes, or with the prefix of an extra, is a tag, an event or a named value.
  const prefixes = new Set(['ubc', ...Object.keys(extras).map((tag) => tag.split('-')[0]!)])
  const real = new Set([...tags, ...elements.flatMap(({ events }) => events.map(({ name }) => name)), ...others])
  const written = [...text.matchAll(/(?<![\w-])(?:--)?([a-z]+)-[\w-]+/g)]
    .filter((match) => prefixes.has(match[1]!))
    .map(([name]) => name)
  for (const name of new Set(written))
    if (!real.has(name))
      faults.push(
        `EXTRAS.md names ${name}, and there is no such element, event or named value. Correct it in pages/EXTRAS.md.`,
      )
  return faults
}

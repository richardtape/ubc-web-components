// What the tests of SKILL.md and guide/ share. Each fault is a sentence that says what to write, and where.
import { tagShape, type ElementDoc, type Entry } from '../scripts/manifest.ts'

/** Names of HTML and of JavaScript, and not of an element. */
const ofTheWeb =
  `code class input label legend slot table textarea th thead fieldset disabled checked value scope location autocomplete maxlength form method required
  data-mark data-sort right partly wrong id event customElements whenDefined then detail null true false Date`.split(
    /\s+/,
  )
/** For an extra and a pattern: each element of HTML, the attributes that any element can have, and a few names of JavaScript. An app writes data-ubc-more on its own button.
 * The fourth last line has the functions of our server, and what they take. The third last is for maths, molecules and diagrams: a code of HTML, two commands of LaTeX, what an app writes around them, the names of two fences, a part of a page of the docs, and the folder and the kind of a stylesheet. The last one ends with the names in the data of ubc-plot.
 * Other attributes are not here, such as "size", because an extra can have a setting with that name. */
const ofHtml =
  `a abbr address area article aside audio b base bdi bdo blockquote body br button canvas caption cite code col colgroup data datalist dd del details
  dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label legend li link
  main map mark math menu meta meter nav noscript object ol optgroup option output p picture pre progress q rp rt ruby s samp script search section select slot small
  source span strong style sub summary sup svg table tbody td template textarea tfoot th thead time title tr track u ul var video wbr
  data-note data-at data-before data-after data-ubc-more data-card data-choices data-choice preventDefault round aria-label aria-labelledby aria-describedby aria-hidden autofocus class dir hidden id inert lang role tabindex translate
  guide name data-max-files upload-server chat-server question-server md action formaction formnovalidate enctype upload-id assetsDir markdownToHtml notesToHtml turnsToHtml startReply res ids sent reply add end turns links message fetch detail request answer quoteIsIn quote sourceText sources checked options key
  lt quot ce pu content-server data-formulas data-molecules data-diagrams equation-2 mermaid smiles choices content css
  ui js target src srcset alt href type datetime await document querySelector addEventListener requestSubmit submit noValidate reset inputmode Unit series points values`.split(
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

/** The files of guide/, by their title: the tag of an element, or the name of a pattern. Each text has its title first, without the `#`. */
export const titled = (texts: readonly string[]) =>
  new Map(texts.map((text) => [/^# (.+)$/m.exec(text)?.[1] ?? '', text.replace(/^# /, '')] as const))
/** The name of the file for a title. */
export const fileOf = (title: string) => `${title.toLowerCase().replaceAll(' ', '-')}.md`
/** What a person wrote of a file. The build adds the part “More”. */
export const written = (text: string) => text.split(/^## More$/m)[0]!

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

/** The most characters that a person writes in one file of guide/. An agent reads one file for each element that it uses, with SKILL.md. */
const most = 1000
/** An extra or a pattern that needs more, and why. */
const mostOf: Record<string, number> = {
  'ubc-chart': 1100, // the Pause button of bars that change
  'ubc-timer': 1700, // what closes at the end, and how the page sends half an answer
  'ubc-plot': 1600, // four kinds that each read a table in their own way, and what a table cannot have
  'ubc-upload': 2900, // two forms: files alone, and files with words. Its server has a file of its own
  'Upload server': 2500, // a wrong server loses files, or gives them to another person
  Look: 6000, // the base values, which each app that wants its own look needs
  'Chat server': 3900, // a reply that streams, stops and fails, with its sources: agents read the whole server for it
  'ubc-chat': 1200, // where the sources of each layout are
  'ubc-prose': 1200, // a source that an AI made up must not become a link
  'Question server': 1900, // a wrong server shows the right answers, or takes the answers of another person
  'ubc-menu': 1300, // a menu in the row of a table, which an agent from outside did not find
  'ubc-record': 1300, // a voice of a person, which must not be lost, or reach another person
  'ubc-pick': 1300, // a search on a server, which must not give a name to the wrong person
  'ubc-notes': 1300, // a script that sends a note must not take the words that a person writes meanwhile
  'ubc-question': 1400, // four kinds, each with its own HTML, and a server that must keep the right answers
  'ubc-formula': 1300, // a stylesheet that each page needs, and when nothing loads the script
  'ubc-molecule': 1300, // the same, ten settings, and what gives the answer of a question away
  'ubc-diagram': 1300, // the same, and ten settings
  'Content server': 1300, // four functions, and HTML that an app must not escape
  'ubc-flashcards': 1300, // four layouts, and an app that chooses the next card or waits for its server
  'ubc-speak': 1300, // a voice is private, and a wrong app sends it to a company or loses it
}
const write = (title: string) => `Write it in pages/guide/${fileOf(title)}, then run \`npm run docs\`.`

/** The files of guide/ that are no element: HTML that theme.css gives a look, and the server of a chat. Add the title of a new one here. */
export const patterns = [
  'Chat server',
  'Content server',
  'Join code',
  'Look',
  'Question server',
  'Steps',
  'Upload server',
]

/** What is wrong with what SKILL.md says of the extras. An agent that does not see the name of an extra there makes its own. */
export function faultsOfSkill(text: string, extras: Record<string, string>): string[] {
  const ours = Object.keys(extras).filter((tag) => tag.startsWith('ubc-'))
  if (!ours.length)
    return /extra/i.test(text) ? ['SKILL.md speaks of extras, and this version has none of ours. Remove that.'] : []
  return [
    ...ours
      .filter((tag) => !new RegExp(`${tag}(?![\\w-])`).test(text))
      .map((tag) => `SKILL.md does not name ${tag}. Write in SKILL.md what it is for, with its tag.`),
    ...(text.includes('`guide/<tag>.md`') ? [] : ['SKILL.md must say to read `guide/<tag>.md` of each element.']),
  ]
}

/** What is wrong with the files of guide/ for the extras and the patterns. `sections` has each text by its title, `elements` is the whole reference, and
 * `extras` is the list of src/extras.ts. `others` are more names that exist, and `ofHtmlOnly` are the titles of the patterns. */
export function faultsOfGuide(
  sections: ReadonlyMap<string, string>,
  elements: readonly ElementDoc[],
  extras: Record<string, string>,
  others: readonly string[] = [],
  ofHtmlOnly: readonly string[] = [],
): string[] {
  const faults: string[] = []
  const tags = elements.map(({ tagName }) => tagName)
  for (const tag of Object.keys(extras)) {
    const file = `guide/${fileOf(tag)}`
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
        `There is no ${file}: what the element is for, "Do not use it" for what, the smallest example, its settings, data and events. ${write(tag)}`,
      )
      continue
    }
    const limit = mostOf[tag] ?? most
    const { length } = written(section)
    if (length > limit)
      faults.push(
        `${file} has ${length} characters, and ${limit} is the most. Move words of pages/${file} to pages/${tag}.html.`,
      )
    if (!section.includes('```'))
      faults.push(
        `${file}: there is no example. Put <!-- part <file of examples/> | <first text> | <last text> --> in pages/${file}.`,
      )
    if (!/\bDo not use it\b/.test(section))
      faults.push(`${file}: nothing says when not to use it. Write a sentence that starts "Do not use it".`)
    const missing = notNamed(section, element).filter((name) => name !== 'ubc-refit') // the stage listens for it, and an app does not
    if (missing.length) faults.push(`${file} does not name ${missing.join(', ')}. ${write(tag)}`)
    const wrong = notThere(section, element, [...tags, ...ofHtml, 'ubc', extras[tag]!])
    if (wrong.length)
      faults.push(
        `${file}: the element does not have ${wrong.join(', ')}. Correct the name in pages/${file}. If it is an attribute of HTML or a name of JavaScript, add it to ofHtml in tests/guides.ts.`,
      )
  }
  for (const name of ofHtmlOnly) {
    const file = `guide/${fileOf(name)}`
    const section = sections.get(name)
    if (!section) faults.push(`There is no ${file}, and \`patterns\` in tests/guides.ts has "${name}". ${write(name)}`)
    else if (section.length > (mostOf[name] ?? most))
      faults.push(
        `${file} has ${section.length} characters, and ${mostOf[name] ?? most} is the most. Move words to its page in pages/.`,
      )
    else if (!section.includes('```')) faults.push(`${file}: there is no example. ${write(name)}`)
  }
  for (const name of sections.keys())
    if (!(name in extras) && !ofHtmlOnly.includes(name))
      faults.push(
        `guide/${fileOf(name)} has the title "${name}", and src/extras.ts has no such extra. Add the line there, or remove pages/guide/${fileOf(name)}. A pattern that is only HTML goes into \`patterns\` in tests/guides.ts.`,
      )

  // A name with one of our prefixes, or with the prefix of an extra, is a tag, an event or a named value.
  const prefixes = new Set(['ubc', ...Object.keys(extras).map((tag) => tag.split('-')[0]!)])
  const real = new Set([...tags, ...elements.flatMap(({ events }) => events.map(({ name }) => name)), ...others])
  for (const [title, text] of sections) {
    const names = [...text.matchAll(/(?<![\w-])(?:--)?([a-z]+)-[\w-]+/g)]
      .filter((match) => prefixes.has(match[1]!))
      .map(([name]) => name)
    for (const name of new Set(names))
      if (!real.has(name))
        faults.push(
          `guide/${fileOf(title)} names ${name}, and there is no such element, event or named value. Correct it in pages/guide/${fileOf(title)}.`,
        )
  }
  return faults
}

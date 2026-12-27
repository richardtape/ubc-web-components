// The three pages of an element: what each is called, where it is, and the headings of “Build with it”.

/** The line in pages/<tag>.html that ends the overview. What comes after it is “Build with it”. */
export const buildMark = /^<!-- build -->$/m

/** The headings of “Build with it”, in their order. Each element has all of them, so a developer learns the shape once. */
export const buildHeadings = [
  { id: 'smallest', title: 'The smallest example' },
  { id: 'layouts', title: 'Layouts' },
  { id: 'data', title: 'Data and events' },
  { id: 'server', title: 'What your server does' },
  { id: 'wrong', title: 'When things go wrong' },
  { id: 'keyboard', title: 'Keyboard and screen reader' },
  { id: 'no-script', title: 'Without the script' },
  { id: 'limits', title: 'Limits' },
]

/** One of the pages of an element. `kind` is the word in its address: ubc-upload-build.html. */
export type Part = { kind: 'overview' | 'build' | 'reference'; file: string; name: string }

/** The three pages of an element. The overview keeps the address that the one page had. */
export const partsOf = (tag: string): Part[] => [
  { kind: 'overview', file: `${tag}.html`, name: 'Overview' },
  { kind: 'build', file: `${tag}-build.html`, name: 'Build with it' },
  { kind: 'reference', file: `${tag}-reference.html`, name: 'Reference' },
]

/** A heading of a page, for its list of contents. */
export type Heading = { level: 2 | 3; id: string; title: string }

/** The headings of a page that have an id, in their order. */
export const headingsOf = (html: string): Heading[] =>
  [...html.matchAll(/<h([23]) id="([\w-]+)">(.*?)<\/h\1>/g)].map(([, level, id, title]) => ({
    level: Number(level) as 2 | 3,
    id: id!,
    title: title!,
  }))

/** Each id in a page, so that an old link to a part finds the page that has it now. */
export const idsOf = (html: string): string[] =>
  [...html.matchAll(/<(?!code\b)\w+\b[^>]* id="([\w-]+)"/g)]
    .map((match) => match[1]!)
    .filter((id) => !/^code-\d+$/.test(id))

/** What is wrong with the headings of “Build with it” in a page, as a sentence that says what to write. */
export function faultOfBuild(html: string): string {
  const found = headingsOf(html).filter(({ level }) => level === 2)
  const wanted = buildHeadings.map(({ id, title }) => `<h2 id="${id}">${title}</h2>`)
  const written = found.map(({ id, title }) => `<h2 id="${id}">${title}</h2>`)
  return written.join('\n') === wanted.join('\n')
    ? ''
    : `after <!-- build --> write these headings, in this order. For one that does not fit, say so in one line:\n${wanted.join('\n')}\nIt has:\n${written.join('\n')}`
}

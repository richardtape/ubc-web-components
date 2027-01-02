// Builds custom-elements.json, guide/ and docs/ from the source, the examples and pages/. Run `npm run docs`.
// Each page of docs/ gets a copy as Markdown beside it, and docs/llms.txt names the copies: they are for agents.
//
// A file in pages/ is the words of one page. In it, a comment puts something in its place:
//   <!-- live chart/live.html stage | New answers arrive -->   an example that runs, with its code. Its place is wide, phone, laptop or stage.
//   <!-- code whole/server.js -->                              the code of one file of examples/
//   <!-- part app/smallest.html | <link | <script -->        some lines of a file: from the first text to the last. Four texts give two parts.
//   <!-- values shared -->                                     the named values of one layer
//   <!-- values --ubc-join- -->                                the named values that begin with these words, when there are any
//   <!-- elements -->                                          the list of the elements
//   <!-- pair upload/stored.html wide | Stored files | <form | </form> -->  an example that runs, beside its lines from one text to another
//   <!-- find files homework -->                               more words that the search at the side finds this page by
//   <!-- markdown CHANGELOG.md -->                             one of our own Markdown files, as HTML, without its title
//   <!-- contents -->                                          gives the page the list “On this page”, of its headings with an id
//   <!-- checks -->                                            the accessibility checks of each element, from accessibility/results.json
//   <!-- results -->                                           each result of that file, with who made it and how
//   <!-- build -->                                             in the page of an element: the overview ends here, and “Build with it” starts.
//                                                              The build then makes three pages. scripts/docs/parts.ts has the headings.
// pages/guide/ has a file for each element and for each pattern: it is for an AI agent, which reads only the ones that it needs. They take only
// `part`. The build adds to the file of an element where its script and its long examples are, in scripts/docs/guides.ts. Change them there, and not in guide/.
// Three elements had one page with another address. The build writes a small page there, which leads each old link to its place.
// The page of an element becomes three pages: its overview, “Build with it”, and the reference with its documentation comment.
import { execFileSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { extras } from '../src/extras.ts'
import { listOf, marksOf, statesOf, tableOf } from './docs/checks.ts'
import { frame, frameIds, leadTo, type Entry, type Group, type Menu, type Page } from './docs/frame.ts'
import { htmlOf } from './docs/from-markdown.ts'
import { lookFileOf, moreOf, ownValuesOf, valueTableOf } from './docs/guides.ts'
import { markdownOf } from './docs/markdown.ts'
import { buildHeadings, buildMark, faultOfBuild, headingsOf, idsOf, partsOf as threePagesOf } from './docs/parts.ts'
import {
  elementsOf,
  makeManifest,
  nameOf,
  namedValues,
  wordsOf,
  type ElementDoc,
  type Entry as Named,
  type Value,
} from './manifest.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The marks that a documentation comment can have in a line: code, bold and emphasis. */
const inline = (text: string) =>
  text
    .split(/(`[^`]+`)/)
    .map((part) =>
      /^`[^`]+`$/.test(part)
        ? `<code>${escape(part.slice(1, -1))}</code>`
        : escape(part)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(\w[^*]*)\*/g, '<em>$1</em>'),
    )
    .join('')

/** The parts that a documentation comment can have: paragraphs, lists and tables. */
function block(text: string): string {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((part) => {
      const lines = part.split('\n')
      if (lines[0]!.startsWith('|')) {
        const [head, , ...rows] = lines.map((line) =>
          line
            .replace(/^\||\|$/g, '')
            .split('|')
            .map((cell) => inline(cell.trim())),
        )
        return table('', head!, rows)
      }
      let html = ''
      let words: string[] = []
      let isItem = false
      const end = () => {
        if (words.length)
          html += isItem ? `<li>${inline(words.join(' '))}</li>\n` : `<p>${inline(words.join(' '))}</p>\n`
        words = []
      }
      for (const line of lines) {
        const starts = /^- /.test(line)
        const goesOn = isItem && /^\s/.test(line)
        if (starts || (!goesOn && isItem)) {
          end()
          if (starts !== isItem) html += starts ? '<ul>\n' : '</ul>\n'
          isItem = starts
        }
        words.push(line.replace(/^- /, '').trim())
      }
      end()
      return html + (isItem ? '</ul>\n' : '')
    })
    .join('')
}

/** A table that shows as blocks on a phone. The first cell of a row names it. */
const table = (
  labelledBy: string,
  head: string[],
  rows: string[][],
) => `<ubc-table><table${labelledBy && ` aria-labelledby="${labelledBy}"`}>
<thead><tr>${head.map((cell) => `<th scope="col">${cell}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([first, ...cells]) => `<tr><th scope="row">${first}</th>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table></ubc-table>
`
const code = (text: string) => `<code>${escape(text)}</code>`

const valueTable = (labelledBy: string, values: Named[]) =>
  table(
    labelledBy,
    ['Name', 'What it sets', 'Without a change'],
    values.map(({ name, description, default: value }) => [code(name), inline(description!), code(value!)]),
  )

/** What a page is for: its first sentence. `name` is its file in pages/ without the ending, such as the tag of an element. */
const leadOf = (name: string) => /<p class="lead">(.*?\.)(?=\s|<)/.exec(read(`pages/${name}.html`))![1]!

/**
 * llms.txt: first the short guides, and then one line for each element and each page, with the address of its copy as Markdown.
 * `inThree` are the elements that have three pages, and a guide. `patterns` are the other files of guide/, by their path, with their text.
 */
function llmsOf(menu: Menu, inThree: Set<string>, patterns: [string, string][]): string {
  const words = (html: string) =>
    html
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
  const lineOf = ({ file, name, tag }: Entry): string => {
    const page = file.replace('.html', '')
    const lead = words(leadOf(page))
    return inThree.has(page)
      ? `- [${name}, ${tag}](../guide/${page}.md): ${lead} More: [look](../guide/look/${page}.md), [overview](${page}.md), [build](${page}-build.md), [reference](${page}-reference.md).`
      : `- [${name}${tag ? `, ${tag}` : ''}](${page}.md): ${lead}`
  }
  const groups = [{ title: 'Start', entries: menu.first }, ...menu.groups]
  return `# UBC Web Components

> ${words(leadOf('index'))}

## For an agent that builds an app
- [The map](../SKILL.md): What to load, each element, and which guide to read next.
${patterns.map(([path, text]) => `- [${/^# (.+)$/m.exec(text)![1]}](../${path}): ${/^# .+\n+(.+?\.)(?=\s)/.exec(text)![1]}`).join('\n')}

An element has one short guide below, which is enough for most pages. Its other pages are long: read only the part that you need. Each page of the docs has a copy as Markdown, and this file names them all.

${groups.map(({ title, entries }) => `## ${title}\n${entries.map(lineOf).join('\n')}`).join('\n\n')}
`
}

let count = 0
/** The kinds of content/. Each has its drawn examples in content/examples/<kind>/, and what a developer writes in source/ there. */
const ofContent = ['formula', 'molecule', 'diagram']
/** The file that the path of an example is. For one of these, the code of a page is its source, and not the drawing. */
function fileOf(path: string): string {
  const [kind = '', name = ''] = path.split('/')
  if (!ofContent.includes(kind)) return `examples/${path}`
  const source = `content/examples/${kind}/source/${name}`
  return existsSync(join(root, source)) ? source : `content/examples/${path}`
}

/** The most characters of a piece of code in a Markdown copy. Longer code is a file of docs/code/, and the copy has a link to it. */
const mostCode = 2000
const longCode = new Map<string, { file: string; isPart: boolean }>()
/** The source of each file of docs/code/, by its path there. */
const codeFiles = new Map<string, string>()
/** Keeps long code for the copies. The name of its file ends in .txt, so a browser shows the file as text. */
function keepLong(path: string, text: string, isPart: boolean): void {
  if (text.length <= mostCode) return
  const source = fileOf(path)
  const file = `code/${source.replace(/^(?:content\/)?examples\//, '')}.txt`
  codeFiles.set(file, source)
  longCode.set(text, { file, isPart })
}

/** A piece of code with the name of its file, and a button that copies it. `isPart` says that the file has more. */
function codeFigure(path: string, text: string, isPart = false): string {
  const name = path.split('/').at(-1)!
  keepLong(path, text.trimEnd(), isPart)
  const id = `code-${++count}`
  return `<figure class="code">
<figcaption><span>${name}</span> <button type="button" class="quiet" data-copy="${id}" aria-label="Copy ${name}" hidden>Copy</button></figcaption>
<pre><code id="${id}">${escape(text.trimEnd())}</code></pre>
</figure>
`
}

/** The code of one file, with a button that copies all of it. */
const codeOf = (path: string) => codeFigure(path, read(fileOf(path)))

/** The lines of a file from the first that has one text to the next that has another, with the spaces of the first line taken off each. */
function someOf(path: string, from: string, to: string): string {
  const lines = read(fileOf(path)).split('\n')
  const start = lines.findIndex((line) => line.includes(from))
  const end = lines.findIndex((line, at) => at >= start && line.includes(to))
  if (start < 0 || end < 0) throw new Error(`examples/${path} has no lines from "${from}" to "${to}"`)
  const spaces = /^ */.exec(lines[start]!)![0].length
  return lines
    .slice(start, end + 1)
    .map((line) => line.slice(Math.min(spaces, /^ */.exec(line)![0].length)))
    .join('\n')
}

/** Some lines of a file, with no spaces before them. `rest` is what a `part` comment says: the file, and the first and the last text of each part. */
function linesOf(rest: string, between = ''): string {
  const [path = '', ...ends] = rest.split(' | ')
  const lines = read(fileOf(path))
    .split('\n')
    .map((line) => line.trim())
  return ends
    .filter((_, i) => i % 2 === 0)
    .map((from, i) => {
      const start = lines.findIndex((line) => line.includes(from))
      const end = lines.findIndex((line, at) => at >= start && line.includes(ends[i * 2 + 1]!))
      if (start < 0 || end < 0) throw new Error(`examples/${path} has no lines from "${from}" to "${ends[i * 2 + 1]}"`)
      return lines.slice(start, end + 1).join('\n')
    })
    .join(`\n${between}\n`)
}

/** The scripts and stylesheets of its own that an example needs. For a page in a theme, that is the theme. */
const partsOf = (path: string) =>
  [...read(fileOf(path)).matchAll(/(?:src|href)="([\w-]+\.(?:js|css)|\.\.\/[\w-]+\.css)"/g)].map((match) =>
    posix.join(posix.dirname(path), match[1]!),
  )

function live(path: string, shape: string, words: string, isOpen: boolean): string {
  // The page is the same in each theme, so only the theme is worth reading.
  const codes = [...(path.startsWith('themes/') ? [] : [path]), ...partsOf(path)].map(codeOf).join('')
  return `<section class="example">
<h3>${words}</h3>
<div class="live ${shape}"><iframe src="examples/${path}" title="Example: ${escape(words)}" loading="lazy"></iframe></div>
<p class="alone"><a href="examples/${path}">Open this example alone</a></p>
${isOpen ? codes : `<details>\n<summary>Show the code</summary>\n${codes}</details>\n`}</section>
`
}

/** An example beside its code, for the overview of an element. The code is the part of the page from one text to another: the whole page is in “Build with it”. */
const pair = (path: string, shape: string, words: string, from: string, to: string) => `<div class="pair">
<div class="live ${shape}"><iframe src="examples/${path}" title="Example: ${escape(words)}" loading="lazy"></iframe></div>
${codeFigure(path, someOf(path, from, to), true)}</div>
<p class="alone"><a href="examples/${path}">Open this example alone</a></p>
`

/** The end of an overview: where the other two pages of the element are, and what “Build with it” has. */
const otherPages = (tag: string) => `<h2 id="pages">The other pages</h2>
<p><a href="${tag}-build.html">Build with it</a> has these parts:</p>
<ul class="columns">
${buildHeadings.map(({ id, title }) => `<li><a href="${tag}-build.html#${id}">${title}</a></li>`).join('\n')}
</ul>
<p><a href="${tag}-reference.html">Reference</a> lists each setting, event, slot, part and named value.</p>
`

/** The parts of the reference of an element. A part with nothing in it is left out. */
function reference(element: ElementDoc): string {
  const part = (
    id: string,
    title: string,
    words: string,
    head: string[],
    entries: Named[],
    row: (entry: Named) => string[],
  ) =>
    entries.length
      ? `<h3 id="${id}">${title}</h3>\n${words && `<p>${words}</p>\n`}${table(id, head, entries.map(row))}`
      : ''
  const type = (entry: Named) => code(entry.type?.text.replace(/\s*\|\s*/g, ' | ') ?? '')
  const properties = element.members.filter(({ kind, attribute }) => kind === 'field' && attribute === undefined)
  const methods = element.members.filter(({ kind }) => kind === 'method')
  const hasSwitch = element.attributes.some((entry) => entry.type?.text === 'boolean')
  const example = !element.attributes.length
    ? ''
    : hasSwitch
      ? `${element.attributes.find((entry) => entry.type?.text === 'boolean')!.fieldName} = true`
      : `${element.attributes[0]!.fieldName} = ${element.attributes[0]!.type!.text === 'number' ? '24' : "'…'"}`
  return `<h2 id="reference">Reference</h2>
${part(
  'attributes',
  'Settings',
  `Write these in the HTML, as attributes. In a script, each one is also a property: <code>element.${example}</code>. The value <code>null</code> removes it.${hasSwitch ? ' For a <code>boolean</code>, write the name alone in the HTML. To turn it off, remove it. The texts <code>"false"</code> and <code>"0"</code> are off too, and the console says so.' : ''}`,
  ['Name', 'Value', 'What it does'],
  element.attributes,
  (entry) => [
    `${code(entry.name)}${entry.fieldName === entry.name ? '' : `, in a script ${code(entry.fieldName!)}`}`,
    type(entry),
    inline(entry.description!),
  ],
)}
${part(
  'properties',
  'Data',
  'Set these in a script. They are not attributes.',
  ['Name', 'Type', 'What it does'],
  properties,
  (entry) => [code(entry.name), type(entry), block(entry.description!)],
)}
${part('methods', 'Methods', '', ['Name', 'What it does'], methods, (entry) => [
  code(`${'static' in entry ? `customElements.get('${element.tagName}').` : ''}${entry.name}()`),
  block(entry.description!),
])}
${part(
  'events',
  'Events',
  'Each event bubbles. Its data is in <code>event.detail</code>.',
  ['Name', 'Type', 'When it happens'],
  element.events,
  (entry) => [code(entry.name), type(entry), inline(entry.description!)],
)}
${part('slots', 'Slots', '', ['Slot', 'What goes in it'], element.slots, (entry) => [entry.name ? code(entry.name) : 'No name', inline(entry.description!)])}
${wordNames(element)}`
}

/** The names that the property `words` of an element takes, with what we say for each. */
function wordNames(element: ElementDoc): string {
  if (!element.members.some(({ name }) => name === 'words')) return ''
  const ours = wordsOf(`src/elements/${nameOf(element.tagName)}.ts`)
  if (!ours) throw new Error(`${element.tagName} has \`words\`, and no object \`defaults\` with our words`)
  return `<h3 id="word-names">Words</h3>
<p>Set <code>words</code> in a script, with only the names that you change. These are the names, and what we say.</p>
<p>${inline(ours.about)}</p>
${table(
  'word-names',
  ['Name', 'Our words'],
  ours.words.map(({ name, texts }) => [code(name), texts.map(escape).join('<br>')]),
)}`
}

function look(element: ElementDoc, values: Value[], elements: ElementDoc[]): string {
  const layer = ({ name }: Named) => values.find((value) => value.name === name)!.layer
  const own = ownValuesOf(element, values, elements)
  const shared = element.cssProperties.filter(
    (entry) => layer(entry) === 'shared' || (layer(entry) === 'element' && !own.includes(entry)),
  )
  const given = element.cssProperties.filter((entry) => layer(entry) === 'given')
  const base = element.cssProperties.filter((entry) => layer(entry) === 'base')
  const heads = (id: string, title: string, words: string, entries: Named[]) =>
    entries.length ? `<h3 id="${id}">${title}</h3>\n<p>${words}</p>\n${valueTable(id, entries)}` : ''
  return `<h2 id="look">Change its look</h2>
<p>Set a named value in your own stylesheet. <a href="look.html">The look</a> shows how, with an example.</p>
${heads('own-values', `Values of ${element.tagName}`, 'Each one changes only this element.', own)}
${heads('shared-values', 'Shared values that it uses', 'Each one also changes other parts of the page.', shared)}
<h3 id="base-values">Base values that it uses</h3>
<p>Each one changes the whole page. <a href="look.html#base">The look</a> tells what they set.</p>
<p>${base.map(({ name }) => code(name)).join(', ')}</p>
${heads('given-values', 'Values to read, and not to set', 'An element sets these for the elements inside it.', given)}
${
  element.cssParts.length
    ? `<h3 id="parts">Parts</h3>
<p>Use a part only when no named value does what you need. Write <code>${element.tagName}::part(${element.cssParts[0]!.name})</code> in your stylesheet.</p>
${table(
  'parts',
  ['Part', 'What it is'],
  element.cssParts.map((entry) => [code(entry.name), inline(entry.description!)]),
)}`
    : ''
}
`
}

/** The pages that are no element, by their group in the list at the side. Add the page of a new guide or pattern here. */
const guides: Group[] = [
  {
    title: 'Guides',
    entries: [
      { file: 'app.html', name: 'A whole app' },
      { file: 'chat.html', name: 'Conversations' },
      { file: 'safe-text.html', name: 'Safe text' },
      { file: 'question-server.html', name: 'A quiz and its server' },
      { file: 'look.html', name: 'The look' },
      { file: 'themes.html', name: 'Your own colours' },
      { file: 'accessibility-app.html', name: 'Accessibility in your app' },
      { file: 'changes.html', name: 'Changes' },
    ],
  },
  {
    title: 'Patterns',
    entries: [
      { file: 'join.html', name: 'Join code' },
      { file: 'times.html', name: 'Times to book' },
      { file: 'steps.html', name: 'Steps' },
    ],
  },
]
/** The address that a page had before its element got three pages, and the element. A small page there leads each old link to its place. */
export const oldPages: Record<string, string> = {
  'formula.html': 'ubc-formula',
  'molecule.html': 'ubc-molecule',
  'diagrams.html': 'ubc-diagram',
}
/** A part of an old page that the build makes now, with another id: the table of named values in the reference. */
const newIds = { values: 'own-values', colours: 'own-values' }
const first: Entry[] = [
  { file: 'index.html', name: 'Start here' },
  { file: 'accessibility.html', name: 'Accessibility' },
]

const h1Of = (words: string) => /<h1>(.*?)<\/h1>/.exec(words)![1]!
/** The name of an element in words: its h1 without the tag. The page of a new extra can have only the tag. */
const nameIn = (h1: string) => h1.replace(/\s*<code>.*?<\/code>/, '')
/** More words to find a page by, such as "homework" for the upload: <!-- find files homework --> in its source. */
const findOf = (file: string) => /^<!-- find (.+?) -->$/m.exec(read(`pages/${file}`))?.[1]

/** The list at the side of each page. An element is in the core, or its script loads when a page uses it. */
function menuOf(elements: ElementDoc[]): Menu {
  const entryOf = ({ tagName }: ElementDoc): Entry => {
    const name = nameIn(h1Of(read(`pages/${tagName}.html`)))
    return { file: `${tagName}.html`, name, ...(name !== tagName && { tag: tagName }) }
  }
  const [guide, ...others] = guides
  const groups = [
    guide!,
    { title: 'Core', entries: elements.filter(({ tagName }) => !(tagName in extras)).map(entryOf) },
    { title: 'Loaded when used', entries: elements.filter(({ tagName }) => tagName in extras).map(entryOf) },
    ...others,
  ]
  const withWords = (entry: Entry): Entry => ({ ...entry, find: findOf(entry.file) })
  return {
    first: first.map(withWords),
    groups: groups.map(({ title, entries }) => ({ title, entries: entries.map(withWords) })),
    version: (JSON.parse(read('package.json')) as { version: string }).version,
  }
}

/** The order of the elements in the docs: the page, what it shows, and what people send. A new element is last until it is here. An extra is never here: the extras are last. */
export const order = ['app', 'stage', 'table', 'choice', 'writing']

/** Every file that this script makes, by its path. A test compares them with the files on the disk. */
export async function build(): Promise<Map<string, string | Buffer>> {
  const files = new Map<string, string | Buffer>()
  const manifest = await makeManifest()
  const place = ({ tagName }: ElementDoc) => order.indexOf(nameOf(tagName)) + 1 || Infinity
  const elements = elementsOf(manifest).sort((a, b) => place(a) - place(b) || a.tagName.localeCompare(b.tagName))
  const values = namedValues()
  const examples = globSync('**/*.{html,js,css,json,svg}', { cwd: join(root, 'examples') })
    .filter((path) => !path.startsWith('look/'))
    .sort()
  files.set('custom-elements.json', `${JSON.stringify(manifest, null, 2)}\n`)

  // The examples in docs/ are the same pages, but they find theme.css and ubc.js with no server of their own.
  for (const path of examples) {
    if (path.endsWith('/server.js')) continue
    // An example of a chat, a timer, a menu, a new note, a long list or speaking needs a server. In docs/ a script answers in its place, and nobody copies that into an app.
    const text = read(`examples/${path}`).replace(
      /(?<=^ *)(?=<script type="module" src="(?:ask|seminar|delete|send|find|speak)\.js">)/m,
      '<script type="module" src="no-server.js"></script>\n  ',
    )
    const dist = `${'../'.repeat(path.split('/').length + 1)}dist/`
    const note = text.includes('src="/ui/ubc.js"')
      ? 'These two addresses are for this folder only. In your app, write /ui/theme.css and /ui/ubc.js.'
      : 'This address is for this folder only. In your app, write /ui/theme.css.'
    files.set(
      `docs/examples/${path}`,
      text
        .replaceAll('="/ui/', `="${dist}`)
        .replace(/^( *)(?=<link rel="stylesheet" href="\.\.\/)/m, `$1<!-- ${note} -->\n$1`),
    )
  }
  for (const path of globSync('**/*.{png,jpg,webp}', { cwd: join(root, 'examples') }))
    if (!path.startsWith('look/')) files.set(`docs/examples/${path}`, readFileSync(join(root, 'examples', path)))
  // Maths, molecules and diagrams. docs/ has only the pages that a server drew, so it has no script of content/. A page that draws in the browser is
  // left out: it has one of the elements with only text, or a script of its own. content.css and the maths font are once, in docs/content/.
  execFileSync(process.execPath, [join(root, 'content/scripts/build.ts')], { stdio: ['ignore', 'ignore', 'inherit'] })
  const built = join(root, 'content/dist/content')
  const styles = readFileSync(join(built, 'content.css'), 'utf8')
  const font = /url\("([^"]+\.woff2)"\)/.exec(styles)![1]!
  /** The font of docs/, under the name that content.css asks for. */
  const fontOfDocs = join(built, font)
  files.set('docs/content/content.css', styles)
  files.set(`docs/content/${font}`, readFileSync(fontOfDocs))
  files.set('docs/content/stix-two-math-OFL.txt', readFileSync(join(built, 'stix-two-math-OFL.txt')))
  for (const kind of ofContent)
    for (const name of globSync('*.html', { cwd: join(root, 'content/examples', kind) }).sort()) {
      const text = read(`content/examples/${kind}/${name}`)
      if (/<ubc-(?:formula|molecule|diagram)\b[^>]*>[^<]|<script type="module" src="[\w-]+\.js"/.test(text)) continue
      const note =
        'These addresses are for this folder only. This folder has no content.js. In your app, write /ui/theme.css, /ui/ubc.js, /ui/content/content.css and /ui/content/content.js.'
      files.set(
        `docs/examples/${kind}/${name}`,
        text
          .replace(/^ *<script type="module" src="\/ui\/content\/content\.js"><\/script>\n/m, '')
          .replaceAll('="/ui/content/', '="../../content/')
          .replaceAll('="/ui/', '="../../../dist/')
          // content.js makes a stop for the keyboard of each wide diagram, and it is not here. Firefox and Chrome do it alone, and Safari does not.
          .replace(
            /<div class="ubc-scroll">(?=<div class="ubc-drawing" role="img" aria-label="([^"<>]*)"><svg xmlns="[^"]*" class="ubc-dia-)/g,
            '<div class="ubc-scroll" tabindex="0" role="region" aria-label="$1">',
          )
          .replace(/^( *)(?=<link rel="stylesheet" href="\.\.\/)/m, `$1<!-- ${note} -->\n$1`),
      )
      for (const [, sheet] of text.matchAll(/href="([\w-]+\.css)"/g))
        files.set(`docs/examples/${kind}/${sheet}`, read(`content/examples/${kind}/${sheet}`))
    }

  for (const name of ['docs.css', 'docs.js', 'moved.js']) files.set(`docs/${name}`, read(`pages/${name}`))

  /** The text of a file of pages/guide/, with the code and the tables in their places. */
  const guideOf = (source: string) =>
    read(source)
      .replace(/^<!-- part (.*?) -->$/gm, (_, rest: string) => {
        const kind = /\.(\w+)(?: |$)/.exec(rest)![1]!
        // An agent must see that lines of the example are left out here.
        const code = rest.includes(' | ') ? linesOf(rest, '…') : read(fileOf(rest)).trimEnd()
        return `\`\`\`${kind}\n${code}\n\`\`\``
      })
      .replace(/^<!-- values (\w+) ?(.*?) -->$/gm, (_, layer: string, rest: string) => {
        const starts = rest.split(' ')
        const some = values.filter(
          (each) => each.layer === layer && starts.some((start) => each.name.startsWith(start)),
        )
        return valueTableOf(some, layer === 'base')
      })
  for (const source of globSync('pages/guide/*.md', { cwd: root }).sort()) {
    const text = guideOf(source)
    const element = elements.find(({ tagName }) => text.startsWith(`# ${tagName}\n`))
    files.set(source.slice('pages/'.length), element ? text + moreOf(element) : text)
  }
  /** How often our examples set each named value. */
  const uses = new Map<string, number>()
  for (const path of examples.filter((each) => each.endsWith('.css')))
    for (const [name] of read(`examples/${path}`).matchAll(/--[a-z]+-[\w-]+(?=:)/g))
      uses.set(name, (uses.get(name) ?? 0) + 1)
  for (const element of elements) {
    const { tagName } = element
    const own = ownValuesOf(element, values, elements)
    // ubc-table shares its values with each ordinary table, and an app looks for them here.
    const named = element.cssProperties.filter((each) => own.includes(each) || each.name.startsWith(`--${tagName}-`))
    const shared = element.cssProperties.filter(
      (each) =>
        !named.includes(each) && !['base', 'given'].includes(values.find(({ name }) => name === each.name)!.layer),
    )
    const recipe = `pages/guide/look/${tagName}.md`
    files.set(
      `guide/look/${tagName}.md`,
      lookFileOf(element, named, existsSync(join(root, recipe)) ? guideOf(recipe) : '', uses, shared),
    )
  }

  const menu = menuOf(elements)
  /** A page, and its copy as Markdown for an agent. */
  const put = (page: Page) => {
    const taken = idsOf(page.content).filter((id) => frameIds.includes(id))
    if (taken.length)
      throw new Error(
        `pages/ for docs/${page.file}: the frame of each page has the id "${taken[0]}". Give this part another id.`,
      )
    files.set(`docs/${page.file}`, frame(page))
    files.set(`docs/${page.file.replace(/\.html$/, '.md')}`, markdownOf(page.content, longCode))
  }
  const inThree = new Set<string>()
  /** The guides that are not for one element. */
  const patterns = [...files].filter(
    (each): each is [string, string] =>
      /^guide\/[\w-]+\.md$/.test(each[0]) && !elements.some(({ tagName }) => each[0] === `guide/${tagName}.md`),
  )
  const names = new Map(
    menu.groups.flatMap(({ entries }) => entries.map(({ file, name }) => [file.replace('.html', ''), name])),
  )
  const states = statesOf(elements.map(({ tagName }) => tagName))
  const inMenu = [...menu.first, ...menu.groups.flatMap(({ entries }) => entries)].map(({ file }) => file)
  for (const source of globSync('pages/*.html', { cwd: root }).sort()) {
    const file = source.split('/').at(-1)!
    if (!inMenu.includes(file)) throw new Error(`${source}: add this page to \`guides\` in scripts/docs.ts`)
    const words = read(source)
    const element = elements.find(({ tagName }) => file === `${tagName}.html`)
    /** Puts the examples, the code and the tables in their places. Each page counts its own examples and pieces of code. */
    const filler = () => {
      count = 0
      let shown = 0
      const seen: string[] = []
      const fill = (text: string) =>
        text.replace(/^<!-- (\w+) ?(.*?) -->$/gm, (_, what: string, rest: string) => {
          const [where = '', title = '', from = '', to = ''] = rest.split(' | ')
          const [path = '', shape = 'wide'] = where.split(' ')
          if (what === 'find' || what === 'contents') return ''
          // The file without its title, because the page has one.
          if (what === 'markdown') return htmlOf(read(path).replace(/^# .*\n/, ''))
          if (what === 'checks') return tableOf(states, names, menu.version)
          if (what === 'results') return listOf(names, escape)
          if (what === 'live' || what === 'pair') seen.push(path)
          if (what === 'live') return live(path, shape, title, shown++ === 0 && element !== undefined)
          if (what === 'pair') return pair(path, shape, title, from, to)
          if (what === 'code') return codeOf(path)
          if (what === 'part') {
            const lines = linesOf(rest)
            keepLong(path, lines, true)
            return `<pre><code>${escape(lines)}</code></pre>`
          }
          if (what === 'values') {
            const some = values.filter(
              ({ layer, name }) => layer === path || (path.startsWith('--') && name.startsWith(path)),
            )
            return some.length ? valueTable(path.startsWith('--') ? 'look' : path, some) : ''
          }
          if (what === 'elements')
            return `<dl class="elements">\n${elements
              .map(
                ({ tagName }) =>
                  `<div><dt><a href="${tagName}.html">${names.get(tagName)}</a> <code>${tagName}</code></dt><dd>${leadOf(tagName)}</dd></div>`,
              )
              .join('\n')}\n</dl>`
          throw new Error(`${source}: there is no <!-- ${what} -->`)
        })
      return { fill, seen }
    }
    /** The examples of an element that its page does not put in a place. */
    const othersOf = (seen: string[]) =>
      examples.filter(
        (path) => path.startsWith(`${nameOf(element!.tagName)}/`) && path.endsWith('.html') && !seen.includes(path),
      )
    const title = h1Of(words).replace(/<[^>]+>/g, '')

    if (element && buildMark.test(words)) {
      const { tagName } = element
      const name = nameIn(h1Of(words))
      const [top = '', rest = ''] = words.split(buildMark)
      const h1 = (what: string) => `<h1>${name}: ${what} <code>${tagName}</code></h1>`
      const overview = filler()
      const build = filler()
      const made = {
        // The four checks come after the first sentence.
        overview: `${overview.fill(top).replace(/(<p class="lead">.*?<\/p>\n)/, `$1${marksOf(tagName, states.get(tagName)!)}`)}\n${otherPages(tagName)}`,
        build: `${h1('build with it')}\n${build.fill(rest)}`,
        reference: `${h1('reference')}\n<h2 id="how">How it works</h2>\n${block(element.description)}\n${reference(element)}\n${look(element, values, elements)}`,
      }
      const fault = faultOfBuild(made.build)
      if (fault) throw new Error(`${source}: ${fault}`)
      const lost = othersOf([...overview.seen, ...build.seen])
      if (lost.length)
        throw new Error(`${source}: put each example in its place with <!-- live -->: ${lost.join(', ')}`)
      const parts = threePagesOf(tagName).map((part) => ({ ...part, ids: idsOf(made[part.kind]) }))
      for (const { kind, file: partFile, name: partName } of parts)
        put({
          file: partFile,
          title: kind === 'overview' ? `${name} (${tagName})` : `${name}: ${partName.toLowerCase()} (${tagName})`,
          content: made[kind],
          menu,
          family: { overview: file, parts },
          ...(kind !== 'overview' && { contents: headingsOf(made[kind]) }),
        })
      for (const [old, tag] of Object.entries(oldPages))
        if (tag === tagName) files.set(`docs/${old}`, leadTo(`${name} (${tagName})`, parts, newIds))
      inThree.add(tagName)
      continue
    }

    if (element)
      throw new Error(
        `${source}: the page of an element has an overview, then the line <!-- build -->, then the eight headings of scripts/docs/parts.ts. pages/ubc-upload.html shows how.`,
      )
    const { fill } = filler()
    const content = fill(words)
    put({ file, title, content, menu, ...(/^<!-- contents -->$/m.test(words) && { contents: headingsOf(content) }) })
  }
  for (const [file, source] of codeFiles) files.set(`docs/${file}`, read(source))
  files.set('docs/llms.txt', llmsOf(menu, inThree, patterns))
  for (const { tagName } of elements)
    if (!files.has(`docs/${tagName}.html`)) throw new Error(`Write pages/${tagName}.html`)
  return files
}

if (import.meta.main)
  for (const [path, text] of await build()) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }

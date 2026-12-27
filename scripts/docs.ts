// Builds custom-elements.json, GUIDE.md, EXTRAS.md and docs/ from the source, the examples and pages/. Run `npm run docs`.
//
// A file in pages/ is the words of one page. In it, a comment puts something in its place:
//   <!-- live chart/live.html stage | New answers arrive -->   an example that runs, with its code. Its place is wide, phone, laptop or stage.
//   <!-- code whole/server.js -->                              the code of one file of examples/
//   <!-- part app/smallest.html | <link | <script -->        some lines of a file: from the first text to the last. Four texts give two parts.
//   <!-- values shared -->                                     the named values of one layer
//   <!-- values --ubc-join- -->                                the named values that begin with these words, when there are any
//   <!-- elements -->                                          the list of the elements
// pages/GUIDE.md is the guide for AI agents, and pages/EXTRAS.md is the one for the extras. They take only `part`, and EXTRAS.md takes
// <!-- extras -->, the list of them. Change them there, and not in the files that this makes.
// The page of an element also gets its other examples, its documentation comment and its reference.
import { execFileSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { extras } from '../src/extras.ts'
import { elementsOf, makeManifest, nameOf, namedValues, type ElementDoc, type Entry, type Value } from './manifest.ts'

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

const valueTable = (labelledBy: string, values: Entry[]) =>
  table(
    labelledBy,
    ['Name', 'What it sets', 'Without a change'],
    values.map(({ name, description, default: value }) => [code(name), inline(description!), code(value!)]),
  )

/** What an element is for: the first sentence of its page. */
const leadOf = (tagName: string) => /<p class="lead">(.*?\.)(?=\s|<)/.exec(read(`pages/${tagName}.html`))![1]!

let count = 0
/** The kinds of the second package, content/. Each has its drawn examples in content/examples/<kind>/, and what a developer writes in source/ there. */
const ofContent = ['formula', 'molecule', 'diagram']
/** The file that the path of an example is. For the second package, the code of a page is its source, and not the drawing. */
function fileOf(path: string): string {
  const [kind = '', name = ''] = path.split('/')
  if (!ofContent.includes(kind)) return `examples/${path}`
  const source = `content/examples/${kind}/source/${name}`
  return existsSync(join(root, source)) ? source : `content/examples/${path}`
}

/** The code of one file, with a button that copies all of it. */
function codeOf(path: string): string {
  const id = `code-${++count}`
  const name = path.split('/').at(-1)!
  return `<figure class="code">
<figcaption><span>${name}</span> <button type="button" class="quiet" data-copy="${id}" aria-label="Copy ${name}" hidden>Copy</button></figcaption>
<pre><code id="${id}">${escape(read(fileOf(path)).trimEnd())}</code></pre>
</figure>
`
}

/** Some lines of a file, with no spaces before them. `rest` is what a `part` comment says: the file, and the first and the last text of each part. */
function linesOf(rest: string): string {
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
    .join('\n\n')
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

/** The parts of the reference of an element. A part with nothing in it is left out. */
function reference(element: ElementDoc): string {
  const part = (
    id: string,
    title: string,
    words: string,
    head: string[],
    entries: Entry[],
    row: (entry: Entry) => string[],
  ) =>
    entries.length
      ? `<h3 id="${id}">${title}</h3>\n${words && `<p>${words}</p>\n`}${table(id, head, entries.map(row))}`
      : ''
  const type = (entry: Entry) => code(entry.type?.text.replace(/\s*\|\s*/g, ' | ') ?? '')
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
`
}

function look(element: ElementDoc, values: Value[], elements: ElementDoc[]): string {
  // A value of another element that this one uses too changes both, so it is a shared value here.
  const isOfAnother = (name: string) =>
    elements.some(({ tagName }) => tagName !== element.tagName && name.startsWith(`--${tagName}-`))
  const layer = ({ name }: Entry) => {
    const { layer } = values.find((value) => value.name === name)!
    return layer === 'element' && isOfAnother(name) ? 'shared' : layer
  }
  const own = element.cssProperties.filter((entry) => layer(entry) === 'element')
  const shared = element.cssProperties.filter((entry) => layer(entry) === 'shared')
  const given = element.cssProperties.filter((entry) => layer(entry) === 'given')
  const base = element.cssProperties.filter((entry) => layer(entry) === 'base')
  const heads = (id: string, title: string, words: string, entries: Entry[]) =>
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

const page = (file: string, title: string, content: string, elements: ElementDoc[]) => {
  const link = (to: string, words: string) => `<li><a href="${to}">${words}</a></li>`
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}${file === 'index.html' ? '' : ', UBC Web Components'}</title>
  <link rel="stylesheet" href="../dist/theme.css">
  <link rel="stylesheet" href="docs.css">
  <script type="module" src="../dist/ubc.js"></script>
  <script type="module" src="docs.js"></script>
</head>
<body>
<ubc-app layout="side" name="UBC Web Components">
<div slot="nav">
<h2>Guides</h2>
<ul>
${link('index.html', 'Start')}
${link('app.html', 'A whole app')}
${link('chat.html', 'Conversations')}
${link('safe-text.html', 'Safe text')}
${link('join.html', 'Join code')}
${link('steps.html', 'Steps')}
${link('question-server.html', 'A quiz and its server')}
${link('look.html', 'The look')}
${link('times.html', 'Times to book')}
${link('themes.html', 'Your own colours')}
${link('accessibility.html', 'Accessibility')}
${link('formula.html', 'Maths and chemical equations')}
${link('molecule.html', 'Molecules')}
${link('diagrams.html', 'Diagrams')}
</ul>
</div>
<div slot="nav">
<h2>Elements</h2>
<ul>
${elements.map(({ tagName }) => link(`${tagName}.html`, tagName)).join('\n')}
</ul>
</div>
<article>
${content.trim()}
</article>
</ubc-app>
</body>
</html>
`
}

/** The order of the elements in the docs: the page, what it shows, and what people send. A new element is last until it is here. An extra is never here: the extras are last. */
export const order = ['app', 'stage', 'chart', 'cards', 'table', 'message', 'choice', 'writing']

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
  // The second package. docs/ has only the pages that a server drew, so it has no script of content/. A page that draws in the browser is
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

  for (const name of ['docs.css', 'docs.js']) files.set(`docs/${name}`, read(`pages/${name}`))

  const tags = Object.keys(extras)
    .sort()
    .map((tag) => `\`${tag}\``)
    .join(', ')
  for (const guide of ['GUIDE.md', 'EXTRAS.md'])
    files.set(
      guide,
      read(`pages/${guide}`)
        .replace(
          /^<!-- part (.*?) -->$/gm,
          (_, rest: string) => `\`\`\`${/\.(\w+) /.exec(rest)![1]}\n${linesOf(rest)}\n\`\`\``,
        )
        .replace(/^<!-- extras -->$/m, tags ? `This version has ${tags}.` : 'This version has no extras.'),
    )

  for (const source of globSync('pages/*.html', { cwd: root }).sort()) {
    const file = source.split('/').at(-1)!
    const words = read(source)
    const element = elements.find(({ tagName }) => file === `${tagName}.html`)
    count = 0
    let shown = 0
    const seen = new Set<string>()
    const fill = (text: string) =>
      text.replace(/^<!-- (\w+) ?(.*?) -->$/gm, (_, what: string, rest: string) => {
        const [where = '', title = ''] = rest.split(' | ')
        const [path = '', shape = 'wide'] = where.split(' ')
        if (what === 'live') {
          seen.add(path)
          return live(path, shape, title, shown++ === 0 && element !== undefined)
        }
        if (what === 'code') return codeOf(path)
        if (what === 'part') return `<pre><code>${escape(linesOf(rest))}</code></pre>`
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
                `<div><dt><a href="${tagName}.html">${tagName}</a></dt><dd>${leadOf(tagName)}</dd></div>`,
            )
            .join('\n')}\n</dl>`
        throw new Error(`${source}: there is no <!-- ${what} -->`)
      })
    let content = fill(words)
    if (element) {
      const name = nameOf(element.tagName)
      const others = examples.filter((path) => path.startsWith(`${name}/`) && path.endsWith('.html') && !seen.has(path))
      const titleOf = (path: string) => /<title>(.*?)<\/title>/.exec(read(`examples/${path}`))![1]!
      const isStage = (path: string) => read(`examples/${path}`).includes('<ubc-stage')
      if (others.length)
        content += `\n<h2>More examples</h2>\n${others.map((path) => live(path, isStage(path) ? 'stage' : 'wide', titleOf(path), false)).join('')}`
      content += `\n<h2 id="how">How it works</h2>\n${block(element.description)}\n${reference(element)}\n${look(element, values, elements)}`
    }
    const title = /<h1>(.*?)<\/h1>/.exec(words)![1]!
    files.set(`docs/${file}`, page(file, title, content, elements))
  }
  for (const { tagName } of elements)
    if (!files.has(`docs/${tagName}.html`)) throw new Error(`Write pages/${tagName}.html`)
  return files
}

if (import.meta.main)
  for (const [path, text] of await build()) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }

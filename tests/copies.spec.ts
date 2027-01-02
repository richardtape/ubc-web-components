// The copies of the documentation for agents: each page as Markdown beside it, and llms.txt, which names them all.
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { oldPages } from '../scripts/docs.ts'
import { markdownOf } from '../scripts/docs/markdown.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
/** A page at an old address has no copy: it only leads to another page. */
const pages = globSync('docs/*.html', { cwd: root })
  .filter((path) => !(path.slice('docs/'.length) in oldPages))
  .sort()
const plain = (html: string) =>
  html
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
const articleOf = (html: string) => html.split('<article>')[1]!.split('</article>')[0]!
/** The code on a page. */
const codes = /<pre><code[^>]*>([\s\S]*?)<\/code><\/pre>/g
/** The most characters of a piece of code in a copy. */
const most = 2000
/** Code without the spaces at the start of each line. */
const tidy = (code: string) => code.replace(/^[ \t]+/gm, '')
/** Markdown without its pieces of code. */
const withoutCode = (text: string) => text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, '')
/** The words of a text, without its signs. */
const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

test.describe('the copies for agents', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'It reads files, and opens no page.')

  test('a page becomes Markdown: headings, lists, links to the other copies, code, an example and a table', () => {
    const made = markdownOf(`<h1>File upload <code>ubc-upload</code></h1>
<p class="lead">Takes files, also over a <strong>bad</strong> connection. See <a href="ubc-writing.html#smallest">ubc-writing</a> or <a href="https://example.org/a.html">another site</a>.</p>
<h2 id="not">When not to use it</h2>
<ul>
<li>Use an ordinary <code>&lt;input type="file"&gt;</code>.</li>
<li>Two parts:
<ul>
<li>One * star</li>
</ul>
</li>
</ul>
<ol start="3">
<li>The third step.</li>
</ol>
<section class="example">
<h3>Files to hand in</h3>
<div class="live phone"><iframe src="examples/upload/smallest.html" title="Example: Files to hand in" loading="lazy"></iframe></div>
<p class="alone"><a href="examples/upload/smallest.html">Open this example alone</a></p>
<details>
<summary>Show the code</summary>
<figure class="code">
<figcaption><span>words.js</span> <button type="button" class="quiet" data-copy="code-1" aria-label="Copy words.js" hidden>Copy</button></figcaption>
<pre><code id="code-1">const words = \`a &lt; b\`
if (a &amp;&amp; b) go()</code></pre>
</figure>
</details></section>
<ubc-table><table aria-labelledby="events">
<thead><tr><th scope="col">Name</th><th scope="col">When it happens</th></tr></thead>
<tbody>
<tr><th scope="row"><code>ubc-files</code></th><td>A person changed the list, a | b.<br>Or a file is stored.</td></tr>
</tbody>
</table></ubc-table>
`)
    expect(made).toBe(`# File upload \`ubc-upload\`

Takes files, also over a **bad** connection. See [ubc-writing](ubc-writing.md#smallest) or [another site](https://example.org/a.html).

## When not to use it {#not}

- Use an ordinary \`<input type="file">\`.
- Two parts:
  - One \\* star

3. The third step.

### Files to hand in

[Example: Files to hand in](examples/upload/smallest.html)

words.js:

\`\`\`js
const words = \`a < b\`
if (a && b) go()
\`\`\`

| Name | When it happens |
|---|---|
| \`ubc-files\` | A person changed the list, a \\| b.<br>Or a file is stored. |
`)
  })

  test('long code is a link to its whole file, and short code stays', () => {
    const long = 'x\n'.repeat(1100).trimEnd()
    const page = (code: string) =>
      `<figure class="code">\n<figcaption><span>app.js</span></figcaption>\n<pre><code id="code-1">${code}</code></pre>\n</figure>`
    const files = (isPart: boolean) => new Map([[long, { file: 'code/menu/app.js.txt', isPart }]])
    expect(markdownOf(page(long), files(false))).toBe(
      '[app.js](code/menu/app.js.txt): the whole file, 2,199 characters.\n',
    )
    expect(markdownOf(page(long), files(true))).toBe(
      '[app.js](code/menu/app.js.txt): the part that this page shows is in this file.\n',
    )
    expect(markdownOf(`<pre><code>${long}</code></pre>`, files(true))).toContain('[app.js](code/menu/app.js.txt)')
    expect(markdownOf(page('go()'), files(false))).toContain('```js\ngo()\n```')
  })

  test('each file of docs/code/ is the same as its example, and a copy leads to it', () => {
    const files = globSync('docs/code/**/*.*', { cwd: root }).sort()
    expect(files.length).toBeGreaterThan(50)
    const copies = globSync('docs/*.md', { cwd: root }).map(read).join('\n')
    for (const file of files) {
      // It ends in .txt, so the public site shows it as text, and no browser takes it for a page.
      expect(file).toMatch(/\.\w+\.txt$/)
      const path = file.slice('docs/code/'.length, -'.txt'.length)
      const source = [`examples/${path}`, `content/examples/${path}`].find((each) => existsSync(join(root, each)))
      expect(source, file).toBeDefined()
      expect(read(file), file).toBe(read(source!))
      expect(copies, file).toContain(`](code/${path}.txt)`)
    }
  })

  test('each page has a copy with the same headings, the same code and the same words', () => {
    expect(pages.length).toBeGreaterThan(30)
    for (const path of pages) {
      const html = read(path)
      const copy = path.replace(/\.html$/, '.md')
      expect(html, path).toContain(`<link rel="alternate" type="text/markdown" href="${copy.slice('docs/'.length)}">`)
      const text = read(copy)
      const article = articleOf(html)
      const headings = [...article.matchAll(/<h([1-4])\b[^>]*>(.*?)<\/h\1>/g)].map(
        ([, level, title]) =>
          `${'#'.repeat(Number(level))} ${wordsOf(plain(title!.replace(/<[^>]+>/g, ''))).join(' ')}`,
      )
      expect(
        [...withoutCode(text).matchAll(/^(#{1,4}) (.*?)(?: \{#[\w-]+\})?$/gm)].map(
          ([, marks, title]) => `${marks} ${wordsOf(title!).join(' ')}`,
        ),
        path,
      ).toEqual(headings)
      // Code of more than 2,000 characters is a link to its file. The file has each line of it, perhaps with more spaces at the start.
      const linked = [...text.matchAll(/\]\((code\/[^)]+)\)/g)].map(([, file]) => tidy(read(`docs/${file}`)))
      for (const [, code] of article.matchAll(codes)) {
        const shown = plain(code!)
        const isThere =
          shown.length > most
            ? linked.some((file) =>
                tidy(shown)
                  .split('\n\n')
                  .every((each) => file.includes(each)),
              )
            : text.includes(`\n${shown}\n\`\`\``)
        expect(isThere, `${path}:\n${shown.slice(0, 200)}`).toBe(true)
      }
      for (const [fence] of text.matchAll(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm))
        expect(fence.length, `${copy}: ${fence.slice(0, 80)}`).toBeLessThanOrEqual(most + 20)
      // Each word of the page is in the copy, as often as on the page. The buttons and the words that open a part are not text.
      const words = wordsOf(
        plain(
          article
            .replace(codes, (all, code: string) => (plain(code).length > most ? '' : all))
            .replace(/<(button|summary)\b[\s\S]*?<\/\1>/g, '')
            .replace(/<iframe[^>]* title="([^"]*)"[^>]*><\/iframe>/g, '$1')
            .replace(/<p class="alone">.*?<\/p>/g, '')
            .replace(/<\/?su[bp]>/g, '') // H<sub>2</sub>O is one word
            .replace(/<[^>]+>/g, ' '),
        ),
      )
      const count = (all: string[]) => {
        const counts = new Map<string, number>()
        for (const word of all) counts.set(word, (counts.get(word) ?? 0) + 1)
        return counts
      }
      const [inPage, inCopy] = [count(words), count(wordsOf(text))]
      expect(
        [...inPage].filter(([word, times]) => (inCopy.get(word) ?? 0) < times).map(([word]) => word),
        `${path}: these words of the page are not in its copy`,
      ).toEqual([])
      // A link to another page of the docs leads to its copy, and the copy is there.
      for (const [, to, part] of withoutCode(text).matchAll(/\]\(([\w-]+\.md)(?:#([\w-]+))?\)/g)) {
        expect(existsSync(join(root, 'docs', to!)), `${copy} → ${to}`).toBe(true)
        // A link to a part finds the part: a heading says its id, and another part has a mark before it.
        if (part)
          expect(read(`docs/${to}`), `${copy} → ${to}#${part}`).toMatch(
            new RegExp(`\\{#${part}\\}|<a id="${part}"></a>`),
          )
      }
      expect(withoutCode(text), copy).not.toMatch(/\]\((?!examples\/)[\w-]+\.html/)
    }
  })

  test('the page “Changes” is CHANGELOG.md: each release, each line and each link', () => {
    const source = read('CHANGELOG.md')
    const page = read('docs/changes.html')
    const article = articleOf(page)
    const releases = [...source.matchAll(/^## (\d+\.\d+\.\d+(?:-[\w.]+)?)$/gm)].map(([, version]) => version!)
    expect(releases.length).toBeGreaterThan(5)
    expect(releases[0]).toBe((JSON.parse(read('package.json')) as { version: string }).version)
    for (const version of releases)
      expect(article).toContain(`<h2 id="v${version.replace(/\W/g, '-')}">${version}</h2>`)
    expect(article).toContain(
      '<li><strong>The middle number</strong> goes up when a release adds something: an element, a layout or a setting.</li>',
    )
    expect(article).toContain(
      '<a href="https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.0">The notes on GitHub</a>',
    )
    expect(article).toContain('<code>--ubc-radius</code>')
    // The words of the page are the words of the file: nothing is written two times.
    expect(
      wordsOf(plain(article.replace(/<h1>.*?<\/h1>|<p class="lead">.*?<\/p>/g, '').replace(/<[^>]+>/g, ' '))),
    ).toEqual(wordsOf(source.replace(/^# .*$/m, '').replace(/\]\([^)]*\)/g, ']')))
    expect(page).toContain('<nav class="contents" aria-label="On this page">')
    expect(read('docs/index.html').split('<article>')[1]).toContain('href="changes.html"')
  })

  test('llms.txt names each copy one time, with one line that says what the page is', () => {
    const text = read('docs/llms.txt')
    expect(text).toMatch(/^# UBC Web Components\n\n> .+\n/)
    expect([...text.matchAll(/\]\(([\w-]+\.md)\)/g)].map(([, file]) => file!).sort()).toEqual(
      pages.map((path) => path.slice('docs/'.length).replace(/\.html$/, '.md')),
    )
    // The short guides come first, because an agent that builds an app needs them most.
    const named = [...text.matchAll(/\]\(\.\.\/((?:SKILL|guide\/[\w/-]+)\.md)\)/g)].map(([, file]) => file!)
    expect([...new Set(named)].sort()).toEqual(['SKILL.md', ...globSync('guide/**/*.md', { cwd: root })].sort())
    for (const [, name, words] of text.matchAll(/^- \[(.+?)\]\([^)]+\): (.+)$/gm))
      expect(words, name).toMatch(/^\p{Lu}.*\.$/u)
    expect([...text.matchAll(/^## (.+)$/gm)].map(([, title]) => title)).toEqual([
      'For an agent that builds an app',
      'Start',
      'Guides',
      'Core',
      'Loaded when used',
      'Patterns',
    ])
    // The line of an element is the first sentence of its page.
    expect(text).toContain(
      '- [File upload, ubc-upload](../guide/ubc-upload.md): Takes files from people, also from a phone with a bad connection. More: [look](../guide/look/ubc-upload.md), [overview](ubc-upload.md), [build](ubc-upload-build.md), [reference](ubc-upload-reference.md).',
    )
  })
})

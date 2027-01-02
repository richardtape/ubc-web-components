// The frame of the documentation: the list and the search at the side, and the three pages of an element.
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { oldPages } from '../scripts/docs.ts'
import { buildHeadings, partsOf } from '../scripts/docs/parts.ts'
import { answerFor } from './open.ts'
import { settle, visit } from './pages.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
/** The pages with content. A page at an old address only leads to one of them. */
const pages = globSync('docs/*.html', { cwd: root })
  .filter((path) => !(path.slice('docs/'.length) in oldPages))
  .sort()
/** The elements whose page in pages/ has the mark of the three pages. */
const inThree = globSync('pages/*.html', { cwd: root })
  .filter((path) => /^<!-- build -->$/m.test(read(path)))
  .map((path) => path.slice('pages/'.length, -'.html'.length))
  .sort()

const articleOf = (html: string) => html.split('<article>')[1]!.split('</article>')[0]!
/** The words that a person reads. Code and an address count as one word, and an example and its code do not count. */
const countWords = (html: string) =>
  html
    .replace(/<(pre|iframe|figcaption)[\s\S]*?<\/\1>/g, '')
    .replace(/<code>[\s\S]*?<\/code>/g, 'CODE')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length

const allOldIds = JSON.parse(read('tests/old-ids.json')) as Record<string, string[]>
/** Each id that the one page of an element had in 0.5.0, from tests/old-ids.json. A link from another site can still have one. */
const oldIds = Object.fromEntries(Object.entries(allOldIds).filter(([tag]) => inThree.includes(tag)))
/** Each id that a page had in 0.7.2, by its old address. */
const idsOfOldPages = Object.entries(allOldIds).filter(([name]) => name.endsWith('.html'))
/** Two old tables of named values have the id that each reference gives to that table now. */
const newIds: Record<string, string> = { values: 'own-values', colours: 'own-values' }

test.describe('the frame, in the files', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'they are the same for each browser')

  test('each page has the list of all pages at the side, in its groups, and marks itself', () => {
    const { version } = JSON.parse(read('package.json')) as { version: string }
    const overviews = pages
      .map((path) => path.slice('docs/'.length))
      .filter((file) => !/-(?:build|reference)\.html$/.test(file))
    for (const path of pages) {
      const html = read(path)
      const side = html.split('<header class="side">')[1]!.split('</header>')[0]!
      expect(side, path).toContain(`UBC Web Components</a> <small>${version}</small>`)
      expect([...side.matchAll(/<h2>(.*?)<\/h2>/g)].map((match) => match[1])).toEqual([
        'Guides',
        'Core',
        'Loaded when used',
        'Patterns',
      ])
      for (const file of overviews) expect(side, `${path} → ${file}`).toContain(`href="${file}"`)
      // The page says where it is without the script.
      expect(side.match(/aria-current="page"/g), path).toHaveLength(1)
      expect(side, path).toMatch(new RegExp(`href="${path.slice('docs/'.length)}"[^>]* aria-current="page"`))
      expect(html, path).toContain('<a class="skip" href="#content">Skip to the content</a>')
      expect(html.match(/<main id="content">/g), path).toHaveLength(1)
    }
  })

  test('the list names each element in words and by its tag, and has other words to find it by', () => {
    const side = read('docs/index.html').split('<header class="side">')[1]!.split('</header>')[0]!
    expect(side).toMatch(
      /<a href="ubc-upload\.html" data-find="files homework assignment hand in[^"]*">File upload <code>ubc-upload<\/code><\/a>/,
    )
    for (const path of globSync('pages/ubc-*.html', { cwd: root })) {
      const tag = path.slice('pages/'.length, -'.html'.length)
      expect(side, `Write the first line of pages/${tag}.html as <h1>Name in words <code>${tag}</code></h1>`).toMatch(
        new RegExp(`<a href="${tag}\\.html"[^>]*>[A-Z][^<]+ <code>${tag}</code></a>`),
      )
    }
  })

  test('no page has an id two times, so each link to a part finds its part', () => {
    for (const path of pages) {
      const ids = [
        ...read(path)
          .replace(/<pre>[\s\S]*?<\/pre>/g, '')
          .matchAll(/<[a-z][\w-]*\b[^>]* id="([^"]+)"/g),
      ].map((match) => match[1]!)
      expect(
        ids.filter((id, at) => ids.indexOf(id) !== at),
        path,
      ).toEqual([])
    }
    // The page of ubc-table has a part with the id "find", and the search box does not take it.
    expect(read('docs/ubc-table-build.html')).toContain('<h3 id="find">')
  })

  test('an element with the mark has three pages, and the list at the side shows them only there', () => {
    expect(inThree).toContain('ubc-upload')
    for (const tag of inThree) {
      const parts = partsOf(tag)
      expect(parts.map(({ file }) => file)).toEqual([`${tag}.html`, `${tag}-build.html`, `${tag}-reference.html`])
      for (const { file } of parts) {
        const side = read(`docs/${file}`).split('<header class="side">')[1]!.split('</header>')[0]!
        expect([...side.matchAll(/<ul class="parts">[\s\S]*?<\/ul>/g)], file).toHaveLength(1)
        for (const each of parts) expect(side, file).toContain(`href="${each.file}"`)
        expect([...articleOf(read(`docs/${file}`)).matchAll(/<h1>/g)], file).toHaveLength(1)
      }
      // On another page, the list at the side has only the overview of the element.
      expect(read('docs/index.html').split('<header class="side">')[1]!.split('</header>')[0], tag).not.toContain(
        `${tag}-build.html`,
      )
      // Each page has its own title.
      const titles = parts.map(({ file }) => /<title>(.*?)<\/title>/.exec(read(`docs/${file}`))![1])
      expect(new Set(titles).size, tag).toBe(3)
    }
  })

  test('the overview has at most 500 words, and says where the other two pages are', () => {
    for (const tag of inThree) {
      const overview = articleOf(read(`docs/${tag}.html`))
      expect(countWords(overview), tag).toBeLessThanOrEqual(500)
      expect(overview, tag).toContain(`href="${tag}-build.html`)
      expect(overview, tag).toContain(`href="${tag}-reference.html"`)
      expect(overview, `${tag}: the example is beside its code`).toMatch(
        /<div class="pair">[\s\S]*?<iframe[\s\S]*?<pre>/,
      )
    }
  })

  test('“Build with it” has the same eight headings for each element, in the same order, and a list of them', () => {
    expect(buildHeadings.map(({ title }) => title)).toEqual([
      'The smallest example',
      'Layouts',
      'Data and events',
      'What your server does',
      'When things go wrong',
      'Keyboard and screen reader',
      'Without the script',
      'Limits',
    ])
    for (const tag of inThree) {
      const html = read(`docs/${tag}-build.html`)
      const article = articleOf(html)
      expect(
        [...article.matchAll(/<h2 id="([\w-]+)">(.*?)<\/h2>/g)].map(([, id, title]) => ({ id, title })),
        tag,
      ).toEqual(buildHeadings)
      const contents = html.split('<nav class="contents" aria-label="On this page">')[1]!.split('</nav>')[0]!
      for (const { id } of buildHeadings) expect(contents, tag).toContain(`href="#${id}"`)
      // A heading is an h2 or an h3. No part under one is a wall of words.
      for (const part of article.split(/(?=<h[23][ >])/).slice(1)) {
        const title = /<h[23][^>]*>(.*?)<\/h[23]>/.exec(part)![1]
        expect(countWords(part), `${tag}: ${title}`).toBeLessThanOrEqual(400)
      }
    }
  })

  test('the pages of the elements say the same things in the same words', () => {
    const first =
      '<p>A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.</p>'
    const last = '<p><a href="accessibility.html">Accessibility</a> says what we tested, and what your app must do.</p>'
    for (const tag of inThree) {
      const build = articleOf(read(`docs/${tag}-build.html`))
      // “Keyboard and screen reader” starts with what a program tests and what no person tried, and ends with where to read more.
      const keyboard = build
        .split('<h2 id="keyboard">Keyboard and screen reader</h2>')[1]!
        .split('<h2 id="no-script">')[0]!
        .trim()
      expect(keyboard.startsWith(first), `${tag}: the first words of the keyboard part`).toBe(true)
      expect(keyboard.endsWith(last), `${tag}: the last words of the keyboard part`).toBe(true)
      // One word for one meaning: the console warns, and an element that posts nothing is “this element”.
      const words = read(`pages/${tag}.html`)
      expect(words, tag).not.toMatch(/console says so|console (?:then )?warns you|warns once|tells the developer/)
      expect(words.match(/[A-Z][a-z]+ [a-z]+ sends nothing\./g) ?? [], tag).toEqual(
        (words.match(/This element sends nothing\./g) ?? []).map(() => 'This element sends nothing.'),
      )
    }
  })

  test('each part that the one page of an element had is on one of its three pages, and the other two pages know where', () => {
    for (const [tag, ids] of Object.entries(oldIds)) {
      const parts = partsOf(tag).map(({ file }) => ({ file, html: read(`docs/${file}`) }))
      for (const id of ids) {
        const at = parts.filter(({ html }) => articleOf(html).includes(` id="${id}"`))
        expect(
          at.map(({ file }) => file),
          `${tag}#${id}`,
        ).toHaveLength(1)
        // Each other page of the element says in its first tag where this part is, and loads moved.js before all else.
        for (const other of parts.filter(({ file }) => file !== at[0]!.file)) {
          expect(other.html, `${other.file}#${id}`).toMatch(
            new RegExp(`<html lang="en" data-moved="[^"]*${at[0]!.file}:[^;"]*(?<![\\w-])${id}(?![\\w-])`),
          )
          expect(other.html, other.file).toMatch(/<meta charset="utf-8">\n {2}<script src="moved\.js"><\/script>/)
        }
      }
    }
  })
})

test.describe('the search at the side', () => {
  test('finds an element by its name, by its tag, and by a word that people use', async ({ page }) => {
    await visit(page, 'docs/index.html')
    const find = page.getByRole('searchbox', { name: 'Find' })
    const links = page.locator('.side nav a:visible')
    const upload = page.getByRole('link', { name: 'File upload ubc-upload' })
    const all = await links.count()
    expect(all).toBeGreaterThan(30)
    for (const word of ['file upl', 'ubc-upload', 'HOMEWORK']) {
      await find.fill(word)
      await expect(upload, word).toBeVisible()
      expect(await links.count(), word).toBeLessThan(4)
    }
    await expect(page.locator('.side').getByRole('status')).toHaveText(`1 of ${all} pages`)
    await expect(page.locator('.side h2:visible')).toHaveText(['Loaded when used'])
    await find.fill('poll')
    await expect(page.getByRole('link', { name: 'Choice ubc-choice' })).toBeVisible()
    await expect(upload).toBeHidden()
    await find.fill('xyzzy')
    await expect(page.locator('.side').getByRole('status')).toHaveText('No page has that word. Try a shorter one.')
    expect(await links.count()).toBe(0)
    await find.fill('')
    expect(await links.count()).toBe(all)
    await expect(page.locator('.side').getByRole('status')).toHaveText('')
  })

  test('works with a keyboard alone: Enter opens the first page that it found', async ({ page, browserName }) => {
    // Safari gives a link the focus with Option and Tab, unless a person changed its setting.
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
    await visit(page, 'docs/index.html')
    await page.getByRole('link', { name: 'Skip to the content' }).focus()
    // The name of the site comes first. Firefox also stops at the list itself, because it scrolls.
    const find = page.getByRole('searchbox', { name: 'Find' })
    for (let stop = 0; stop < 3 && !(await find.evaluate((box) => box === document.activeElement)); stop++)
      await page.keyboard.press(tab)
    await expect(find).toBeFocused()
    await page.keyboard.type('homework')
    await page.keyboard.press(tab)
    await expect(page.getByRole('link', { name: 'File upload ubc-upload' })).toBeFocused()
    await page.keyboard.press(`Shift+${tab}`)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/docs\/ubc-upload\.html$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('File upload ubc-upload')
  })

  test('without the script there is no search box, and the whole list shows, also on a phone', async ({ page }) => {
    for (const width of [1440, 390]) {
      await visit(page, 'docs/ubc-upload.html', width, 844, false)
      await expect(page.locator('.side input')).toBeHidden()
      expect(await page.locator('.side nav a:visible').count(), String(width)).toBeGreaterThan(36)
    }
  })

  test('on a phone the list is folded, and the search opens it', async ({ page, browserName }) => {
    await visit(page, 'docs/ubc-upload.html', 390, 844)
    const links = page.locator('.side nav a:visible')
    // Start here, Accessibility, this element and its three pages.
    await expect(links).toHaveText([
      'Start here',
      'Accessibility',
      'File upload ubc-upload',
      'Overview',
      'Build with it',
      'Reference',
    ])
    await page.getByRole('searchbox', { name: 'Find' }).focus()
    expect(await links.count()).toBeGreaterThan(36)
    await page.getByRole('searchbox', { name: 'Find' }).fill('table')
    await expect(page.getByRole('link', { name: 'Table ubc-table' })).toBeVisible()
    // The button does the same, and says to a screen reader which state it is.
    const all = page.getByRole('button', { name: 'All pages' })
    await page.keyboard.press('Escape')
    await expect(all).toHaveAttribute('aria-expanded', 'false')
    // Folded, a list with nothing to show is not there: this page is in one list, and its three pages in another.
    await expect(page.getByRole('navigation', { name: 'Pages' }).getByRole('list')).toHaveCount(3)
    await all.click()
    await expect(all).toHaveAttribute('aria-expanded', 'true')
    expect(await links.count()).toBeGreaterThan(36)
    await all.click()
    await expect(links).toHaveCount(6)
    // A person who goes through the page with Tab does not open all of the list on the way.
    await page.getByRole('link', { name: 'Skip to the content' }).focus()
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari: Option and Tab for a link
    await expect(page.getByRole('link', { name: 'UBC Web Components' })).toBeFocused()
    await expect(links).toHaveCount(6)
    await page.getByRole('searchbox', { name: 'Find' }).fill('table')
    // A press outside folds it again. The word goes too, because the folded list shows only this page.
    await page.getByRole('heading', { level: 1 }).click()
    await expect(links).toHaveCount(6)
    await expect(page.getByRole('searchbox', { name: 'Find' })).toHaveValue('')
    await page.getByRole('searchbox', { name: 'Find' }).focus()
    expect(await links.count()).toBeGreaterThan(36)
    await page.keyboard.press('Escape')
    await expect(links).toHaveCount(6)
  })
})

test('the list at the side starts where this page is, and has no button to open it on a wide screen', async ({
  page,
}) => {
  await visit(page, 'docs/ubc-upload-build.html', 1280, 720)
  await expect(page.locator('.side nav [aria-current="page"]')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'All pages' })).toBeHidden()
})

test.describe('an old link to a part of the page of an element', () => {
  for (const [tag, ids] of Object.entries(oldIds))
    test(`${tag}: it leads to the page that has the part now`, async ({ page }) => {
      const [overview, build, reference] = partsOf(tag).map(({ file }) => articleOf(read(`docs/${file}`)))
      const firstIn = (html: string) => ids.find((id) => html.includes(` id="${id}"`))
      // One part of each page, by the old address of the one page.
      const wanted = [firstIn(build!), firstIn(reference!), firstIn(overview!)].filter((id) => id !== undefined)
      expect(wanted.length, 'a part on “Build with it” and one in the reference').toBeGreaterThan(1)
      await visit(page, `docs/${tag}.html`)
      for (const id of wanted) {
        await page.goto('about:blank') // a change of only the hash loads nothing
        // The page sends the browser on while it loads, so the first load does not end.
        await page.goto(`http://ubc.test/docs/${tag}.html#${id}`, { waitUntil: 'commit' })
        await expect(page.locator(`#${id}`), id).toBeVisible()
        await settle(page)
      }
    })
})

test.describe('an old address of maths, molecules or diagrams', () => {
  const address = (file: string) => `http://ubc.test/docs/${file}`

  test('each has a small page that is in no menu, in no list for agents, and has no copy as Markdown', ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'it reads files, and opens no page')
    expect(Object.keys(oldPages).sort()).toEqual(idsOfOldPages.map(([file]) => file).sort())
    for (const [file, tag] of Object.entries(oldPages)) {
      expect(read(`docs/${file}`), file).toContain(`<a href="${tag}.html">`)
      expect(globSync(`docs/${file.replace('.html', '.md')}`, { cwd: root }), file).toEqual([])
      for (const path of [...pages, 'docs/llms.txt'])
        expect(read(path), `${path} → ${file}`).not.toMatch(new RegExp(`(?:href="|\\()${file.replace('.html', '\\.')}`))
    }
  })

  for (const [file, ids] of idsOfOldPages) {
    const tag = oldPages[file]!
    test(`${file}: each old part leads to the page that has it now`, async ({ page }) => {
      test.slow()
      await visit(page, 'docs/index.html')
      for (const id of ids) {
        await page.goto('about:blank') // a change of only the hash loads nothing
        // The page sends the browser on while it loads, so the first load does not end.
        await page.goto(`${address(file)}#${id}`, { waitUntil: 'commit' })
        const now = newIds[id] ?? id
        await expect(page, id).toHaveURL(new RegExp(`/docs/${tag}(?:-build|-reference)?\\.html#${now}$`))
        await expect(page.locator(`#${now}`), id).toBeVisible()
      }
    })

    test(`${file}: with no part, or one that nobody knows, it leads to the overview`, async ({ page }) => {
      await visit(page, 'docs/index.html')
      for (const end of ['', '#no-such-part']) {
        await page.goto('about:blank')
        await page.goto(address(file) + end, { waitUntil: 'commit' })
        await expect(page, end).toHaveURL(address(`${tag}.html`))
      }
    })

    test(`${file}: without the script, a link is there`, async ({ page }) => {
      await visit(page, `docs/${file}`, 390, 844, false)
      const link = page.getByRole('link')
      await expect(link).toHaveCount(1)
      await link.click()
      await expect(page).toHaveURL(address(`${tag}.html`))
    })
  }

  test('a browser with no scripts goes to the overview by itself', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.route('http://ubc.test/**', async (route) =>
      route.fulfill(await answerFor(new URL(route.request().url()).pathname)),
    )
    for (const [file, tag] of Object.entries(oldPages)) {
      await page.goto(address(file), { waitUntil: 'commit' })
      await expect(page).toHaveURL(address(`${tag}.html`))
    }
    await context.close()
  })
})

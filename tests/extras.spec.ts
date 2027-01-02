// The core loads the script of an extra when a page has its tag.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { tagShape } from '../scripts/manifest.ts'
import { contentScript, extras } from '../src/extras.ts'
import { startClass, type Route } from './class-server.ts'
import { copyTo } from './copy.ts'
import { answerFor, open } from './open.ts'

const script = `
  window.runs = (window.runs ?? 0) + 1
  customElements.define('ubc-later', class extends HTMLElement { connectedCallback() { this.dataset.drawn = '' } })`

/** Opens a page with this HTML, and gives the extras `ubc-later` and `ubc-also`, both in later.js. */
async function start(page: Page, html: string, { answer = true } = {}) {
  const network = { works: answer }
  const asked: string[] = [],
    said: string[] = []
  page.on('console', (message) => said.push(message.text()))
  await open(page, 'examples/app/smallest.html')
  await page.route('**/src/later.js', (route) => {
    asked.push(route.request().url())
    return network.works
      ? route.fulfill({ body: script, contentType: 'text/javascript' })
      : route.fulfill({ status: 404 })
  })
  await page.evaluate(async (html) => {
    document.querySelector('ubc-app')!.innerHTML = html
    const { loadExtras } = await import('/src/extras.ts' as string)
    loadExtras({ 'ubc-later': 'later', 'ubc-also': 'later' })
  }, html)
  return { asked, said, network }
}
const warnings = (said: string[]) => said.filter((each) => each.includes('<ubc-later> needs'))
const drawn = (page: Page) => page.locator('ubc-later[data-drawn]')

test('a page without the tag asks for nothing', async ({ page }) => {
  const { asked, said } = await start(page, '<h1>Notes</h1><p>ubc-later</p>')
  await page.evaluate(() => document.body.append(document.createElement('p')))
  await page.waitForTimeout(200)
  expect(asked).toEqual([])
  expect(said).toEqual([])
})

test('a tag that is there loads its script once, from the folder of the core, under the strict policy', async ({
  page,
}) => {
  const { asked, said } = await start(page, '<div><ubc-later>one</ubc-later></div><ubc-later>two</ubc-later>')
  await expect(drawn(page)).toHaveCount(2)
  expect(asked).toEqual(['http://ubc.test/src/later.js'])
  expect(said).toEqual([])
})

test('a tag that comes later loads it, alone or inside other parts, and only once', async ({ page }) => {
  const { asked } = await start(page, '<h1>Notes</h1>')
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<section><p>text</p><div><ubc-later>one</ubc-later></div></section>')
    document.body.append(document.createElement('ubc-later'))
  })
  await expect(drawn(page)).toHaveCount(2)
  await page.evaluate(() => {
    document.body.append(document.createElement('ubc-later'), document.createElement('ubc-also'))
  })
  await expect(drawn(page)).toHaveCount(3)
  expect(new Set(asked).size).toBe(1)
  expect(await page.evaluate(() => (window as unknown as { runs: number }).runs)).toBe(1)
})

test('a bare tag loads it, also after another part came first', async ({ page }) => {
  const { asked } = await start(page, '<h1>Notes</h1>')
  await page.evaluate(() => {
    document.body.append(document.createElement('p'))
  })
  await page.evaluate(() => new Promise(requestAnimationFrame)) // the watcher saw the first change alone
  expect(asked).toEqual([])
  await page.evaluate(() => {
    document.body.append(document.createElement('ubc-later'))
  })
  await expect(drawn(page)).toHaveCount(1)
})

test('an element that the app loaded itself is not asked for', async ({ page }) => {
  await page.addInitScript(() => customElements.define('ubc-later', class extends HTMLElement {}))
  const { asked } = await start(page, '<ubc-later>one</ubc-later>')
  await page.waitForTimeout(200)
  expect(asked).toEqual([])
})

test('a script that does not load gives one warning that says what to do, and the words stay', async ({ page }) => {
  const { said } = await start(page, '<ubc-later>Ends at 11:05</ubc-later><ubc-later>and again</ubc-later>', {
    answer: false,
  })
  await expect
    .poll(() => warnings(said))
    .toEqual([expect.stringMatching(/^<ubc-later> needs later\.js, and it did not load or run\. .*See the error/)])
  await expect(page.getByText('Ends at 11:05')).toBeVisible()
})

test('a second tag after a script that did not load asks for nothing, and warns no more', async ({ page }) => {
  const { asked, said } = await start(page, '<ubc-later>one</ubc-later>', { answer: false })
  await expect.poll(() => warnings(said)).toHaveLength(1)
  await page.evaluate(() => {
    document.body.append(document.createElement('ubc-later'))
  })
  await page.waitForTimeout(300)
  expect(asked).toHaveLength(1)
  expect(warnings(said)).toHaveLength(1)
})

test('a script that a lost connection stopped loads when the connection is back, and then no more', async ({
  page,
}) => {
  const { asked, said, network } = await start(page, '<ubc-later>one</ubc-later>', { answer: false })
  await expect.poll(() => warnings(said)).toHaveLength(1)
  const online = () =>
    page.evaluate(() => {
      dispatchEvent(new Event('online'))
    })
  await online() // it fails again, and still waits
  await expect.poll(() => asked.length).toBe(2)
  await expect.poll(() => warnings(said)).toHaveLength(2)
  network.works = true
  await online()
  await expect(drawn(page)).toHaveCount(1)
  const before = asked.length
  await online()
  await page.waitForTimeout(200)
  expect(asked).toHaveLength(before)
})

test('each extra has a tag with a prefix, and a file', () => {
  for (const [tag, file] of Object.entries(extras)) {
    expect(tag).toMatch(tagShape)
    // `ubc-notes`: the name `notes` is taken in src/. `content/content`: maths, molecules and diagrams have a folder of files.
    if (file !== contentScript) expect(file).toMatch(/^[a-z]+(-[a-z]+)?$/)
  }
})

test('a tag with the prefix of a faculty loads its script too', async ({ page }) => {
  const { said } = await start(page, '<h1>Notes</h1>')
  await page.route('**/src/pick.js', (route) =>
    route.fulfill({
      body: "customElements.define('arts-pick', class extends HTMLElement { connectedCallback() { this.dataset.drawn = '' } })",
      contentType: 'text/javascript',
    }),
  )
  await page.evaluate(async () => {
    const { loadExtras } = await import('/src/extras.ts' as string)
    loadExtras({ 'arts-pick': 'pick' })
    document.body.append(document.createElement('arts-pick'))
  })
  await expect(page.locator('arts-pick[data-drawn]')).toHaveCount(1)
  expect(said).toEqual([])
})

test('the shape of a tag: a prefix, a hyphen and a name, in small letters', () => {
  for (const tag of ['ubc-timer', 'arts-pick']) expect(tag).toMatch(tagShape)
  for (const tag of ['timer', 'Arts-pick', 'arts-', '-pick', 'arts-pick-one', 'arts_pick', 'arts-pick2'])
    expect(tag).not.toMatch(tagShape)
})

/** An extra that takes an answer, so it has its own copy of answer.ts. */
const why = `
import { define } from './base.ts'
import { UbcAnswer, describe, makeNote } from './answer.ts'

class ArtsWhy extends UbcAnswer {
  static tag = 'arts-why'
  #note = makeNote('p')
  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'))
  }
  protected controls(): HTMLTextAreaElement[] { return [...this.querySelectorAll<HTMLTextAreaElement>(':scope > textarea')] }
  protected check(): void {}
  protected place(error: HTMLElement): void { this.append(error) }
  protected render(): void {
    this.#note.textContent = 'Words of arts-why'
    if (!this.contains(this.#note)) this.append(this.#note)
    for (const control of this.controls()) describe(control, this.#note, true)
  }
}
define(ArtsWhy)
`

test('the built core loads a built extra, from its own folder and with its own version, and the two work side by side', async ({
  page,
}, info) => {
  test.setTimeout(120_000)
  const copy = info.outputPath('copy')
  copyTo(copy)
  writeFileSync(join(copy, 'src/why.ts'), why)
  const list = join(copy, 'src/extras.ts')
  writeFileSync(
    list,
    readFileSync(list, 'utf8').replace(/(const extras: Record<string, string> = \{)/, "$1 'arts-why': 'why', "),
  )
  execFileSync('node', ['scripts/build.ts'], { cwd: copy, stdio: 'inherit' })

  const box = (name: string) =>
    `<textarea id="${name}" name="${name}" aria-label="${name}" autocomplete="off" required></textarea>`
  const asked: string[] = [],
    said: string[] = []
  const files = readdirSync(join(copy, 'dist')).filter((name) => /\.(js|css)$/.test(name))
  const routes: Record<string, Route> = Object.fromEntries(
    files.map((name) => [
      `GET /static/set/${name}`,
      ({ url, send }) => {
        asked.push(url.pathname + url.search)
        send(200, readFileSync(join(copy, 'dist', name), 'utf8'), {
          'content-type': name.endsWith('.css') ? 'text/css' : 'text/javascript',
        })
      },
    ]),
  )
  routes['GET /'] = ({ send }) =>
    send(
      200,
      `<!doctype html><html lang="en"><title>Two</title><link rel="stylesheet" href="/static/set/theme.css"><script type="module" src="/static/set/ubc.js?v=2"></script>
<main><form><ubc-writing name="a" max="50"><label>A ${box('a')}</label></ubc-writing>
<arts-why>${box('b')}<ubc-writing name="c" max="50"><label>C ${box('c')}</label></ubc-writing></arts-why><button>Send</button></form></main>`,
    )
  const server = await startClass({ routes })
  try {
    page.on('console', (message) => said.push(message.text()))
    await page.addInitScript(() => {
      const gone: string[] = []
      Object.assign(window, { gone })
      new MutationObserver((records) => {
        for (const { removedNodes } of records)
          for (const node of removedNodes)
            if (node instanceof Element && node.id.startsWith('ubc-note-')) gone.push(node.id)
      }).observe(document, { childList: true, subtree: true })
    })
    await page.goto(server.url)
    await expect(page.locator('arts-why:defined')).toHaveCount(1)
    expect(asked.sort()).toEqual(['/static/set/theme.css', '/static/set/ubc.js?v=2', '/static/set/why.js?v=2'])
    // The app moves the extra, with the ubc-writing and its note in it. The note would come back, but a person could be hearing it.
    await expect(page.locator('arts-why ubc-writing [id^="ubc-note-"]')).toHaveCount(1)
    await page.evaluate(() => {
      const extra = document.querySelector('arts-why')!
      extra.parentElement!.append(extra)
      return new Promise(requestAnimationFrame)
    })
    expect(
      await page.evaluate(() => (window as unknown as { gone: string[] }).gone),
      'the extra takes no note of another script',
    ).toEqual([])

    for (const name of ['a', 'c']) await page.locator(`#${name}`).fill('x'.repeat(60)) // too long, so each has a problem
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.locator('.ubc-error')).toHaveCount(3)
    const notes = await page.evaluate(() => ({
      ids: [...document.querySelectorAll('[id^="ubc-note-"]')].map(({ id }) => id),
      // For each box, the elements that hold the notes about it.
      owners: [...document.querySelectorAll('textarea')].map((box) => [
        box.id,
        box
          .getAttribute('aria-describedby')!
          .split(' ')
          .map(
            (id) =>
              document.getElementById(id)?.parentElement?.closest('ubc-writing, arts-why') ===
              box.closest('ubc-writing, arts-why'),
          ),
      ]),
    }))
    expect(new Set(notes.ids).size, 'each id is there once').toBe(notes.ids.length)
    // Its own note and the error, for each box. The extra did not take the notes of the ubc-writing inside it.
    expect(notes.owners).toEqual([
      ['a', [true, true]],
      ['b', [true, true]],
      ['c', [true, true]],
    ])
    expect(said).toEqual([])
  } finally {
    await server.close()
  }
})

/** What left the core on 2026-12-31. An app that set data or words before has the same page after. */
const left = { 'ubc-cards': 'cards', 'ubc-chart': 'chart', 'ubc-message': 'message' }

test('the core has five elements, and a page without cards, a chart or a message asks for none of their scripts', async ({
  page,
}) => {
  expect(extras).toMatchObject(left)
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  await open(page, 'examples/app/smallest.html')
  await page.evaluate(() => customElements.whenDefined('ubc-app'))
  const isThere = (tags: string[]) => page.evaluate((all) => all.map((tag) => !!customElements.get(tag)), tags)
  expect(await isThere(['ubc-app', 'ubc-stage', 'ubc-table', 'ubc-choice', 'ubc-writing'])).toEqual(Array(5).fill(true))
  expect(await isThere(Object.keys(left))).toEqual([false, false, false])
  expect(asked.filter((path) => path.endsWith('.js'))).toEqual(['/ui/ubc.js'])
})

test('data, settings and words that an app gives before the script of cards, a chart or a message are there after it', async ({
  page,
}) => {
  const said: string[] = []
  page.on('console', (message) => said.push(message.text()))
  await open(page, 'examples/app/smallest.html')
  let go = () => {}
  const wait = new Promise<void>((done) => (go = done))
  await page.route(/\/ui\/(cards|chart|message)\.js$/, async (route) => {
    await wait
    await route.fallback()
  })
  await page.evaluate(() => {
    document.querySelector('ubc-app')!.innerHTML =
      '<ubc-chart></ubc-chart><ubc-cards></ubc-cards><ubc-message kind="failed" hidden>We did not save it.</ubc-message>'
    const find = (tag: string) => document.querySelector(tag) as unknown as Record<string, unknown>
    find('ubc-chart').rows = [{ label: 'Methane', count: 2 }]
    find('ubc-chart').unit = 'people'
    find('ubc-cards').items = [{ id: 1, text: 'Less ice' }]
    find('ubc-message').hidden = false
  })
  // Before its script, a message is there to read.
  await expect(page.getByText('We did not save it.')).toBeVisible()
  go()
  await expect(page.locator('ubc-chart').getByText('Methane')).toBeVisible()
  await expect(page.locator('ubc-cards').getByText('Less ice')).toBeVisible()
  // The script comes after the words, and a screen reader still hears them.
  await expect(page.locator('ubc-message').getByRole('alert')).toContainText('We did not save it.')
  expect(await page.locator('ubc-chart').evaluate((chart) => (chart as unknown as { unit: string }).unit)).toBe(
    'people',
  )
  expect(said).toEqual([])
})

test('a page that asks for the script of an extra early gets it once', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  const html = (await readFile(new URL('../examples/chart/smallest.html', import.meta.url), 'utf8')).replace(
    '</head>',
    '<link rel="modulepreload" href="/ui/chart.js"></head>',
  )
  await page.route('http://ubc.test/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    return route.fulfill({ ...(await answerFor(pathname)), ...(pathname.endsWith('.html') && { body: html }) })
  })
  await page.goto('http://ubc.test/examples/chart/smallest.html')
  await page.evaluate(() => customElements.whenDefined('ubc-chart').then(() => undefined))
  expect(asked.filter((path) => path === '/ui/chart.js')).toHaveLength(1)
})

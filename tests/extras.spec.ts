// The core loads the script of an extra when a page has its tag.
import { expect, test, type Page } from '@playwright/test'
import { tagShape } from '../scripts/manifest.ts'
import { extras } from '../src/extras.ts'
import { open } from './open.ts'

const script = `
  window.runs = (window.runs ?? 0) + 1
  customElements.define('ubc-later', class extends HTMLElement { connectedCallback() { this.dataset.drawn = '' } })`

/** Opens a page with this HTML, and gives the extras `ubc-later` and `ubc-also`, both in later.js. */
async function start(page: Page, html: string, { answer = true } = {}) {
  const asked: string[] = [], said: string[] = []
  page.on('console', (message) => said.push(message.text()))
  await open(page, 'examples/app/smallest.html')
  await page.route('**/src/later.js', (route) => {
    asked.push(route.request().url())
    return answer ? route.fulfill({ body: script, contentType: 'text/javascript' }) : route.fulfill({ status: 404 })
  })
  await page.evaluate(async (html) => {
    document.querySelector('ubc-app')!.innerHTML = html
    const { loadExtras } = await import('/src/extras.ts' as string)
    loadExtras({ 'ubc-later': 'later', 'ubc-also': 'later' })
  }, html)
  return { asked, said }
}
const drawn = (page: Page) => page.locator('ubc-later[data-drawn]')

test('a page without the tag asks for nothing', async ({ page }) => {
  const { asked, said } = await start(page, '<h1>Notes</h1><p>ubc-later</p>')
  await page.evaluate(() => document.body.append(document.createElement('p')))
  await page.waitForTimeout(200)
  expect(asked).toEqual([])
  expect(said).toEqual([])
})

test('a tag that is there loads its script once, from the folder of the core, under the strict policy', async ({ page }) => {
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
  await page.evaluate(() => { document.body.append(document.createElement('ubc-later'), document.createElement('ubc-also')) })
  await expect(drawn(page)).toHaveCount(3)
  expect(new Set(asked).size).toBe(1)
  expect(await page.evaluate(() => (window as unknown as { runs: number }).runs)).toBe(1)
})

test('an element that the app loaded itself is not asked for', async ({ page }) => {
  await page.addInitScript(() => customElements.define('ubc-later', class extends HTMLElement {}))
  const { asked } = await start(page, '<ubc-later>one</ubc-later>')
  await page.waitForTimeout(200)
  expect(asked).toEqual([])
})

test('a script that does not load gives one warning that says what to do, and the words stay', async ({ page }) => {
  const { said } = await start(page, '<ubc-later>Ends at 11:05</ubc-later><ubc-later>and again</ubc-later>', { answer: false })
  await expect.poll(() => said.filter((each) => each.includes('<ubc-later> needs later.js'))).toHaveLength(1)
  await expect(page.getByText('Ends at 11:05')).toBeVisible()
})

test('each extra has a tag with a prefix, and a file', () => {
  for (const [tag, file] of Object.entries(extras)) {
    expect(tag).toMatch(tagShape)
    expect(file).toMatch(/^[a-z]+$/)
  }
})

test('a tag with the prefix of a faculty loads its script too', async ({ page }) => {
  const { said } = await start(page, '<h1>Notes</h1>')
  await page.route('**/src/pick.js', (route) => route.fulfill({ body: "customElements.define('arts-pick', class extends HTMLElement { connectedCallback() { this.dataset.drawn = '' } })", contentType: 'text/javascript' }))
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
  for (const tag of ['timer', 'Arts-pick', 'arts-', '-pick', 'arts-pick-one', 'arts_pick', 'arts-pick2']) expect(tag).not.toMatch(tagShape)
})

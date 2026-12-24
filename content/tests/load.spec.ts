import { readFileSync, readdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../src/index.ts'
import { open } from './open.ts'

const { diagram, formula, molecule }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
type Drawn = HTMLElement & { source: string }

const dist = new URL('./dist/content/', import.meta.url)
const drawFiles = (asked: string[]) => asked.filter((each) => /\/draw-/.test(each))
const renderers = (asked: string[]) => asked.filter((each) => /\/(formula|molecule|diagram)-/.test(each))
/** Blocks the files that match until the test calls the function that it returns. */
const blockUntil = (path: string) => {
  let isBroken = true
  return { block: { test: (each: string) => isBroken && each.includes(path) } as RegExp, repair: () => { isBroken = false } }
}
/** The words of the message, and the source when it shows after them. */
const shown = (page: Page, tag: string) => page.locator(tag).first().evaluate((element) => {
  const words = element.shadowRoot!.querySelector<HTMLElement>('.ubc-problem')
  const slot = element.shadowRoot!.querySelector('slot')!
  const isAfter = !!words && !!(words.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING)
  return (words?.checkVisibility() ? words.textContent! : '') + (isAfter && !slot.hidden ? element.textContent : '')
})

test('a page with only drawings of the server asks for no draw file and no renderer', async ({ page }) => {
  const { asked, said } = await open(page, `<p>${await formula('x^2')}</p>${await molecule('CCO', { name: 'Ethanol' })}${await diagram('A', { name: 'One step' })}`)
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  await page.waitForTimeout(200)
  expect([...drawFiles(asked), ...renderers(asked)]).toEqual([])
  expect(said).toEqual([])
})

test('ten elements ask for the draw file once, together with their renderer', async ({ page }) => {
  const { asked } = await open(page, '<p><ubc-formula>x</ubc-formula></p>'.repeat(10))
  await expect(page.locator('ubc-formula math')).toHaveCount(10)
  expect(drawFiles(asked)).toHaveLength(1)
  expect(renderers(asked)).toHaveLength(1)
})

test('the renderer does not wait for the draw file', async ({ page }) => {
  const { asked } = await open(page, '<p>Words</p>')
  let release = () => {}
  const held = new Promise<void>((done) => { release = done })
  await page.route('**/draw-*.js', async (route) => { await held; await route.fallback() })
  await page.locator('main').evaluate((main) => { main.innerHTML = '<ubc-formula>x</ubc-formula>' })
  await expect.poll(() => renderers(asked).length).toBe(1)
  release()
  await expect(page.locator('math')).toHaveText('x')
})

test('when the draw file does not load, the source stays, with a message', async ({ page }) => {
  const bad = '&lt;img src=x onerror=window.ran=true&gt;'
  const { said } = await open(page, `<ubc-diagram name="n">A--&gt;B</ubc-diagram><p><ubc-formula>x^2</ubc-formula></p><ubc-formula block>y</ubc-formula><ubc-molecule name="n">${bad}</ubc-molecule>`, { block: /\/draw-/ })
  await expect(page.locator('.ubc-problem')).toHaveCount(4)
  expect(await shown(page, 'ubc-diagram')).toBe('We could not draw this diagram. The part that draws it did not load. Here is what was written: A-->B')
  expect(await shown(page, 'ubc-formula')).toBe('We could not read this maths: x^2')
  expect(await shown(page, 'ubc-formula[block]')).toBe('We could not read this maths. The part that draws it did not load. Here is what was written: y')
  expect(await page.evaluate(() => 'ran' in window)).toBe(false)
  expect(await page.locator('img').count()).toBe(0)
  expect(said.filter((each) => !/404|draw-/.test(each))).toEqual([])
})

test('the event says that the draw file did not load', async ({ page }) => {
  await open(page, '<p>Words</p>', { block: /\/draw-/ })
  expect(await page.evaluate(() => new Promise((done) => {
    const all: unknown[] = []
    document.addEventListener('ubc-drawn', (event) => all.push((event as CustomEvent).detail))
    document.addEventListener('ubc-refit', () => done(all))
    document.querySelector('main')!.innerHTML = '<ubc-diagram name="n">A</ubc-diagram>'
  }))).toEqual([{ ok: false, message: 'The part that draws it did not load.' }])
})

for (const path of ['/draw-', '/diagram-']) test(`after ${path} did not load, a later try works`, async ({ page }) => {
  const { block, repair } = blockUntil(path)
  await open(page, '<ubc-diagram name="n">A</ubc-diagram>', { block })
  await expect(page.locator('.ubc-problem')).toBeVisible()
  repair()
  await page.locator('ubc-diagram').evaluate((element: Drawn) => { element.source = 'B' })
  await expect(page.locator('ubc-diagram svg')).toHaveText('B')
  await expect(page.locator('.ubc-problem')).toHaveCount(0)
})

test('after the draw file did not load, the same element with the same source tries again', async ({ page }) => {
  const { block, repair } = blockUntil('/draw-')
  await open(page, '<ubc-diagram name="n">A</ubc-diagram>', { block })
  await expect(page.locator('.ubc-problem')).toBeVisible()
  repair()
  await page.locator('ubc-diagram').evaluate((element) => element.parentNode!.append(element))
  await expect(page.locator('ubc-diagram svg')).toHaveText('A')
})

test('content.js names the draw file with its hash, and holds none of it', () => {
  const [file, ...others] = readdirSync(dist).filter((each) => each.startsWith('draw-'))
  expect(others).toEqual([])
  expect(file).toMatch(/^draw-[0-9A-Z]{8}\.js$/)
  const script = readFileSync(new URL('content.js', dist), 'utf8')
  expect(script).toContain(file)
  expect(script).not.toContain('mprescripts')
  expect(readFileSync(new URL('../index.js', dist), 'utf8')).not.toContain(file)
})

// ubc-flashcards with real formulas, molecules and diagrams on its cards. No drawing on the side of the answer may show, or be read, before the turn.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { settle } from '../../tests/look.ts'
import { folder } from '../scripts/examples.ts'
import { answer } from '../scripts/preview.ts'
import type * as Content from '../../src/content/index.ts'
import { open } from './open.ts'

const { drawIn }: typeof Content = await import(new URL('./real/dist/index.js', import.meta.url).href)

const source = readFileSync(join(folder, 'flashcards/source/deck.html'), 'utf8')
/** The eight cards, with no page around them. */
const cards = /<ol>([\s\S]*)<\/ol>/.exec(source)![1]!
const ids = [...cards.matchAll(/<li data-card="(\w+)"/g)].map(([, id]) => id!)
const deckOf = (inside: string) => `<ubc-flashcards><ol>${inside}</ol></ubc-flashcards>`

const deck = (page: Page) => page.locator('ubc-flashcards')
const button = (page: Page, name: string) => deck(page).getByRole('button', { name, exact: true })
const side = (page: Page, name: 'Question' | 'Answer') => deck(page).getByRole('group', { name, exact: true })

/** Every formula, molecule and diagram that has no drawing with a width. */
const undrawn = (page: Page) =>
  page.locator('ubc-formula, ubc-molecule, ubc-diagram').evaluateAll((all) =>
    all
      .filter((each) => {
        const drawings = [each, each.shadowRoot!].flatMap((root) => [...root.querySelectorAll('svg, math')])
        return !drawings.some((drawing) => drawing.getBoundingClientRect().width > 0)
      })
      .map((each) => each.outerHTML.slice(0, 80)),
  )
async function start(page: Page, html: string, width = 1200, height = 900) {
  await page.setViewportSize({ width, height })
  const heard = await open(page, html, { real: true })
  await page.evaluate(() => customElements.whenDefined('ubc-flashcards'))
  await expect.poll(() => undrawn(page)).toEqual([])
  await page.evaluate(() => document.fonts.ready)
  await settle(page)
  return heard
}
const still = (page: Page) => expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)

for (const from of ['server', 'browser'] as const)
  test(`each drawing is there before the first turn, on both sides and on cards that come later, drawn by the ${from}`, async ({
    page,
  }) => {
    await start(page, from === 'server' ? await drawIn(deckOf(cards)) : deckOf(cards))
    expect(await page.locator('ubc-formula, ubc-molecule, ubc-diagram').count()).toBe(7)
    await expect(button(page, 'Show the answer')).toBeVisible() // nobody turned a card
  })

test('a press on "Read as text" in a molecule opens it, and does not turn the card', async ({ page }) => {
  await start(page, deckOf(cards))
  const list = deck(page).getByText('Read as text').first()
  await list.click()
  await expect(page.locator('[data-ubc-now] ubc-molecule details')).toHaveAttribute('open')
  await expect(side(page, 'Question')).toHaveCount(1)
  await expect(button(page, 'Show the answer')).toBeVisible()
})

test('Enter on "Read as text" opens it, the card does not turn, and the focus stays', async ({ page }) => {
  await start(page, deckOf(cards))
  await page.locator('[data-ubc-now] ubc-molecule summary').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-ubc-now] ubc-molecule details')).toHaveAttribute('open')
  await expect(side(page, 'Question')).toHaveCount(1)
  await expect(page.locator('[data-ubc-now] ubc-molecule summary')).toBeFocused()
})

for (const layout of ['turn', 'beside'])
  for (const width of [1200, 390])
    test(`each molecule stands in the middle of its card, in ${layout} at ${width} px`, async ({ page }) => {
      await start(page, deckOf(cards).replace('<ubc-flashcards', `<ubc-flashcards layout="${layout}"`), width)
      const off = await page.locator('ubc-molecule').evaluateAll((all) =>
        all.map((molecule) => {
          const middle = (each: Element) => {
            const { left, right } = each.getBoundingClientRect()
            return (left + right) / 2
          }
          return Math.abs(middle(molecule.shadowRoot!.querySelector('svg')!) - middle(molecule.closest('li > div')!))
        }),
      )
      expect(off).toHaveLength(2)
      expect(Math.max(...off)).toBeLessThan(2)
    })

test('a press in a wide diagram that scrolls does not turn the card', async ({ page }) => {
  const steps = ['Plan', 'Collect', 'Clean', 'Explore', 'Model', 'Check', 'Share'].map(
    (word, at) => `S${at}[${word} the data]`,
  )
  await start(
    page,
    deckOf(
      `<li data-card="wide"><div><p>What is missing?</p><ubc-diagram name="Steps of a study" fit="scroll">flowchart LR\n  ${steps.join(' --> ')}</ubc-diagram></div><details><summary>Show the answer</summary><div><p>Consent.</p></div></details></li>`,
    ),
    390,
  )
  const box = page.locator('ubc-diagram .ubc-scroll')
  await expect(box).toHaveAttribute('tabindex', '0')
  await box.click()
  await expect(side(page, 'Question')).toHaveCount(1)
})

/** Firefox says this of some maths, as examples.spec.ts explains. */
const ofAccent = /Inferring the accent property from the core operator is deprecated/

for (const colorScheme of ['light', 'dark'] as const)
  test(`the page of the example says nothing in the console, and axe finds nothing on each side of each card, ${colorScheme}`, async ({
    page,
  }) => {
    test.slow()
    const said: string[] = []
    page.on('console', (message) => said.push(message.text()))
    page.on('pageerror', (error) => said.push(String(error)))
    const dist = fileURLToPath(new URL('./real/dist', import.meta.url))
    await page.route('**/*', async (route) =>
      route.fulfill(await answer(new URL(route.request().url()).pathname, dist)),
    )
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('http://ubc.test/flashcards/deck.html')
    const check = async (about: string) => {
      const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
      expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, about).toEqual([])
    }
    for (const id of ids) {
      await expect(page.locator(`[data-card="${id}"]`)).toHaveAttribute('data-ubc-now')
      await check(`${id}, question`)
      await button(page, 'Show the answer').click()
      await still(page)
      await check(`${id}, answer`)
      await button(page, 'Next').click()
    }
    expect(said.filter((each) => !ofAccent.test(each) && !each.includes('favicon'))).toEqual([])
  })

// ---- The answer, before the turn ----

/** All that the answer paints has one loud colour, also inside the drawings, which read these values. */
const loud = `
  ubc-flashcards details {
    --ubc-color-page: #f0f; --ubc-color-surface: #f0f; --ubc-color-text: #f0f; --ubc-color-muted: #f0f; --ubc-color-line: #f0f; --ubc-color-action: #f0f;
  }
  ubc-flashcards details, ubc-flashcards details * { background: #f0f !important; color: #f0f !important }`

/** How many points of the deck have the loud colour. */
async function loudPoints(page: Page): Promise<number> {
  const box = (await deck(page).boundingBox())!
  const clip = { x: box.x, y: box.y, width: Math.round(box.width), height: Math.round(box.height) }
  const shot = (await page.screenshot({ clip, animations: 'allow' })).toString('base64')
  return page.evaluate(async (text) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(text), (each) => each.charCodeAt(0))]))
    const canvas = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
    canvas.drawImage(picture, 0, 0)
    const { data } = canvas.getImageData(0, 0, picture.width, picture.height)
    let count = 0
    for (let at = 0; at < data.length; at += 4)
      if (data[at]! > 200 && data[at + 1]! < 90 && data[at + 2]! > 200) count++
    return count
  }, shot)
}

const late = [
  ['formula', '<ubc-formula block describe="Secret words"></ubc-formula>', '2x\\cos(x^2)'],
  ['molecule', '<ubc-molecule name="Secret words"></ubc-molecule>', 'CC(=O)Oc1ccccc1C(=O)O'],
  ['diagram', '<ubc-diagram name="Secret words"></ubc-diagram>', 'flowchart TD\n  A[Ask] --> B[Sign in]'],
] as const
for (const [what, html, source] of late)
  test(`a ${what} on the answer that draws itself late does not show, and is not read, before the turn`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 800, height: 900 })
    const card = `<li data-card="a"><div><p>Question</p></div><details><summary>Show the answer</summary><div>${html}</div></details></li>`
    await open(page, deckOf(card), { real: true })
    await page.evaluate((css) => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      document.adoptedStyleSheets.push(sheet)
    }, loud)
    await expect(button(page, 'Show the answer')).toBeVisible()
    const see = async (about: string) => {
      expect(await loudPoints(page), about).toBe(0)
      expect(await deck(page).ariaSnapshot(), about).not.toContain('Secret words')
      await expect(side(page, 'Answer'), about).toHaveCount(0)
    }
    expect(await undrawn(page), 'it is not there yet').toHaveLength(1)
    await see('before the drawing')
    // Its words come when the page is there already, and then the file that draws them.
    await page.locator(`ubc-${what}`).evaluate((element, text) => {
      element.textContent = text
    }, source)
    await expect.poll(() => undrawn(page)).toEqual([])
    await page.evaluate(() => document.fonts.ready)
    await settle(page)
    await see('with the drawing')
    await button(page, 'Show the answer').click()
    await still(page)
    expect(await loudPoints(page), 'the test can see an answer').toBeGreaterThan(10_000)
    await expect(side(page, 'Answer')).toBeFocused()
    expect(await deck(page).ariaSnapshot()).toContain('Secret words')
  })

test('with 200 cards, a press on "Show the answer" and the layout after it take less than 100 ms', async ({ page }) => {
  test.slow()
  // The server draws the eight, and the deck has them 25 times.
  const drawn = /<ol>([\s\S]*)<\/ol><\/ubc-flashcards>/.exec(await drawIn(deckOf(cards)))![1]!
  const all = Array.from({ length: 25 }, (_, at) => drawn.replace(/data-card="/g, `data-card="${at}-`)).join('')
  await start(page, deckOf(all))
  await expect(deck(page).getByText('Card 1 of 200', { exact: true })).toBeVisible()
  const times = await deck(page).evaluate(async (element) => {
    const { shadowRoot } = element
    const times: number[] = []
    for (let press = 0; press < 5; press++) {
      const before = performance.now()
      shadowRoot!.querySelector<HTMLButtonElement>('.turn')!.click()
      element.getBoundingClientRect() // the layout
      times.push(performance.now() - before)
      await Promise.all(document.getAnimations().map((each) => each.finished))
    }
    return times.sort((a, b) => a - b)
  })
  // The one in the middle, because another program can take the processor for a moment.
  expect(times[2], times.join(', ')).toBeLessThan(100)
})

test('on a stage of 1280 × 720 a card with a drawing fits, also when the drawing comes late', async ({ page }) => {
  let send = () => {}
  const wait = new Promise<void>((done) => {
    send = done
  })
  await page.setViewportSize({ width: 1280, height: 720 })
  // An author does this for a projector: no list to open, and a flowchart that is wide and not high.
  const forRoom = cards
    .replaceAll('<ubc-molecule ', '<ubc-molecule brief ')
    .replaceAll('<ubc-diagram ', '<ubc-diagram brief direction="right" ')
  const body = `<h1 slot="title">Say it to the person next to you</h1>${deckOf(forRoom)}`
  await open(page, `<ubc-stage>${body}</ubc-stage>`, {
    real: true,
    before: (path) => (/\/content\/(?!content\.)/.test(path) ? wait : undefined),
  })
  await expect(button(page, 'Show the answer')).toBeVisible()
  await page.evaluate(() => {
    Object.assign(window, { refits: 0 })
    document.querySelector('ubc-stage')!.addEventListener('ubc-refit', () => {
      ;(window as unknown as { refits: number }).refits++
    })
  })
  send()
  await expect.poll(() => undrawn(page)).toEqual([])
  expect(await page.evaluate(() => (window as unknown as { refits: number }).refits)).toBeGreaterThan(0)
  await page.evaluate(() => document.fonts.ready)
  for (const id of ids) {
    await expect(page.locator(`[data-card="${id}"]`)).toHaveAttribute('data-ubc-now')
    for (const name of ['Show the answer', 'Next']) {
      await settle(page)
      await settle(page)
      await expect(page.locator('ubc-stage .more:visible'), `${id}, before ${name}`).toHaveCount(0)
      // The words of the card itself. A drawing also has words that only a screen reader reads.
      const sizes = await page
        .locator('[data-ubc-now] > :not([inert])')
        .evaluate((side) =>
          [...side.querySelectorAll('p, th, td')].map((each) => parseFloat(getComputedStyle(each).fontSize)),
        )
      expect(Math.min(...sizes, 99), id).toBeGreaterThanOrEqual(24)
      await button(page, name).click()
    }
  }
})

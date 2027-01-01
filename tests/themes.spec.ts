import { execFileSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, test, type Page } from '@playwright/test'
import { pageIn, pages, themes } from '../examples/themes/build.ts'
import { themeSource, themeValues } from '../scripts/theme.ts'
import { adjust, expectFitted, settle, spacing, visit, wcag, windows, words } from './look.ts'
import { open } from './open.ts'
import { onePage } from './pages.ts'
import { declared, documented } from './values.ts'

const root = new URL('../', import.meta.url).pathname
const read = (path: string) => readFileSync(root + path, 'utf8')
const theme = themeSource()
const css = Object.fromEntries(themes.map((name) => [name, read(`examples/themes/${name}.css`)]))
const everyPage = globSync('examples/*/*.html', { cwd: root })
  .filter((path) => !/^examples\/(look|themes)\//.test(path))
  .sort()
const isStage = (path: string) => read(path).includes('<ubc-stage')
const schemes = ['light', 'dark'] as const
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core'), 'utf8')

test.describe('a theme is a stylesheet of named values alone', () => {
  const list = themeValues().split('An element sets these values')[0]!
  const known = new Set([...documented(list).keys(), ...declared(theme)])

  for (const [name, sheet] of Object.entries(css))
    test(name, () => {
      expect(sheet).toMatch(/^\/\* [\s\S]+?\*\/\n:root \{/) // it starts by saying what it is for
      const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '').trim()
      const [, body] = rules.match(/^:root \{([^{}]*)\}$/)!
      const lines = body!
        .split(';')
        .map((line) => line.trim())
        .filter(Boolean)
      for (const line of lines) expect(line).toMatch(/^--ubc-[\w-]+: \S/)
      expect(lines.map((line) => line.split(':')[0]!).filter((each) => !known.has(each))).toEqual([])
      expect(rules).not.toMatch(/url\(|@|!important/)
    })
})

test('each page in a theme is the default page with one more line, and is up to date', () => {
  for (const name of ['default', ...themes])
    for (const page of pages)
      expect(read(`examples/themes/${name}/${page}.html`), `run: node examples/themes/build.ts`).toBe(
        pageIn(name, page),
      )
})

for (const name of themes)
  test(`check-theme passes ${name}`, ({ browserName }) => {
    test.skip(browserName !== 'chromium', 'the command chooses its own browser')
    expect(
      execFileSync(process.execPath, ['scripts/check-theme.ts', `examples/themes/${name}.css`], {
        cwd: root,
        encoding: 'utf8',
      }),
    ).toContain('Every pair passes')
  })

/** Runs axe on the page as it is. It is in the page already, so this is quick. */
const axe = (page: Page) =>
  page.evaluate(async (tags) => {
    const { violations } = await (
      window as unknown as {
        axe: {
          run: (
            options: object,
          ) => Promise<{ violations: { id: string; nodes: { html: string; failureSummary?: string }[] }[] }>
        }
      }
    ).axe.run({ runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })
    return violations.map(
      ({ id, nodes }) => `${id}: ${nodes.map((node) => `${node.html} ${node.failureSummary}`).join('; ')}`,
    )
  }, wcag)

const setScheme = async (page: Page, scheme: string) => {
  await page.emulateMedia({ colorScheme: scheme as 'light' | 'dark' })
  await page.evaluate((scheme) => document.querySelector('ubc-stage')?.setAttribute('scheme', scheme), scheme)
}
/** How far the page scrolls sideways. */
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** At 320 px the links of these pages are always behind a button. Other pages have it too, when their links need the room. */
const withMenu = ['course', 'everything', 'many-links'].map((name) => `examples/app/${name}.html`)

// One page of the browser shows one example in each theme. Chromium has all of them.
for (const path of [
  ...everyPage,
  'examples/themes/default/projector.html',
  'examples/themes/default/presenter.html',
  'examples/themes/default/phone.html',
])
  test(`in each theme, ${path}`, onePage, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' && !path.startsWith('examples/themes/'), 'Chromium has every page')
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, path)
    await page.evaluate(axeSource)
    for (const name of themes) {
      await adjust(page, css[name]!)
      await page.setViewportSize({ width: 1440, height: 900 })
      for (const scheme of schemes) {
        await setScheme(page, scheme)
        await settle(page)
        expect(await axe(page), `${name}, ${scheme}`).toEqual([])
      }
      if (isStage(path))
        for (const [width, height] of windows) {
          await page.setViewportSize({ width, height })
          await settle(page)
          const all = await words(page)
          expect(all.length).toBeGreaterThan(3)
          // The class does not read this button of the timer. It is for the person at the computer.
          expect(
            all.filter(({ text, size }) => size < 24 && text !== 'Hide the time'),
            `${name}, ${width}: under 24 px`,
          ).toEqual([])
          expect(await sideways(page), `${name}, ${width}`).toBe(0)
          if (path.endsWith('themes/default/projector.html')) await expectFitted(page, `${name}, ${width}`)
        }
      await page.setViewportSize({ width: 320, height: 640 })
      await settle(page)
      expect(await sideways(page), `${name}, 320 px`).toBe(0)
      expect(await axe(page), `${name}, 320 px`).toEqual([])
      const menu = page.locator('ubc-app header button[aria-expanded]') // "full" has a Close button too
      const hasMenu = await menu.isVisible()
      if (withMenu.includes(path)) expect(hasMenu, `${name}, 320 px`).toBe(true)
      if (hasMenu) {
        for (const scheme of schemes) {
          await setScheme(page, scheme)
          await menu.click()
          await expect(page.locator('ubc-app .links')).toBeVisible() // it can hold only the person and Sign out
          expect(await axe(page), `${name}, ${scheme}, with the menu open`).toEqual([])
          expect(await sideways(page), `${name}, with the menu open`).toBe(0)
          await page.keyboard.press('Escape') // "full" covers the button
          await expect(menu).toHaveAttribute('aria-expanded', 'false')
        }
      }
      if (path.startsWith('examples/themes/')) {
        await adjust(page, `${css[name]} ${spacing}`)
        await settle(page)
        expect(await sideways(page), `${name}, 320 px, with the text spacing of WCAG 1.4.12`).toBe(0)
      }
    }
  })

test('each thing to press is at least 44 px high in each theme', async ({ page }) => {
  for (const each of ['presenter', 'phone'])
    for (const name of themes) {
      await visit(page, `examples/themes/${name}/${each}.html`)
      const heights = await page
        .locator('button:visible, ubc-choice label, ubc-app a:visible:not(.skip)')
        .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().height))
      expect(heights.length).toBeGreaterThan(5)
      expect(Math.min(...heights), `${name}, ${each}`).toBeGreaterThanOrEqual(44)
    }
})

// The look that each new value had before it had a name, and that the value changes it. The first is the default look, so
// nobody should change it to make a test pass.
const inside = (host: string, part: string) => [host, part] as const
const stage = 'examples/stage/light.html',
  chart = 'examples/chart/presenter.html',
  choice = 'examples/choice/one.html',
  cards = 'examples/cards/presenter.html',
  table = 'examples/table/grades.html'
for (const [value, path, where, property, before, set, after] of [
  ['line-height', choice, 'form > p', 'line-height', '24px', '2', '32px'],
  ['heading-width', chart, 'h1', 'max-width', /^\d+(\.\d+)?px$/, '300px', '300px'],
  ['table-cell-padding', table, 'tbody td', 'padding-top', '12px', '3px', '3px'],
  ['stage-padding', stage, inside('ubc-stage', '.page'), 'padding', '40.5px 57.6px 0px', '9px', '9px'],
  ['stage-gap', stage, inside('ubc-stage', '.body'), 'gap', '31.5px 72px', '9px 8px', '9px 8px'],
  ['stage-title-text', stage, 'ubc-stage h1', 'color', 'oklch(0.248 0.0783964 252.592)', 'red', 'rgb(255, 0, 0)'],
  [
    'stage-note-text',
    stage,
    'ubc-stage p[slot=title]',
    'color',
    'oklch(0.455 0.0417546 254.592)',
    'red',
    'rgb(255, 0, 0)',
  ],
  [
    'stage-aside-align',
    stage,
    inside('ubc-stage', '.aside .scroller'),
    'justify-content',
    'space-between',
    'start',
    'start',
  ],
  ['chart-bar-radius', chart, inside('ubc-chart', '.bar'), 'border-radius', '0px', '9px', '9px'],
  ['chart-row-height', chart, inside('ubc-chart', 'li'), 'min-height', '48px', '9px', '9px'],
  ['choice-radius', choice, 'ubc-choice label', 'border-radius', '4px', '9px', '9px'],
  [
    'cards-background',
    cards,
    inside('ubc-cards', 'li'),
    'background-color',
    'rgba(0, 0, 0, 0)',
    'red',
    'rgb(255, 0, 0)',
  ],
  ['cards-padding', cards, inside('ubc-cards', 'li'), 'padding-left', '0px', '9px', '9px'],
  ['cards-radius', cards, inside('ubc-cards', 'li'), 'border-radius', '0px', '9px', '9px'],
  ['cards-gap', cards, inside('ubc-cards', 'ul'), 'gap', '0px 36px', '9px 8px', '9px 8px'],
] as const)
  test(`--ubc-${value} changes its part, and without it the default look is as before`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await visit(page, path)
    const get = () =>
      page.evaluate(
        ([where, property]) => {
          const el =
            typeof where === 'string'
              ? document.querySelector(where)!
              : document.querySelector(where[0]!)!.shadowRoot!.querySelector(where[1]!)!
          return getComputedStyle(el).getPropertyValue(property)
        },
        [where, property] as [string | string[], string],
      )
    const same = (wanted: string | RegExp) => async () => {
      const real = await get()
      if (wanted instanceof RegExp) return expect(real).toMatch(wanted)
      const numbers = (text: string) =>
        text
          .split(/[ ,()]+/)
          .map((part) => (part && !Number.isNaN(parseFloat(part)) ? Math.round(parseFloat(part) * 50) / 50 : part))
      expect(numbers(real)).toEqual(numbers(wanted))
    }
    await same(before)()
    await adjust(page, `:root { --ubc-${value}: ${set} }`)
    await settle(page)
    await same(after)()
  })

test('strong words and a code in a link at the bottom of a stage have the colour of the link', async ({ page }) => {
  await visit(page, stage)
  const same = await page.locator('ubc-stage').evaluate((el) => {
    el.insertAdjacentHTML(
      'beforeend',
      '<p slot="aside"><a href="#">Join at <strong>poll.example.ca</strong> <code>KMPT</code></a></p>',
    )
    const link = el.querySelector('a')!
    return [...link.children].map((child) => getComputedStyle(child).color === getComputedStyle(link).color)
  })
  expect(same).toEqual([true, true])
})

test('the band behind a question reaches the edges of the window, and by default there is none', async ({ page }) => {
  const at = async (x: number, y: number) =>
    (await page.screenshot({ clip: { x, y, width: 1, height: 1 } })).toString('base64')
  await visit(page, stage)
  const white = await at(1, 1)
  expect(await at(1438, 60)).toBe(white)
  await adjust(page, ':root { --ubc-stage-title-background: #ffcd00 }')
  await settle(page)
  const band = await at(1, 1)
  expect(band).not.toBe(white)
  expect(await at(1438, 60)).toBe(band)
  expect(await at(1438, 890)).toBe(white)
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]),
  ).toEqual([0, 0])
})

test.describe('the page that shows the themes', () => {
  const index = 'examples/themes/index.html'
  const pictures = (page: Page) =>
    page
      .locator('.pages iframe')
      .evaluateAll((all) =>
        all.map(
          (frame) =>
            (frame as HTMLIFrameElement).contentWindow!.location.pathname +
            (frame as HTMLIFrameElement).contentWindow!.location.search,
        ),
      )

  /** Each picture has loaded: the three large ones in this theme, and all of them in these colours. */
  const loaded = (page: Page, name: string, scheme: string) =>
    expect
      .poll(() =>
        page.locator('iframe').evaluateAll((all) =>
          all.map((frame) => {
            const { location, document } = (frame as HTMLIFrameElement).contentWindow!
            return document.readyState === 'complete' ? location.pathname + location.search : 'not yet'
          }),
        ),
      )
      .toEqual(
        [
          ...['default', ...themes].map((each) => [each, 'projector']),
          ...pages.map((each) => [name, each]),
          [name, 'course', '&menu=open'],
        ].map(([a, b, menu = '']) => `/examples/themes/${a}/${b}.html?scheme=${scheme}${menu}`),
      )

  test('a person changes the theme and the colours by keyboard, and hears it', async ({ page }) => {
    const said: string[] = []
    // The page that loads again can stop a frame that has not finished, and Firefox says so.
    page.on('console', (message) => {
      if (!message.text().includes('Loading failed for the module')) said.push(message.text())
    })
    page.on('pageerror', (error) => said.push(error.message))
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, index)
    const status = page.getByRole('status')
    await expect(status).toHaveText('The pages below show Default, light.')
    await loaded(page, 'default', 'light')
    await page.getByRole('radio', { name: 'Default' }).focus()
    await page.keyboard.press('ArrowRight')
    await loaded(page, 'quiet-page', 'light')
    await page.keyboard.press('ArrowRight')
    await loaded(page, 'back-row', 'light')
    await expect(page.getByRole('radio', { name: 'Back row' })).toBeFocused()
    await expect(status).toHaveText('The pages below show Back row, light.')
    await page.getByRole('radio', { name: 'Light' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(status).toHaveText('The pages below show Back row, dark.')
    await loaded(page, 'back-row', 'dark')
    await expect(page.getByRole('link', { name: 'Open the presenter page' })).toHaveAttribute(
      'href',
      'back-row/presenter.html?scheme=dark',
    )
    await page.reload()
    await expect(status).toHaveText('The pages below show Back row, dark.')
    await loaded(page, 'back-row', 'dark')
    await page.getByRole('radio', { name: 'Light' }).check()
    await page.getByRole('radio', { name: 'Default' }).check()
    await loaded(page, 'default', 'light')
    expect(said).toEqual([])
  })

  test('one picture is a phone with the menu open', async ({ page }) => {
    await open(page, `${index}?theme=lab-bench&scheme=dark`)
    await page.locator('.menu').scrollIntoViewIfNeeded() // WebKit draws nothing in a frame that is out of view
    await expect(page.frameLocator('.menu iframe').locator('ubc-app header button')).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(page.getByRole('link', { name: 'Open the menu page' })).toHaveAttribute(
      'href',
      'lab-bench/course.html?scheme=dark&menu=open',
    )
  })

  test('the menu page has a menu in a narrow window, as the words below its link say', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, index)
    await expect(page.locator('.menu ~ p').last()).toHaveText(
      'A wide window has no menu. Make the window as narrow as a phone, then press Menu.',
    )
    await page.getByRole('link', { name: 'Open the menu page' }).click()
    await page.waitForURL(/menu=open/)
    for (let i = 0; i < 2; i++) await settle(page) // scheme.js looks for a menu two frames after the page has loaded
    const menu = page.getByRole('button', { name: 'Menu' })
    await expect(page.getByRole('link', { name: 'Field report' })).toBeVisible()
    await expect(menu).toBeHidden()
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('link', { name: 'Field report' })).toBeHidden()
    await menu.click()
    await expect(page.getByRole('link', { name: 'Field report' })).toBeVisible()
  })

  test('each page opens alone, in the colours that the address gives', async ({ page }) => {
    await open(page, 'examples/themes/back-row/projector.html?scheme=dark')
    await expect(page.locator('ubc-stage')).toHaveAttribute('scheme', 'dark')
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(58, 65, 73)')
  })

  test('without the script it shows the default, with links to each page in each theme', async ({ page }) => {
    await open(page, index, { script: false })
    await expect(page.locator('form')).toBeHidden()
    expect(await pictures(page)).toEqual(
      [...pages, 'course'].map(
        (each, i) => `/examples/themes/default/${each}.html?scheme=light${i === pages.length ? '&menu=open' : ''}`,
      ),
    )
    const links = await page.locator('table a').evaluateAll((all) => all.map((link) => link.getAttribute('href')))
    for (const name of ['default', ...themes]) for (const each of pages) expect(links).toContain(`${name}/${each}.html`)
    for (const name of themes) expect(links).toContain(`${name}.css`)
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await sideways(page)).toBe(0)
  })

  test('axe finds nothing, wide and at 320 px, in light and dark, and the page has no inline style or script', async ({
    page,
  }) => {
    expect(read(index)).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
    await open(page, index)
    await page.evaluate(axeSource)
    for (const scheme of ['Light', 'Dark'])
      for (const width of [1440, 320]) {
        await page.setViewportSize({ width, height: 900 })
        await page.getByRole('radio', { name: scheme }).check()
        await settle(page)
        expect(await axe(page), `${scheme}, ${width}`).toEqual([])
        expect(await sideways(page), `${scheme}, ${width}`).toBe(0)
      }
  })
})

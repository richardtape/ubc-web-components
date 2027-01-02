// The example pages of examples/formula/, served as the preview server serves them, with the real build.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { folder as examples, make } from '../scripts/examples.ts'
import { answer } from '../scripts/preview.ts'
import type * as Content from '../../src/content/index.ts'

const dist = fileURLToPath(new URL('./real/dist', import.meta.url))
const { drawIn }: typeof Content = await import(new URL('./real/dist/index.js', import.meta.url).href)

const folder = join(examples, 'formula')
const pages = ['arrives', 'chemistry', 'looks', 'projector', 'quiz', 'reading', 'sent', 'smallest', 'tutor', 'wrong']
const phone = { width: 390, height: 844 }
const laptop = { width: 1280, height: 720 }

/** Firefox says this of each \bar, because Temml writes no `accent` on its <mover>: it takes away a space in other browsers. */
const ofAccent = /Inferring the accent property from the core operator is deprecated/

/** Opens one example. It returns what the console and the policy said, what did not load, and what the page posted. */
async function open(page: Page, name: string) {
  const said: string[] = []
  const posted: string[] = []
  page.on('console', (message) => {
    if (!ofAccent.test(message.text())) said.push(message.text())
  })
  page.on('pageerror', (error) => said.push(String(error)))
  await page.route('**/*', async (route) => {
    const request = route.request()
    const { host, pathname } = new URL(request.url())
    if (host !== 'ubc.test') {
      said.push(`asks for ${request.url()}`)
      return route.abort()
    }
    if (pathname === '/favicon.ico') return route.fulfill({ status: 204 })
    if (request.method() === 'POST') posted.push(request.postData() ?? '')
    const { status, headers, body } = await answer(pathname, dist)
    if (status !== 200) said.push(`${status} ${pathname}`)
    return route.fulfill({ status, headers, body })
  })
  await page.goto(`http://ubc.test/formula/${name}.html`)
  return { said, posted }
}

/** Every equation of the page shows as maths, and the maths font is there. */
async function drawn(page: Page) {
  await expect
    .poll(() =>
      page
        .locator('ubc-formula')
        .evaluateAll(
          (all) =>
            all.filter(
              (each) =>
                !['math', '.ubc-problem'].some(
                  (part) => each.querySelector(part) || each.shadowRoot?.querySelector(part),
                ),
            ).length,
        ),
    )
    .toBe(0)
  // wrong.html has two mistakes, and arrives.html makes its equation by script.
  await expect(page.locator('.ubc-problem')).toHaveCount(page.url().endsWith('/wrong.html') ? 2 : 0)
  if (page.url().endsWith('/arrives.html') && (await page.evaluate(() => !!customElements)))
    await expect(page.locator('ubc-formula math')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Waits until the elements have seen the new size: each box that scrolls is a stop for the keyboard. WebKit can take a frame longer than axe. */
const settled = (page: Page) =>
  expect
    .poll(() =>
      page
        .locator('ubc-formula .ubc-scroll')
        .evaluateAll(
          (all) =>
            all.filter(
              (box) => box.scrollWidth > box.clientWidth + 1 && !box.closest('label') && !box.hasAttribute('tabindex'),
            ).length,
        ),
    )
    .toBe(0)

test('each made page is as scripts/examples.ts makes it now', async () => {
  const made = await make(drawIn)
  expect([...made.keys()].filter((file) => file.startsWith('formula/'))).toEqual(
    pages.map((name) => `formula/${name}.html`),
  )
  expect(globSync('*/*.html', { cwd: examples }).sort(), 'a page with no source').toEqual([...made.keys()])
  for (const [file, text] of made)
    expect(readFileSync(join(examples, file), 'utf8'), `${file} is old. Run node content/scripts/examples.ts`).toBe(
      text,
    )
})

test('scripts/examples.ts takes every folder of examples/', async ({}, info) => {
  const from = info.outputPath('examples')
  for (const kind of ['diagram', 'formula']) {
    mkdirSync(join(from, kind, 'source'), { recursive: true })
    writeFileSync(join(from, kind, 'source/one.html'), `<!doctype html>\n<p><ubc-formula>x</ubc-formula> ${kind}</p>\n`)
  }
  const made = await make(drawIn, from)
  expect([...made.keys()]).toEqual(['diagram/one.html', 'formula/one.html'])
  for (const text of made.values())
    expect(text).toMatch(
      /^<!doctype html>\n<!-- Made by scripts\/examples\.ts from source\/one\.html\. Do not edit it\. -->\n<p><ubc-formula><math/,
    )
})

test('the preview server lists the pages under the policy, and gives no other file', async () => {
  const first = await answer('/', dist)
  expect(first.headers['content-security-policy']).toBe("default-src 'self'; style-src 'self'; script-src 'self'")
  for (const name of pages) expect(first.body).toContain(`href="/formula/${name}.html"`)
  for (const path of [
    '/nothing.html',
    '/../../package.json',
    '/ui/content/../../package.json',
    '/ui//etc/hosts',
    '/.gitignore',
  ])
    expect((await answer(path, dist)).status, path).toBe(404)
})

for (const name of pages) {
  test(`${name} opens with no message under the policy, and draws each equation`, async ({ page }) => {
    const { said } = await open(page, name)
    await page.waitForLoadState('load')
    await drawn(page)
    // The elements style their own parts by script, which the policy allows. So this looks at the file.
    expect(readFileSync(join(folder, `${name}.html`), 'utf8')).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)/)
    expect(said).toEqual([])
  })

  for (const colorScheme of ['light', 'dark'] as const)
    test(`axe finds nothing on ${name}, ${colorScheme}, on a phone and a laptop`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await open(page, name)
      await drawn(page)
      for (const size of [phone, laptop]) {
        await page.setViewportSize(size)
        await settled(page)
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
        expect(violations, `${size.width}`).toEqual([])
      }
    })

  test(`${name} does not scroll sideways on a phone`, async ({ page }) => {
    await page.setViewportSize(phone)
    await open(page, name)
    await drawn(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(phone.width)
  })
}

test.describe('with no script', () => {
  test.use({ javaScriptEnabled: false })

  for (const name of pages.filter((each) => each !== 'tutor'))
    test(`${name} shows its words and its maths`, async ({ page }) => {
      await open(page, name)
      await expect(page.locator('h1')).toBeVisible()
      for (const each of await page.locator('ubc-formula:not(:has(.ubc-problem))').all())
        await expect(each.locator('math')).toBeVisible()
    })

  // The docs show it so, at 320 px, and a box that scrolls has no stop for the keyboard there.
  test('the projector page in a small window has no maths that scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 286, height: 700 })
    await open(page, 'projector')
    const [box, line] = [await page.locator('.ubc-scroll').boundingBox(), await page.locator('.ubc-line').boundingBox()]
    expect(line!.width).toBeLessThanOrEqual(box!.width + 0.5)
  })

  test('tutor shows its source', async ({ page }) => {
    await open(page, 'tutor')
    await expect(page.locator('ubc-formula').first()).toContainText('n - 1')
    await expect(page.locator('ubc-formula').first()).toBeVisible()
  })
})

test('server.js of the examples draws with await, under the names of the package', async ({}, info) => {
  const express = info.outputPath('express.mjs')
  // Express is not installed. This stands in for the three things that the file uses.
  writeFileSync(
    express,
    `const routes = {}
const express = () => ({ use() {}, get: (path, handler) => { routes[path] = handler }, listen() {} })
express.static = () => null
express.routes = routes
export default express
`,
  )
  const at = (path: string) => new URL(path, import.meta.url).href
  const server = info.outputPath('server.mjs')
  writeFileSync(
    server,
    readFileSync(join(folder, 'server.js'), 'utf8')
      .replace("'express'", "'./express.mjs'")
      .replace("'ubc-web-components/content'", `'${at('./real/dist/index.js')}'`)
      .replace("'ubc-web-components'", `'${at('../../dist/node.js')}'`),
  )
  await import(pathToFileURL(server).href)
  const { routes } = (await import(pathToFileURL(express).href)).default as {
    routes: Record<string, (request: object, response: { send(html: string): void }) => Promise<void>>
  }
  let html = ''
  await routes['/interval.html']!(
    {},
    {
      send: (sent) => {
        html = sent
      },
    },
  )
  expect(html.match(/<math/g)).toHaveLength(2)
  expect(html).toContain('id="equation-2.2"')
  expect(html).not.toContain('[object Promise]')
})

test('the projector page fits on one screen', async ({ page }) => {
  await page.setViewportSize(laptop)
  await open(page, 'projector')
  await drawn(page)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(laptop.height)
  await expect(page.locator('ubc-stage [role="region"]')).toHaveCount(0)
})

test('maths in the title of a projector page leaves the words large', async ({ page }) => {
  await page.setViewportSize(laptop)
  await open(page, 'projector')
  await drawn(page)
  const size = () => page.locator('h1').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  for (const latex of ['x^2', 'x_2', '\\frac{a}{b}', '\\int_0^1 x\\,dx']) {
    await page.locator('h1').evaluate((el, latex) => {
      el.innerHTML = 'What is <ubc-formula></ubc-formula>?'
      el.firstElementChild!.textContent = latex
    }, latex)
    await drawn(page)
    await expect.poll(size, latex).toBeGreaterThan(40)
    await expect(page.locator('ubc-stage [role="region"]')).toHaveCount(0)
  }
})

test('each choice of the quiz has a name of its own for a screen reader', async ({ page, browserName }) => {
  await open(page, 'quiz')
  await drawn(page)
  for (const name of [
    /3 divided by 40$/,
    /times 3 divided by the square root of 40$/,
    /times 3$/,
    /minus 3 divided by the square root of 40$/,
  ])
    await expect(page.getByRole('radio', { name })).toHaveCount(1)
  // Playwright works out a name by itself. Chrome's own tree gives no words for MathML, so without describe each name there is empty.
  if (browserName !== 'chromium') return
  const session = await page.context().newCDPSession(page)
  const { nodes } = await session.send('Accessibility.getFullAXTree')
  const names = nodes.filter((node) => node.role?.value === 'radio').map((node) => String(node.name?.value ?? ''))
  expect(names.map((name) => name.includes('12 plus or minus'))).toEqual([true, true, true, true])
})

test('each choice of the quiz selects by a click on its maths', async ({ page }) => {
  const { said } = await open(page, 'quiz')
  await drawn(page)
  const radios = page.getByRole('radio')
  await expect(radios).toHaveCount(4)
  for (let i = 0; i < 4; i++) {
    await page.locator('label math').nth(i).click()
    await expect(radios.nth(i)).toBeChecked()
  }
  expect(said).toEqual([])
})

test('each choice of the quiz selects by keyboard, and the form posts it', async ({ page }) => {
  const { said, posted } = await open(page, 'quiz')
  await drawn(page)
  const radios = page.getByRole('radio')
  await radios.first().focus()
  await page.keyboard.press('Space')
  await expect(radios.first()).toBeChecked()
  for (let i = 1; i < 4; i++) {
    await page.keyboard.press('ArrowDown')
    await expect(radios.nth(i)).toBeChecked()
    await expect(radios.nth(i)).toBeFocused()
  }
  await page.getByRole('button', { name: 'Send answer' }).click()
  await expect(page.locator('h1')).toHaveText('We have your answer')
  expect(posted).toEqual(['q=d'])
  expect(said).toEqual([])
})

test('50 equations in one answer draw once each, and no equation that is there moves', async ({ page }) => {
  const { said } = await open(page, 'tutor')
  await drawn(page)
  const result = await page.evaluate(async () => {
    const answer = document.querySelector('#answer')!
    const at = (element: Element) => {
      const { x, y } = element.getBoundingClientRect()
      return `${Math.round(x + scrollX)},${Math.round(y + scrollY)}`
    }
    const places = new Map<Element, ReturnType<typeof at>>(
      [...answer.querySelectorAll('ubc-formula')].map((each) => [each, at(each)]),
    )
    const before = places.size
    const times = new Map<Element, number>()
    const moved: string[] = []
    const look = () => {
      for (const [each, place] of places)
        if (at(each) !== place) moved.push(`${each.textContent}: ${place} to ${at(each)}`)
    }
    answer.addEventListener('ubc-drawn', (event) => {
      const element = event.target as Element
      look()
      times.set(element, (times.get(element) ?? 0) + 1)
      places.set(element, at(element))
    })
    for (let i = 0; i < 50; i++) {
      const element = document.createElement('ubc-formula')
      element.setAttribute('block', '')
      element.textContent = `\\sum_{i=1}^{n} \\frac{x_i}{${i + 1}}`
      answer.append(element)
    }
    while (times.size < 50) await new Promise((done) => setTimeout(done, 50))
    await new Promise((done) => setTimeout(done, 500))
    look()
    return {
      before,
      times: [...times.values()],
      maths: [...times.keys()].filter((each) => each.shadowRoot!.querySelector('math')).length,
      moved,
    }
  })
  expect(result.before).toBeGreaterThan(5)
  expect(result.times).toEqual(Array(50).fill(1))
  expect(result.maths).toBe(50)
  expect(result.moved).toEqual([])
  expect(said).toEqual([])
})

test('the three looks stand one below the other on a phone, and beside each other on a laptop', async ({ page }) => {
  await page.setViewportSize(phone)
  await open(page, 'looks')
  await drawn(page)
  const corners = () =>
    page
      .locator('.looks > section')
      .evaluateAll((all) => all.map((each) => each.getBoundingClientRect()).map(({ x, y }) => ({ x, y })))
  const below = await corners()
  expect(new Set(below.map(({ x }) => x)).size).toBe(1)
  expect(below[0]!.y < below[1]!.y && below[1]!.y < below[2]!.y).toBe(true)
  await page.setViewportSize(laptop)
  const beside = await corners()
  expect(new Set(beside.map(({ y }) => y)).size).toBe(1)
  expect(beside[0]!.x < beside[1]!.x && beside[1]!.x < beside[2]!.x).toBe(true)
})

test('each link of the looks page goes to the equation of its own look', async ({ page }) => {
  await page.setViewportSize(phone)
  await open(page, 'looks')
  await drawn(page)
  for (const look of ['lines', 'textbook', 'board']) {
    await page.locator(`a[href="#${look}-2.2"]`).click()
    await expect(page.locator(`[id="${look}-2.2"]`)).toBeInViewport()
  }
})

/** The size of the maths of one equation, in px. */
const sizeOf = (page: Page, selector: string) =>
  page.locator(`${selector} math`).evaluate((math) => Number.parseFloat(getComputedStyle(math).fontSize))

test('each numbered equation shows its number', async ({ page }) => {
  for (const [name, numbers] of [
    ['reading', ['2.1', '2.2', '2.3', '2.4']],
    ['chemistry', ['4.1', '4.2', '4.3', '4.4']],
    ['projector', ['2.2']],
    ['looks', ['2.2', '2.2', '2.2']],
  ] as const) {
    await open(page, name)
    await expect(page.locator('.ubc-number')).toHaveText(numbers.map((number) => `Equation ${number}`))
    await page.unrouteAll()
  }
})

test('each link of the reading and the chemistry goes to its equation', async ({ page }) => {
  for (const name of ['reading', 'chemistry']) {
    await page.setViewportSize(phone)
    await open(page, name)
    await drawn(page)
    for (const link of await page.locator('a[href^="#equation-"]').all()) {
      const id = (await link.getAttribute('href'))!.slice(1)
      await page.evaluate(() => scrollTo(0, 0))
      await link.click()
      await expect(page.locator(`[id="${id}"]`)).toBeInViewport()
    }
    await page.unrouteAll()
  }
})

test.describe('a link with no script', () => {
  test.use({ javaScriptEnabled: false })

  test('goes to equation 2.2', async ({ page }) => {
    await page.setViewportSize(phone)
    await open(page, 'reading')
    await page.locator('a[href="#equation-2.2"]').click()
    await expect(page.locator('[id="equation-2.2"]')).toBeInViewport()
  })
})

test('lines, textbook and board each have their own size and place', async ({ page }) => {
  await page.setViewportSize(laptop)
  await open(page, 'looks')
  await drawn(page)
  const sizes = await Promise.all(['lines', 'textbook', 'board'].map((look) => sizeOf(page, `[id="${look}-2.2"]`)))
  expect(sizes[0]!).toBeLessThan(sizes[1]!)
  expect(sizes[1]!).toBeLessThan(sizes[2]!)
  const left = async (selector: string) => (await page.locator(selector).boundingBox())!.x
  expect(await left('[id="lines-2.2"] .ubc-number')).toBeLessThan(await left('[id="lines-2.2"] math'))
  expect(await left('[id="textbook-2.2"] .ubc-number')).toBeGreaterThan(await left('[id="textbook-2.2"] math'))
})

test('the board equation stands out in the reading and on the projector, and the chemistry is in the middle', async ({
  page,
}) => {
  await open(page, 'reading')
  await drawn(page)
  expect(await sizeOf(page, '[number="2.2"]')).toBeGreaterThan(await sizeOf(page, '[number="2.1"]'))
  await page.unrouteAll()
  await open(page, 'chemistry')
  await drawn(page)
  const [line, box] = await Promise.all([
    page.locator('[number="4.2"] math').boundingBox(),
    page.locator('[number="4.2"]').boundingBox(),
  ])
  expect(line!.x - box!.x).toBeGreaterThan(40) // in the middle
  await page.unrouteAll()
  await open(page, 'projector')
  await drawn(page)
  expect(await sizeOf(page, '[number="2.2"]')).toBeGreaterThan(await sizeOf(page, 'p ubc-formula'))
})

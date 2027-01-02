// The example pages of examples/diagram/, served as the preview server serves them, with the real build. examples.spec.ts compares each with its source.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { settle, wcag } from '../../tests/look.ts'
import { folder as examples } from '../scripts/examples.ts'
import { answer } from '../scripts/preview.ts'

const dist = fileURLToPath(new URL('./real/dist', import.meta.url))
const folder = join(examples, 'diagram')
/** Each page, and how many diagrams it has. */
const pages = { smallest: 1, looks: 3, lesson: 1, reading: 3, projector: 1, chat: 1 }

async function open(page: Page, name: string) {
  const said: string[] = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(String(error)))
  await page.route('**/*', async (route) => {
    const { host, pathname } = new URL(route.request().url())
    if (host !== 'ubc.test') {
      said.push(`asks for ${route.request().url()}`)
      return route.abort()
    }
    if (pathname === '/favicon.ico') return route.fulfill({ status: 204 })
    const { status, headers, body } = await answer(pathname, dist)
    if (status !== 200) said.push(`${status} ${pathname}`)
    return route.fulfill({ status, headers, body })
  })
  await page.goto(`http://ubc.test/diagram/${name}.html`)
  return said
}

for (const [name, count] of Object.entries(pages)) {
  test(`${name} opens with no message under the policy, each diagram shows one drawing, and axe finds nothing, also at 320 px`, async ({
    page,
  }) => {
    const said = await open(page, name)
    await expect(page.locator('.ubc-diagram-all')).toHaveCount(count)
    await expect(page.locator('.ubc-problem')).toHaveCount(0)
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      for (const [width, height] of [
        [1280, 720],
        [390, 844],
        [320, 640],
      ] as const) {
        await page.setViewportSize({ width, height })
        await settle(page)
        for (const each of await page.locator('.ubc-drawing').all())
          await expect(each.locator('.ubc-dia-pic:visible')).toHaveCount(1)
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width)
        const { violations } = await new AxeBuilder({ page }).withTags(wcag).analyze()
        expect(
          violations.map(({ id, nodes }) => `${colorScheme} ${width} ${id}: ${nodes[0]?.html.slice(0, 200)}`),
        ).toEqual([])
      }
    }
    expect(said).toEqual([])
  })
}

test.describe('with no script', () => {
  test.use({ javaScriptEnabled: false })
  for (const [name, count] of Object.entries(pages).filter(([each]) => each !== 'chat'))
    test(`${name} shows each drawing and its words`, async ({ page }) => {
      await open(page, name)
      await expect(page.locator('ubc-diagram .ubc-dia-pic:visible')).toHaveCount(count)
      await expect(page.locator('ubc-diagram :is(.ubc-words, .ubc-voice)')).toHaveCount(count)
    })
  test('chat shows its source', async ({ page }) => {
    await open(page, 'chat')
    await expect(page.locator('ubc-diagram')).toContainText('S->>P: Send answer')
  })
})

test('the lesson has its list open and beside the drawing on a laptop, and below it on a phone', async ({ page }) => {
  await open(page, 'lesson')
  const boxes = async () => {
    const [drawing, side] = await Promise.all(
      ['.ubc-scroll', '.ubc-side'].map((each) => page.locator(`ubc-diagram ${each}`).boundingBox()),
    )
    return { drawing: drawing!, side: side! }
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(page.locator('ubc-diagram details')).toHaveAttribute('open', '')
  const wide = await boxes()
  expect(wide.side.x).toBeGreaterThanOrEqual(wide.drawing.x + wide.drawing.width)
  await page.setViewportSize({ width: 390, height: 844 })
  await settle(page)
  const narrow = await boxes()
  expect(narrow.side.y).toBeGreaterThanOrEqual(narrow.drawing.y + narrow.drawing.height)
})

test('the projector page fits on one screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await open(page, 'projector')
  await settle(page)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(720)
  const drawing = (await page.locator('.ubc-dia-pic:visible').boundingBox())!
  const place = (await page.locator('ubc-diagram').boundingBox())!
  expect(drawing.x + drawing.width).toBeLessThanOrEqual(place.x + place.width + 1)
  expect(drawing.width > 700 || drawing.height > 350, JSON.stringify(drawing)).toBe(true)
})

test('server.js draws with await, under the names of the package', async ({ browserName }, info) => {
  test.skip(browserName !== 'chromium', 'no page')
  // The package under its two names, and an express that only remembers. node_modules has neither.
  const root = info.outputPath('app')
  const modules = {
    express: `const app = { use() {}, get: (path, handler) => { globalThis.ubcDiagramHandler = handler }, listen() {} }\nconst express = () => app\nexpress.static = () => {}\nexport default express`,
    'ubc-web-components': `export const assetsDir = ''`,
  }
  const content = `export * from ${JSON.stringify(pathToFileURL(join(dist, 'index.js')).href)}`
  for (const [name, code] of Object.entries(modules)) {
    mkdirSync(join(root, 'node_modules', name), { recursive: true })
    writeFileSync(
      join(root, 'node_modules', name, 'package.json'),
      JSON.stringify({ name, type: 'module', exports: { '.': './index.js', './content': './content.js' } }),
    )
    writeFileSync(join(root, 'node_modules', name, 'index.js'), code)
  }
  writeFileSync(join(root, 'node_modules/ubc-web-components/content.js'), content)
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  writeFileSync(join(root, 'server.js'), readFileSync(join(folder, 'server.js')))
  await import(pathToFileURL(join(root, 'server.js')).href)
  let sent = ''
  await (
    globalThis as unknown as { ubcDiagramHandler: (request: unknown, response: unknown) => Promise<void> }
  ).ubcDiagramHandler(
    {},
    {
      send: (html: string) => {
        sent = html
      },
    },
  )
  expect(sent).not.toContain('[object Promise]')
  expect(sent.match(/<svg /g)!.length).toBeGreaterThanOrEqual(2)
  expect(sent).toMatch(/<ubc-diagram name="The first check" look="key">[^]*<details class="ubc-words" open="">/)
})

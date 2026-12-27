// ubc-upload without its script: the ordinary input, the list of the app and the button of the form. The styles are in theme.css.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { startClass, type Visit } from './class-server.ts'
import { adjust, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const example = (name: string) => `examples/upload/${name}.html`
const names = ['smallest', 'sheets', 'line', 'places', 'stored', 'handed-in', 'in-a-form']
checkExamples(names.map(example))

const box = async (where: Locator) => (await where.boundingBox())!

/** For each stored file: where its name, its size and its button are, and its line. */
const lines = (page: Page) =>
  page.locator('ubc-upload li').evaluateAll((all) =>
    all.map((li) => {
      const place = ({ left, right, top, bottom }: DOMRect) => ({ left, right, top, bottom })
      const range = document.createRange()
      range.selectNodeContents(li.firstChild!)
      const button = li.querySelector('button')
      return {
        line: place(li.getBoundingClientRect()),
        parts: [
          range.getBoundingClientRect(),
          li.querySelector('small')!.getBoundingClientRect(),
          ...(button ? [button.getBoundingClientRect()] : []),
        ].map(place),
      }
    }),
  )
type Place = Awaited<ReturnType<typeof lines>>[number]['line']
const over = (a: Place, b: Place) =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
/** What is outside its line, or on top of another part of it. */
const faults = (all: Awaited<ReturnType<typeof lines>>) =>
  all.flatMap(({ line, parts }) => [
    ...parts.filter(
      (each) =>
        each.left < line.left - 0.5 ||
        each.right > line.right + 0.5 ||
        each.top < line.top - 0.5 ||
        each.bottom > line.bottom + 0.5,
    ),
    ...parts.filter((a, i) => parts.some((b, j) => i < j && over(a, b))),
  ])

test('without the script: one post has all files and fields, and Remove posts remove=a81f', async ({ browser }) => {
  const posts: { path: string; fields: [string, string][]; files: [string, string, string][] }[] = []
  const keep = async ({ request, url, send }: Visit) => {
    const parts: Buffer[] = []
    for await (const part of request) parts.push(part as Buffer)
    const form = await new Response(Buffer.concat(parts), {
      headers: { 'content-type': request.headers['content-type']! },
    }).formData()
    const all = [...form]
    const files = all.filter((each): each is [string, File] => typeof each[1] !== 'string' && each[1].name !== '')
    posts.push({
      path: url.pathname,
      fields: all.filter((each): each is [string, string] => typeof each[1] === 'string'),
      files: await Promise.all(
        files.map(async ([name, file]): Promise<[string, string, string]> => [name, file.name, await file.text()]),
      ),
    })
    send(303, '', { location: '/examples/upload/stored.html' })
  }
  const server = await startClass({ routes: { 'POST /files': keep, 'POST /answer': keep } })
  const context = await browser.newContext({ javaScriptEnabled: false })
  const file = (name: string, mimeType: string, words: string) => ({ name, mimeType, buffer: Buffer.from(words) })
  try {
    const page = await context.newPage()
    const go = (name: string) => page.goto(`${server.url}/${example(name)}`)
    const press = async (name: string) => {
      await page.getByRole('button', { name }).first().click()
      await page.waitForURL('**/stored.html')
      return posts.pop()
    }

    await go('smallest')
    await page
      .getByLabel('Your files')
      .setInputFiles([file('one.pdf', 'application/pdf', '1'), file('two.csv', 'text/csv', '2')])
    expect(await press('Send files')).toEqual({
      path: '/files',
      fields: [],
      files: [
        ['file', 'one.pdf', '1'],
        ['file', 'two.csv', '2'],
      ],
    })

    await go('places')
    await page.getByLabel('Your report').setInputFiles(file('one.pdf', 'application/pdf', '1'))
    await page.getByLabel('Your measurements').setInputFiles(file('two.csv', 'text/csv', '2'))
    expect(await press('Send files')).toEqual({
      path: '/files',
      fields: [],
      files: [
        ['report', 'one.pdf', '1'],
        ['measurements', 'two.csv', '2'],
      ],
    })

    await go('in-a-form')
    await page.getByLabel('What did your measurement show?').fill('Thinner at the edge.')
    await page
      .getByLabel('Photos of your work')
      .setInputFiles([file('a.jpg', 'image/jpeg', 'a'), file('b.jpg', 'image/jpeg', 'b')])
    expect(await press('Send answer')).toEqual({
      path: '/answer',
      fields: [['answer', 'Thinner at the edge.']],
      files: [
        ['photo', 'a.jpg', 'a'],
        ['photo', 'b.jpg', 'b'],
      ],
    })

    await go('in-a-form')
    expect(await press('Remove')).toMatchObject({
      path: '/files',
      fields: [
        ['answer', ''],
        ['remove', 'b27c'],
      ],
      files: [],
    })

    await go('stored')
    expect(await press('Remove')).toEqual({ path: '/files', fields: [['remove', 'a81f']], files: [] })
    expect(posts).toEqual([])
  } finally {
    await context.close()
    await server.close()
  }
})

test('a stored file has its name, its size and Remove in one line, and at 320 px nothing is cut', async ({ page }) => {
  const long = 'Group-7-sea-ice-thickness-measurements-and-calculations-week-3-final-checked.pdf'
  for (const name of ['stored', 'sheets', 'line', 'places', 'in-a-form', 'handed-in']) {
    await visit(page, example(name), 1440, 900, false)
    const wide = await lines(page)
    expect(wide.length, name).toBeGreaterThan(0)
    for (const { parts } of wide) {
      const middles = parts.map(({ top, bottom }) => (top + bottom) / 2)
      expect(Math.max(...middles) - Math.min(...middles), `${name}: one line`).toBeLessThan(3)
      expect(
        parts.map(({ left }) => left),
        `${name}: in order`,
      ).toEqual(parts.map(({ left }) => left).sort((a, b) => a - b))
    }
    const list = await page.locator('ubc-upload ul').first().boundingBox()
    expect(wide[0]!.line.right, `${name}: as wide as its list`).toBeCloseTo(list!.x + list!.width, 0)
    expect(faults(wide), name).toEqual([])
    expect(await tooSmall(page), name).toEqual([])

    await page.setViewportSize({ width: 320, height: 640 })
    for (const css of ['', ':root { font-size: 200% }'])
      for (const words of [undefined, long, 'x'.repeat(2000), 'قياسات الجليد البحري.csv']) {
        if (css) await adjust(page, css)
        if (words)
          await page
            .locator('ubc-upload li')
            .first()
            .evaluate((li, words) => {
              li.firstChild!.textContent = `${words} `
            }, words)
        await settle(page)
        const what = `${name}, ${css}, ${words?.slice(0, 20)}`
        expect(await sideways(page), what).toBe(0)
        expect(faults(await lines(page)), what).toEqual([])
        expect(
          (await lines(page)).filter(({ line }) => line.left < 0 || line.right > 320),
          what,
        ).toEqual([])
      }
  }
})

test('the handed-in page has no input and no button', async ({ page }) => {
  await visit(page, example('handed-in'), 1440, 900, false)
  await expect(page.locator('ubc-upload li')).toHaveCount(3)
  await expect(page.locator('ubc-upload').locator('input, button')).toHaveCount(0)
})

test('without the script a place has its words beside its input when there is room, and above it on a phone', async ({
  page,
}) => {
  await visit(page, example('places'), 1440, 900, false)
  const place = page.locator('ubc-upload > div').nth(1) // the first one has its one file, so its input is not in sight
  const words = place.locator('label small')
  const input = place.locator('input')
  const list = place.locator('ul')
  expect((await box(words)).x + (await box(words)).width).toBeLessThan((await box(input)).x)
  expect(Math.abs((await box(list)).x - (await box(input)).x)).toBeLessThan(1)
  await page.setViewportSize({ width: 390, height: 844 })
  await settle(page)
  expect((await box(words)).y + (await box(words)).height).toBeLessThanOrEqual((await box(input)).y)
})

test('in forced colours the focus is visible on Remove, and nothing is in the console', async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ forcedColors: 'active' })
  for (const script of [false, true]) {
    const said = listen(page)
    await visit(page, example('stored'), 1440, 900, script)
    await (script ? page.getByRole('button', { name: 'Choose' }) : page.locator('ubc-upload input')).focus()
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari goes to a button only with Option
    const remove = page.getByRole('button', { name: 'Remove' }).first()
    await expect(remove).toBeFocused()
    expect(await remove.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
    if (script) expect(said).toEqual([]) // without it, the browser says that the script is blocked
  }
})

test('the room before the script is the room after it, within 2 px, also with no file yet', async ({ page }) => {
  for (const name of ['smallest', 'stored', 'sheets', 'line', 'in-a-form'])
    for (const width of [1440, 390])
      for (const isEmpty of [false, true]) {
        const room = async (script: boolean) => {
          await visit(page, example(name), width, 900, script)
          expect(await page.locator('ubc-upload').evaluate((el) => el.matches(':defined'))).toBe(script)
          if (isEmpty)
            await page.locator('ubc-upload').evaluate((el) => {
              for (const li of el.querySelectorAll('li')) li.remove()
            })
          await settle(page)
          return (await box(page.locator('ubc-upload'))).height
        }
        const before = await room(false)
        expect
          .soft(Math.abs((await room(true)) - before), `${name}, ${width} px, ${isEmpty ? 'no file' : 'files'}`)
          .toBeLessThanOrEqual(2)
      }
})

test('a place for one file that has one: its input waits for the script, and is there after Remove when the script never comes', async ({
  page,
}) => {
  await visit(page, example('places'), 390, 900, false)
  const inputs = page.locator('ubc-upload input')
  const seen = () => inputs.evaluateAll((all) => all.map((each) => each.checkVisibility()))
  expect(await seen()).toEqual([false, true, true])
  await page
    .locator('ubc-upload li')
    .first()
    .evaluate((li) => li.remove())
  expect(await seen()).toEqual([true, true, true])
})

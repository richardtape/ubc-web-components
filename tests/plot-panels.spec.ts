// ubc-plot in the layout panels: a small plot for each series, all on one scale.
import { expect, test, type Page } from '@playwright/test'
import { adjust, checkExamples, listen, settle, sideways, visit } from './pages.ts'

const path = 'examples/plot/panels.html'
checkExamples([path])

const boxes = (page: Page, selector: string) =>
  page
    .locator(`ubc-plot ${selector}`)
    .evaluateAll((all) => all.map((each) => each.getBoundingClientRect().toJSON() as DOMRect))
const show = async (page: Page, kind: string, series: object[], width = 1200, layout = 'panels') => {
  await visit(page, path, width)
  await page.locator('ubc-plot').evaluate(
    (element, [kind, series, layout]) => {
      element.setAttribute('kind', kind)
      element.setAttribute('layout', layout)
      Object.assign(element, { data: { series } })
    },
    [kind, series, layout] as const,
  )
  await settle(page)
  await settle(page)
}
const labs = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    name: `Lab ${i + 1}`,
    points: [
      [0, i],
      [1, i + 1],
    ],
  }))

test('each series has a picture with its name, all on one scale, and one column on a phone', async ({ page }) => {
  await visit(page, path, 1200)
  for (const name of ['Vancouver', 'Halifax', 'Winnipeg'])
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible()
  const ticks = await page
    .locator('ubc-plot .plot')
    .evaluateAll((all) => all.map((each) => [...each.querySelectorAll('.tick')].map((tick) => tick.textContent).join()))
  expect(new Set(ticks).size).toBe(1)
  expect(new Set((await boxes(page, '.panel')).map(({ top }) => top)).size).toBe(1)
  await page.setViewportSize({ width: 390, height: 800 })
  await settle(page)
  await settle(page)
  expect(new Set((await boxes(page, '.panel')).map(({ left }) => left)).size).toBe(1)
  expect(await sideways(page)).toBe(0)
})

test('four stand two by two', async ({ page }) => {
  await show(page, 'line', labs(4))
  expect(new Set((await boxes(page, '.panel')).map(({ top }) => top)).size).toBe(2)
})

test('a box shows each of 40 values, equal ones on each other and in the panel, and a box for more', async ({
  page,
}) => {
  const many = Array.from({ length: 40 }, (_, i) => (i < 20 ? 50 : i))
  await show(page, 'box', [
    { name: 'Clouds', values: many },
    { name: 'Ice', values: [10, 20, 90] },
  ])
  await expect(page.locator('ubc-plot .mark')).toHaveCount(43)
  await expect(page.getByText('Each circle is one value. The line is the middle.')).toBeVisible()
  const [panel] = await boxes(page, '.plot')
  const marks = await boxes(page, '.panel:first-child .mark')
  expect(marks.filter(({ top, bottom }) => top < panel!.top || bottom > panel!.bottom)).toEqual([])
  expect(new Set(marks.slice(0, 20).map(({ top }) => top)).size).toBe(20)
  await show(page, 'box', [{ name: 'Clouds', values: [...many, 3] }])
  await expect(page.locator('ubc-plot .box')).toHaveCount(1)
  await expect(page.locator('ubc-plot .note')).toBeHidden()
})

test('more than four lines are panels in each layout, with a warning, and they do not split on paper', async ({
  page,
}) => {
  for (const layout of ['plain', 'reader']) {
    const said = listen(page)
    await show(page, 'line', labs(12), 1200, layout)
    await expect(page.locator('ubc-plot .plot > svg')).toHaveCount(12)
    expect(said).toEqual([expect.stringContaining('layout="panels"')])
    await expect(page.locator('ubc-plot .slide')).toBeHidden()
  }
  expect(
    await page
      .locator('ubc-plot .panel')
      .first()
      .evaluate((each) => getComputedStyle(each).breakInside),
  ).toBe('avoid')
})

test('all panels have the counts of a histogram, or none has them', async ({ page }) => {
  await visit(page, 'examples/plot/histogram.html', 390)
  await page.locator('ubc-plot').evaluate((element) => element.setAttribute('layout', 'panels'))
  for (const [size, counts] of [
    ['100%', 12],
    ['300%', 0], // at 200% the letters of Arial still have room
  ] as const) {
    await adjust(page, `:root { font-size: ${size} }`)
    await expect(page.locator('ubc-plot .count')).toHaveCount(counts)
    await expect(page.locator('ubc-plot .panel .bar')).toHaveCount(12)
  }
})

test('the tip is in the panel under the pointer', async ({ page }) => {
  await visit(page, path, 1200)
  const [, halifax] = await boxes(page, '.plot')
  await page.mouse.move(halifax!.left + halifax!.width / 2, halifax!.top + 100)
  await expect(page.locator('ubc-plot .tip')).toHaveText(/^\w+: Halifax -?\d+ °C$/)
  await expect(page.locator('ubc-plot .rule[visibility=visible]')).toHaveCount(1)
})

test('new data on a phone does not move the page', async ({ page }) => {
  await visit(page, path, 390, 700)
  const data = {
    series: ['Vancouver', 'Halifax', 'Winnipeg'].map((name, i) => ({
      name,
      points: [
        [0, i],
        [1, i + 1],
        [2, i],
      ],
    })),
  }
  const give = async () => {
    await page.locator('ubc-plot').evaluate((element, data) => Object.assign(element, { data }), data)
    await settle(page)
    await settle(page)
  }
  await give()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(300)
  await give()
  expect(await page.evaluate(() => scrollY)).toBe(before)
})

test('the tip of a panel offers only the places of its own line', async ({ page }) => {
  await show(page, 'line', [
    {
      name: 'Air',
      points: [
        [0, 1],
        [10, 2],
      ],
    },
    {
      name: 'Pond',
      points: [
        [0, 1],
        [5, 3],
        [10, 2],
      ],
    },
  ])
  const [air] = await boxes(page, '.plot')
  await page.mouse.move(air!.left + air!.width * 0.55, air!.top + 100)
  await expect(page.locator('ubc-plot .tip')).toHaveText(/^\d+: Air \d °C$/)
})

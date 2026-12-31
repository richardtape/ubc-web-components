// ubc-plot on a projector page, and its short move to new data.
import { expect, test, type Page } from '@playwright/test'
import { checkExamples, listen, settle, visit, words } from './pages.ts'

const path = 'examples/plot/projector.html'
checkExamples([path])

const kinds = ['smallest', 'scatter', 'histogram', 'box']
const layouts = ['plain', 'reader', 'panels']
type Box = { left: number; right: number; top: number; bottom: number; height: number; y: number; words: string }
const boxes = (page: Page, selector: string): Promise<Box[]> =>
  page.locator(`ubc-plot ${selector}`).evaluateAll((all) =>
    all.map((each) => {
      const { left, right, top, bottom, height } = each.getBoundingClientRect()
      return { left, right, top, bottom, height, y: (top + bottom) / 2, words: each.textContent ?? '' }
    }),
  )
/** Puts the plot of an example on a stage, with a question above it and a line below it. */
async function stage(page: Page, name: string, layout: string, width = 1280, height = 720) {
  await visit(page, `examples/plot/${name}.html`, width, height)
  await page.evaluate((layout) => {
    const [stage, title, aside, plot] = [
      document.createElement('ubc-stage'),
      document.createElement('h1'),
      document.createElement('p'),
      document.querySelector('ubc-plot')!,
    ]
    Object.assign(title, { slot: 'title', textContent: document.querySelector('h1')!.textContent })
    Object.assign(aside, { slot: 'aside', textContent: 'Join at poll.example.ca' })
    plot.setAttribute('layout', layout)
    stage.append(title, plot, aside)
    document.querySelector('ubc-app')!.replaceWith(stage)
  }, layout)
  await settle(page)
  await settle(page)
}
/** Sets new data. The answer is what a person sees in each frame, from the first one with the new data until the move is over. */
const give = (page: Page, series: object[]) =>
  page.locator('ubc-plot').evaluate(async (element, series) => {
    const look = () =>
      ['.picture :is(.mark, .bar)', '.tick', '.count'].map((selector) =>
        [...element.shadowRoot!.querySelectorAll(selector)].map((each) => {
          const { top, bottom } = each.getBoundingClientRect()
          return { top, y: (top + bottom) / 2, words: each.textContent }
        }),
      )
    Object.assign(element, { data: { series } })
    const all: ReturnType<typeof look>[] = []
    const start = performance.now()
    while (performance.now() - start < 350) {
      await new Promise((done) => requestAnimationFrame(done))
      await new Promise((done) => setTimeout(done)) // the browser moves the parts after our turn in the frame
      all.push(look())
    }
    return all.map(([marks, ticks, counts]) => ({ marks: marks!, ticks: ticks!, counts: counts! }))
  }, series)
/** Where the picture is, without its words. */
const place = async (page: Page) =>
  (await boxes(page, '.picture')).map(({ left, right, top, bottom }) => [left, right, top, bottom])
const near = (a: number, b: number, room = 1) => expect(Math.abs(a - b), `${a} and ${b}`).toBeLessThanOrEqual(room)
const points = (ys: number[]) => [{ name: 'Air', points: ys.map((y, x) => [x, y]) }]

for (const [width, height] of [
  [1280, 720],
  [1920, 1080],
] as const)
  test(`each kind in each layout fits at ${width} × ${height}, with large words and a tall picture`, async ({
    page,
  }) => {
    test.slow()
    for (const kind of kinds)
      for (const layout of layouts)
        await test.step(`${kind}, ${layout}`, async () => {
          await stage(page, kind, layout, width, height)
          await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0) // nothing scrolls
          const seen = await words(page)
          expect(seen.filter(({ size, bottom }) => size < 24 || bottom > height)).toEqual([])
          const [[picture], [caption], marks] = await Promise.all([
            boxes(page, '.picture'),
            boxes(page, '.caption'),
            boxes(page, '.plot > svg > text.tick[text-anchor=end], .picture > svg > text.tick[text-anchor=end]'),
          ])
          expect(picture!.height).toBeGreaterThan(height * (layout === 'reader' ? 0.36 : 0.45))
          expect(caption!.top).toBeGreaterThanOrEqual(picture!.bottom)
          if (kind !== 'box') expect(new Set(marks.map(({ words }) => words)).size).toBeGreaterThanOrEqual(3)
        })
  })

test('the name of each group stands beside its own box', async ({ page }) => {
  for (const layout of ['plain', 'reader'])
    for (const count of [4, 5, 6]) {
      // A long name is in the picture only: the reader also has it in large type, which takes a line of its own.
      const second = layout === 'plain' ? 'Vancouver International Airport weather station' : 'Oceans'
      const names = ['Clouds', second, 'Forests', 'Ice', 'Rivers', 'Soil']
      await stage(page, 'box', layout)
      await give(
        page,
        names.slice(0, count).map((name, i) => ({ name, values: [40 + i, 55, 60, 70, 90] })),
      )
      await settle(page)
      const [labels, rows, [picture]] = await Promise.all([
        boxes(page, '.name'),
        boxes(page, '.box'),
        boxes(page, '.picture'),
      ])
      expect(labels).toHaveLength(count)
      labels.forEach(({ y, right }, i) => {
        expect(y, `${layout}, ${count} groups, name ${i + 1}`).toBeGreaterThan(rows[i]!.top)
        expect(y, `${layout}, ${count} groups, name ${i + 1}`).toBeLessThan(rows[i]!.bottom)
        expect(right - picture!.left).toBeLessThan((picture!.right - picture!.left) * 0.35)
      })
      expect(labels[1]!.words).toContain(layout === 'plain' ? '…' : 'Oceans')
      await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0)
    }
})

test('the points of a scatter use the height of the picture, on a stage and on a phone', async ({ page }) => {
  const check = async () => {
    const [grid, marks] = await Promise.all([boxes(page, '.grid'), boxes(page, '.picture .clear .mark')])
    const [highest, lowest] = [Math.min(...marks.map(({ y }) => y)), Math.max(...marks.map(({ y }) => y))]
    const [plot] = await boxes(page, '.picture svg[role]')
    expect((lowest - highest) / plot!.height).toBeGreaterThan(0.55)
    expect(new Set(grid.map(({ top }) => top)).size).toBeGreaterThanOrEqual(2)
  }
  for (const layout of layouts) {
    await stage(page, 'scatter', layout)
    await check()
  }
  await visit(page, 'examples/plot/scatter.html', 390)
  await page.locator('ubc-plot').evaluate((element) => element.setAttribute('layout', 'panels'))
  await settle(page)
  await settle(page)
  await check()
})

test('new data moves the marks and not the picture, and the words are the new ones at once', async ({ page }) => {
  for (const layout of layouts) {
    await stage(page, 'histogram', layout)
    await page.locator('ubc-plot').evaluate((element) => element.setAttribute('bins', '4'))
    await page.evaluate(() => {
      Object.assign(window, { asks: 0 })
      document.addEventListener('ubc-refit', () => {
        ;(window as unknown as { asks: number }).asks++
      })
    })
    const bins = (counts: number[]) => [
      { name: 'Section 101', values: counts.flatMap((count, i) => Array(count).fill(40 + i * 10)) },
    ]
    await give(page, bins([4, 8, 12, 20]))
    await settle(page)
    await settle(page)
    const [picture, old] = await Promise.all([place(page), boxes(page, '.bar')])
    const asked = await page.evaluate(() => (window as unknown as { asks: number }).asks)
    const all = await give(page, bins([20, 8, 12, 4]))
    const [first, last] = [all[0], all.at(-1)]
    expect(first!.counts.map(({ words }) => words)).toEqual(['20', '8', '12', '4'])
    // It starts near the old place, only goes up, and has places between.
    expect(first!.marks[0]!.top).toBeGreaterThan((old[0]!.top + old[3]!.top) / 2)
    const tops = all.map(({ marks }) => marks[0]!.top)
    expect(tops).toEqual([...tops].sort((a, b) => b - a))
    expect(new Set(tops).size).toBeGreaterThan(2)
    near(last!.marks[0]!.top, old[3]!.top, 2) // Firefox counts the edge of a bar
    await settle(page)
    expect(await place(page)).toEqual(picture)
    expect(await page.evaluate(() => (window as unknown as { asks: number }).asks)).toBe(asked)
  }
})

test('the axis moves too, so a value that stays is always at its number', async ({ page }) => {
  await stage(page, 'smallest', 'plain')
  await give(page, points([0, 20, 40]))
  const all = await give(page, points([0, 20, 80]))
  // The middle of a number is a little below its line, so this compares how far the two are from each other.
  const far = all.map(({ marks, ticks }) => marks.at(-2)!.y - ticks.find(({ words }) => words === '20')!.y)
  for (const each of far) near(each, far.at(-1)!)
  expect(Math.abs(all[0]!.marks[1]!.y - all.at(-1)!.marks[1]!.y)).toBeGreaterThan(20)
})

test('other data, new data in a move, and reduced motion are there at once', async ({ page }) => {
  await stage(page, 'smallest', 'plain')
  const still = async (ys: number[]) => {
    const all = await give(page, points(ys))
    for (const each of all) expect(each).toEqual(all[0])
  }
  await give(page, points([0, 20, 40]))
  await still([0, 20, 40, 10])
  await page
    .locator('ubc-plot')
    .evaluate((element, series) => Object.assign(element, { data: { series } }), points([0, 5, 40, 10]))
  await settle(page)
  await still([0, 30, 40, 10])
  // Another kind has other marks.
  expect(
    await page.locator('ubc-plot').evaluate(async (element) => {
      element.setAttribute('kind', 'scatter')
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      return [
        element.shadowRoot!.querySelectorAll('.mark').length,
        element.shadowRoot!.querySelectorAll('.picture g > * > *, .tick > *').length,
      ]
    }),
  ).toEqual([4, 0])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await still([0, 30, 40, 10])
})

test('with reduced motion, other values of the same shape are there at once', async ({ page }) => {
  await stage(page, 'smallest', 'plain')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await give(page, points([0, 20, 40]))
  const all = await give(page, points([0, 35, 40]))
  for (const each of all) expect(each).toEqual(all[0])
})

test('a move with letters of another size does not change a style, which the policy of the page forbids in Firefox', async ({
  page,
}) => {
  const said = listen(page)
  await stage(page, 'smallest', 'plain')
  const two = (y: number) =>
    ['Air', 'Sea'].map((name, i) => ({
      name,
      points: [
        [0, i],
        [1, y],
      ],
    }))
  await give(page, two(5))
  const names = await page.locator('ubc-plot').evaluate((element, series) => {
    element.style.fontSize = '40px'
    Object.assign(element, { data: { series } })
    return new Promise<(string | null)[]>((done) =>
      requestAnimationFrame(() =>
        done([...element.shadowRoot!.querySelectorAll('animate')].map((each) => each.getAttribute('attributeName'))),
      ),
    )
  }, two(9))
  expect(names).toContain('d')
  expect(names).not.toContain('stroke-dasharray')
  await settle(page)
  expect(said).toEqual([])
})

test('the slider and the tip say the new values in a move', async ({ page }) => {
  await stage(page, 'smallest', 'reader')
  await give(page, points([0, 20, 40]))
  const slider = page.getByRole('slider')
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  const [picture] = await boxes(page, '.picture')
  await page.mouse.move((picture!.left + picture!.right) / 2, picture!.y)
  await page
    .locator('ubc-plot')
    .evaluate((element, series) => Object.assign(element, { data: { series } }), points([0, 30, 40]))
  await expect(slider).toHaveAttribute('aria-valuetext', '1: Air 30 °C')
  await expect(page.locator('ubc-plot .tip')).toHaveText('1: 30 °C')
  await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', '2: Air 40 °C')
})

test('the example shows more answers, and its picture stays where it is', async ({ page }) => {
  await visit(page, path, 1280, 720)
  const picture = await place(page)
  const total = async () => (await boxes(page, '.count')).reduce((sum, { words }) => sum + Number(words), 0)
  await expect.poll(total).toBe(22)
  expect(await place(page)).toEqual(picture)
  await expect.poll(total).toBe(38)
  expect(await place(page)).toEqual(picture)
  await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0)
})

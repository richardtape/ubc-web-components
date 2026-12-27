// ubc-plot in the layout reader: a slider through the places, and the values of one place in large type.
import { expect, test, type Page } from '@playwright/test'
import { adjust, checkExamples, settle, sideways, tooSmall, visit } from './pages.ts'

const path = 'examples/plot/reader.html'
checkExamples([path])

const slider = (page: Page) => page.getByRole('slider', { name: 'Month' })
const says = (page: Page, words: string) => expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', words)
const january = 'Jan: Vancouver 4 °C, Halifax -6 °C, Winnipeg -16 °C'
/** Gives the plot data with these days, each with its own number as the value. */
const give = async (page: Page, days: number[]) => {
  await page
    .locator('ubc-plot')
    .evaluate(
      (element, days) =>
        Object.assign(element, {
          data: { series: [{ name: 'Air', points: days.map((day) => [`2026-03-0${day}`, day]) }] },
        }),
      days,
    )
  await settle(page)
}

test('the keys of a slider go through the places, and the picture marks the place', async ({ page }) => {
  await visit(page, path, 1000)
  await slider(page).focus()
  await says(page, january)
  await page.keyboard.press('ArrowRight')
  await says(page, 'Feb: Vancouver 5 °C, Halifax -5 °C, Winnipeg -13 °C')
  await expect(page.locator('ubc-plot .read')).toContainText('Feb')
  await page.keyboard.press('End')
  await says(page, 'Dec: Vancouver 4 °C, Halifax -2 °C, Winnipeg -13 °C')
  const [rule, tick] = await Promise.all([
    page.locator('ubc-plot .rule').boundingBox(),
    page.locator('ubc-plot .tick').last().boundingBox(),
  ])
  expect(Math.abs(rule!.x - (tick!.x + tick!.width / 2))).toBeLessThan(12)
  await expect(page.locator('ubc-plot .picture .mark')).toHaveCount(3)
  await page.keyboard.press('Home')
  await says(page, january)
})

test('a button goes one place on, says the words once, and keeps the focus at the end', async ({ page }) => {
  await visit(page, path, 390)
  await page.locator('ubc-plot').evaluate((element) => {
    const said: string[] = []
    const status = element.shadowRoot!.querySelector('[role=status]')!
    new MutationObserver(() => {
      if (status.textContent) said.push(status.textContent)
    }).observe(status, { childList: true, subtree: true, characterData: true })
    Object.assign(window, { said })
  })
  const on = page.getByRole('button', { name: 'Month after' })
  await on.focus()
  for (let i = 0; i < 12; i++) await page.keyboard.press('Enter')
  const said = await page.evaluate(() => (window as unknown as { said: string[] }).said)
  expect(said).toHaveLength(11)
  expect(said[0]).toBe('Feb: Vancouver 5 °C, Halifax -5 °C, Winnipeg -13 °C')
  await expect(on).toBeFocused()
  await expect(on).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Month before' }).click()
  await says(page, 'Nov: Vancouver 6 °C, Halifax 4 °C, Winnipeg -5 °C')
  expect(await tooSmall(page)).toEqual([])
})

test('the page does not move from one place to the next, also with long words at 320 px', async ({ page }) => {
  await visit(page, path, 320)
  await page.locator('ubc-plot').evaluate((element) =>
    Object.assign(element, {
      data: {
        series: ['Vancouver International Airport', 'Halifax'].map((name, i) => ({
          name,
          points: [
            ['May', 1],
            ['The week before the examinations', i ? null : 12345],
            ['June', 2],
          ],
        })),
      },
    }),
  )
  await settle(page)
  const height = () => page.locator('ubc-plot').evaluate((element) => element.getBoundingClientRect().height)
  const before = await height()
  await page.getByRole('slider').focus()
  await page.keyboard.press('ArrowRight')
  await says(page, 'The week before the examinations: Vancouver International Airport 12,345 °C, Halifax no value')
  expect(await height()).toBe(before)
  expect(await sideways(page)).toBe(0)
})

test('new data keeps the place, the focus and the drag', async ({ page, browserName }) => {
  await visit(page, path, 1000)
  await give(page, [1, 2, 3, 4, 5])
  const box = (await page.getByRole('slider').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await says(page, 'Mar 3, 2026: Air 3 °C')
  await give(page, [2, 3, 4, 5, 6])
  await says(page, 'Mar 3, 2026: Air 3 °C')
  if (browserName !== 'webkit') await expect(page.getByRole('slider')).toBeFocused() // Safari gives a slider no focus for a press
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 3 })
  await says(page, 'Mar 6, 2026: Air 6 °C')
  await page.mouse.up()
  await give(page, [1, 2, 3]) // the day is gone
  await says(page, 'Mar 3, 2026: Air 3 °C')
})

test('each other kind says its own places', async ({ page }) => {
  for (const [kind, words] of [
    ['scatter', 'Hours 1: Mark 52, Group Missed some labs'],
    ['histogram', '40 to under 50: Students 9, Part of all 8%'],
    ['box', 'Clouds: Middle 71, Half of the group 67 to 79, All 52 to 91'],
  ] as const) {
    await visit(page, `examples/plot/${kind}.html`, 390)
    await page.locator('ubc-plot').evaluate((element) => element.setAttribute('layout', 'reader'))
    await settle(page)
    await says(page, words)
    if (kind === 'box') await expect(page.getByRole('button', { name: 'Group after' })).toBeVisible()
    expect(await sideways(page)).toBe(0)
  }
})

test('what is not at the place keeps its edge, and the place has a full fill', async ({ page }) => {
  const look = (selector: string) =>
    page
      .locator(`ubc-plot ${selector}`)
      .first()
      .evaluate((part) => {
        const { fill, fillOpacity, stroke, color } = getComputedStyle(part)
        return {
          hasEdge: stroke === color,
          isFull: fill === color && fillOpacity === '1',
          opacity: getComputedStyle(part.parentElement!).opacity,
        }
      })
  for (const [kind, part] of [
    ['histogram', '.bar'],
    ['box', '.box'],
    ['scatter', '.mark'],
  ] as const) {
    await visit(page, `examples/plot/${kind}.html`, 1000)
    await page.locator('ubc-plot').evaluate((element) => element.setAttribute('layout', 'reader'))
    await settle(page)
    expect(await look(`.off ${part}`)).toEqual({ hasEdge: true, isFull: false, opacity: '1' })
    expect((await look(kind === 'scatter' ? '.rule + .mark' : `.on ${part}`)).isFull).toBe(true)
  }
  await expect(page.getByRole('slider', { name: 'Hours' })).toBeVisible()
  // In September two lines have the same value, so both marks show.
  await visit(page, path, 1000)
  expect(await look('.picture .s2 .mark')).toEqual({ hasEdge: true, isFull: false, opacity: '1' })
})

test('on a phone with text of 200%, the slider and its buttons fit, and its label has one line', async ({ page }) => {
  await visit(page, path, 390)
  await adjust(page, ':root { font-size: 200% }')
  await settle(page)
  const [room, label, ...parts] = await page
    .locator('ubc-plot')
    .evaluate((element) =>
      ['.slide', 'label', 'input', 'button:last-of-type'].map(
        (part) => element.shadowRoot!.querySelector(part)!.getBoundingClientRect().toJSON() as DOMRect,
      ),
    )
  expect(label!.height).toBeLessThan(60)
  for (const { right, top } of parts) {
    expect(right).toBeLessThanOrEqual(room!.right)
    expect(top).toBeGreaterThanOrEqual(label!.bottom)
  }
})

test('the marks at the highest value are not cut', async ({ page }) => {
  await visit(page, path, 1000)
  await page.getByRole('slider').focus()
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await says(page, 'Jul: Vancouver 18 °C, Halifax 19 °C, Winnipeg 20 °C')
  // The inner svg cuts what is over its top, so its own place counts, and not the box of what is in it.
  const [area, ...marks] = await page.locator('ubc-plot').evaluate((element) => {
    const [svg, inner] = element.shadowRoot!.querySelectorAll('.picture svg') as unknown as [
      SVGSVGElement,
      SVGSVGElement,
    ]
    return [
      svg.getBoundingClientRect().top + Number(inner.getAttribute('y')),
      ...[...inner.querySelectorAll('.mark')].map((mark) => mark.getBoundingClientRect().top),
    ]
  })
  expect(marks).toHaveLength(3)
  for (const top of marks) expect(top).toBeGreaterThanOrEqual(area!)
})

import { expect, test, type Page } from '@playwright/test'
import { adjust, listen, settle, sideways, visit } from './pages.ts'

// The layout "one" of ubc-notes: one note at a time, in a panel at the bottom of the window.

const path = 'examples/notes/one.html'
const number = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Note ${n}, on: `) })
const item = (page: Page, n: number) => page.locator(`[data-note="n${n}"]`)
const step = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** Where the open words and the panel are. */
const places = (page: Page) =>
  page.evaluate(() => {
    const boxes = [...CSS.highlights.get('ubc-note-lit')!].map((range) => (range as Range).getBoundingClientRect())
    return {
      top: Math.min(...boxes.map((box) => box.top)),
      bottom: Math.max(...boxes.map((box) => box.bottom)),
      panel: document.querySelector('.ubc-notes-panel > div')!.getBoundingClientRect().toJSON() as DOMRect,
      height: innerHeight,
    }
  })
const wordsAreInSight = async (page: Page) => {
  await settle(page)
  const { top, bottom, panel, height } = await places(page)
  expect(top).toBeGreaterThanOrEqual(0)
  // With very large text a long quotation has no room above the panel. Then its start is at the top.
  if (bottom - top > panel.top - 48) expect(top).toBeLessThan(30)
  else expect(bottom).toBeLessThanOrEqual(panel.top)
  expect(panel.bottom).toBe(height)
}

for (const [width, height, css] of [
  [1280, 500, ''],
  [390, 700, ''],
  [320, 640, ':root { font-size: 200% }'],
  [320, 640, ':root { font-size: 200%; --ubc-font: Arial }'], // its words are wider than those of a Mac
] as const)
  test(`Before and Next show each note with its words, and the focus stays on the button, at ${width} px${css && ` ${css}`}`, async ({
    page,
  }) => {
    const said = listen(page)
    await visit(page, path, width, height)
    await adjust(page, css)
    await settle(page)
    await expect(page.locator('.ubc-notes-panel')).toHaveCount(0) // it covers no text before a person asks
    await number(page, 1).press('Enter')
    await expect(item(page, 1)).toBeFocused()
    await expect(page.getByText('Note 1 of 4', { exact: true })).toBeVisible()
    await wordsAreInSight(page)
    await step(page, 'Next note').focus()
    for (const n of [2, 3, 4]) {
      await page.keyboard.press('Enter')
      await expect(item(page, n)).toBeVisible()
      await expect(page.locator('[data-note]:visible')).toHaveCount(1)
      await expect(step(page, n < 4 ? 'Next note' : 'Finish')).toBeFocused()
      await expect(step(page, n < 4 ? 'Next note' : 'Finish')).toBeInViewport({ ratio: 1 })
      await wordsAreInSight(page)
      expect(await sideways(page)).toBe(0)
      // The first lines of the note are in sight above the buttons.
      const [words, buttons] = [
        (await item(page, n).locator('p').last().boundingBox())!,
        (await step(page, 'Before').boundingBox())!,
      ]
      expect(buttons.y - words.y).toBeGreaterThan(16)
    }
    expect(
      await page
        .locator('.ubc-notes-panel button')
        .evaluateAll((all) => all.filter((each) => each.getBoundingClientRect().height < 44).length),
    ).toBe(0)
    await step(page, 'Before').focus()
    for (const n of [3, 2, 1, 1]) {
      await page.keyboard.press('Enter')
      await expect(item(page, n)).toBeVisible()
      await expect(step(page, 'Before')).toBeFocused()
      await wordsAreInSight(page)
    }
    await expect(step(page, 'Before')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(page.locator('.ubc-notes-panel')).toHaveCount(0)
    await expect(number(page, 1)).toBeFocused()
    expect(said).toEqual([])
  })

test('Finish closes the last note, and the focus goes to its number', async ({ page }) => {
  await visit(page, path, 390, 700)
  await number(page, 4).click()
  await step(page, 'Finish').click()
  await expect(page.locator('.ubc-notes-panel')).toHaveCount(0)
  await expect(number(page, 4)).toBeFocused()
  await expect(number(page, 4)).toBeInViewport()
})

test('Next says "Note 2 of 4" and the words of the note once, in their language', async ({ page }) => {
  await visit(page, path)
  await item(page, 2)
    .locator('p')
    .last()
    .evaluate((words: HTMLElement) => {
      words.lang = 'fr'
      words.textContent = 'Un lien clair.'
    })
  await page.evaluate(() => {
    const region = document.querySelector('ubc-notes')!.shadowRoot.querySelector('[role="status"]')!
    new MutationObserver(() => {
      if (region.textContent) console.log(region.textContent.trim())
    }).observe(region, { childList: true, characterData: true, subtree: true })
  })
  const said = listen(page)
  await number(page, 1).click()
  await step(page, 'Next note').click()
  const all = [
    'Note 2 of 4. Dark materials such as asphalt reflect only a small part of it, so they become very hot. Well done from Dr. Okafor. Un lien clair.',
  ]
  await expect.poll(() => said).toEqual(all)
  await expect(page.locator('ubc-notes [role="status"] [lang="fr"]')).toHaveText('Un lien clair.')
  await page.setViewportSize({ width: 800, height: 700 })
  await page.waitForTimeout(300)
  expect(said).toEqual(all)
})

test('the end of the page scrolls above the panel, and the keyboard never stops behind it', async ({
  page,
  browserName,
}) => {
  await visit(page, path, 390, 600)
  await number(page, 1).click()
  await settle(page)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await settle(page)
  const end = await page.locator('article').evaluate((text) => text.getBoundingClientRect().bottom)
  expect(end).toBeLessThanOrEqual((await places(page)).panel.top)
  await page.evaluate(() => scrollTo(0, 0))
  await number(page, 1).focus()
  for (const n of [3, 2, 4]) {
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari goes to a button only with Alt
    await expect(number(page, n)).toBeFocused()
    const { bottom } = await number(page, n).evaluate((each) => each.getBoundingClientRect().toJSON() as DOMRect)
    expect(bottom).toBeLessThanOrEqual((await places(page)).panel.top)
  }
})

for (const [layout, width, height] of [
  ['one', 390, 640],
  ['one', 1280, 720],
  ['margin', 390, 640],
] as const)
  test(`${layout}: the panel covers no link in the text and no button after the element, at ${width} px`, async ({
    page,
    browserName,
  }) => {
    await visit(page, `examples/notes/${layout}.html`, width, height)
    await page.evaluate(() => {
      for (let i = 0; i < 12; i++) {
        const [line, link] = [document.createElement('p'), document.createElement('a')]
        Object.assign(link, { href: '#', textContent: `Source ${i}` })
        line.append(link)
        document.querySelector('ubc-notes > article')!.append(line)
      }
      const button = document.createElement('button')
      button.textContent = 'Hand in my essay'
      document.querySelector('ubc-notes')!.after(button)
    })
    await settle(page)
    await number(page, 1).click()
    await settle(page)
    await number(page, 1).focus()
    const last = page.getByRole('button', { name: 'Hand in my essay' })
    const covered: string[] = []
    for (let i = 0; i < 30 && !(await last.evaluate((each) => each === document.activeElement)); i++) {
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari goes to a button only with Alt
      covered.push(
        ...(await page.evaluate(() => {
          const [now, panel] = [document.activeElement!, document.querySelector('.ubc-notes-panel > div')!]
          return !panel.contains(now) && now.getBoundingClientRect().bottom > panel.getBoundingClientRect().top
            ? [now.textContent]
            : []
        })),
      )
    }
    await expect(last).toBeFocused()
    expect(covered).toEqual([])
    await number(page, 1).press('Escape')
    await expect(page.locator('.ubc-notes-panel')).toHaveCount(0)
    expect(
      await page.evaluate(() => [
        document.documentElement.style.length,
        getComputedStyle(document.documentElement).paddingBottom,
      ]),
    ).toEqual([0, '0px'])
  })

test('with two elements the page keeps room for the panel that is there, and none after the last', async ({ page }) => {
  await visit(page, path, 390, 640)
  await page.evaluate(() => {
    const other = document.createElement('ubc-notes')
    other.setAttribute('layout', 'one')
    other.innerHTML =
      '<article><p>Snow melts in spring.</p></article><ol><li data-note="s"><blockquote>in spring</blockquote><p>When?</p></li></ol>'
    document.querySelector('ubc-notes')!.after(other)
  })
  await settle(page)
  const other = page.locator('ubc-notes').last()
  await other.locator('.ubc-notes-number').click()
  await expect(other.locator('[data-note="s"]')).toBeFocused() // the focus goes there in the next frame, and would take the press
  await number(page, 1).first().press('Enter')
  await expect(page.locator('.ubc-notes-panel')).toHaveCount(2)
  await page
    .locator('ubc-notes')
    .first()
    .evaluate((each) => each.remove())
  await settle(page)
  const room = () =>
    page.evaluate(() => [
      parseFloat(getComputedStyle(document.documentElement).paddingBottom),
      document.querySelector<HTMLElement>('.ubc-notes-panel > div')?.offsetHeight ?? 0,
    ])
  const [has, needs] = await room()
  expect(needs).toBeGreaterThan(0)
  expect(has).toBe(needs)
  await page.locator('ubc-notes').evaluate((each) => each.remove())
  expect(await room()).toEqual([0, 0])
  expect(await page.evaluate(() => document.documentElement.style.length)).toBe(0)
})

test('a long note scrolls in the panel, and Next stays in reach', async ({ page }) => {
  await visit(page, path, 390, 600)
  await item(page, 2).evaluate((each) => {
    each.lastElementChild!.textContent = 'A clear link from cause to effect. '.repeat(60)
  })
  await number(page, 2).click()
  await wordsAreInSight(page)
  expect((await places(page)).panel.height).toBeLessThanOrEqual(360)
  await expect(step(page, 'Next note')).toBeInViewport({ ratio: 1 })
  // The page stays where a person scrolls it.
  await page.evaluate(() => scrollTo(0, 0))
  await page.setViewportSize({ width: 400, height: 600 })
  await settle(page)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('on paper all notes stand below the text in their order, with their numbers', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  await step(page, 'Next note').click()
  await step(page, 'Next note').click()
  await page.keyboard.press('Escape')
  await settle(page)
  expect(
    await page.locator('[data-note]').evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.ubcNumber)),
  ).toEqual(['1', '2', '3', '4'])
  await number(page, 2).click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('[data-note]:visible')).toHaveCount(4)
  await expect(page.getByText('Note 2 of 4', { exact: true })).toBeHidden()
  await expect(page.locator('ubc-notes button:not(.ubc-notes-number):visible')).toHaveCount(0)
  expect(
    await page
      .locator('[data-note]')
      .evaluateAll((all) => all.map((each) => getComputedStyle(each, '::before').display)),
  ).not.toContain('none')
})

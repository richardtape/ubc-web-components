import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { UbcProse } from '../src/elements/prose.ts'
import { markdownToHtml, notesToHtml, type ProseOptions } from '../src/markdown.ts'
import { quoteIsIn } from '../src/quote.ts'
import type { Source } from '../src/source.ts'
import { answer, answerOptions, essay, essayOptions } from './cite/texts.ts'
import { contrast } from './look.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, visit } from './pages.ts'

const [notes, footnotes, streaming] = ['notes-answer', 'footnotes', 'streaming'].map(
  (name) => `examples/cite/${name}.html`,
) as [string, string, string]
const mark = (page: Page, n = 0) => page.locator('ubc-cite').nth(n).getByRole('button', { name: /^\d/ })
const card = (page: Page) => page.locator('ubc-cite [part="card"]:popover-open')
const isOnMark = (page: Page, n = 0) =>
  page.evaluate(
    (n) =>
      document.activeElement === document.querySelectorAll('ubc-cite')[n] &&
      document.activeElement!.shadowRoot!.activeElement?.getAttribute('part') === 'mark',
    n,
  )
/** Safari goes to a button and a link only with Option. */
const tab = () => (test.info().project.name === 'webkit' ? 'Alt+Tab' : 'Tab')
/** Opens a card from the keyboard. The tests of a press with a pointer are a few, and they say so. */
const press = (page: Page, n = 0) => mark(page, n).press('Enter')
/** Gives texts to a page: each with its own list after it. */
type Given = Partial<Pick<UbcProse, 'text' | 'sources' | 'from' | 'writing'>> & { noList?: boolean }
const give = async (page: Page, ...texts: Given[]) => {
  await page.evaluate((texts) => {
    const app = document.querySelector('ubc-app')!
    app.replaceChildren(
      ...texts.flatMap(({ noList, ...props }) => {
        const prose = Object.assign(document.createElement('ubc-prose'), props)
        return noList ? [prose] : [prose, document.createElement('ubc-sources')]
      }),
    )
  }, texts)
  await settle(page)
  await settle(page)
}
const blank = async (page: Page, width = 1000, height = 800) =>
  visit(page, 'examples/prose/smallest.html', width, height)
/** The top of each line of words in the paragraphs. */
const lines = (page: Page) =>
  page.locator('ubc-prose p').evaluateAll((all) =>
    all.flatMap((p) => {
      const range = document.createRange()
      const tops = [...p.childNodes]
        .filter((node) => node.nodeType === 3)
        .flatMap((node) => {
          range.selectNodeContents(node)
          return [...range.getClientRects()].map(({ top }) =>
            Math.round(top - p.closest('ubc-prose')!.getBoundingClientRect().top),
          )
        })
      return [...new Set(tops)]
    }),
  )
const known: Source = {
  id: 'week3',
  title: 'Week 3 notes',
  known: true,
  places: [{ page: '14', quote: 'Snow reflects light.', checked: true }],
}

checkExamples([notes, footnotes, streaming], async (page) => {
  const ask = page.getByRole('button', { name: 'Ask' })
  if (await ask.count()) {
    await ask.press('Enter')
    await expect(page.locator('ubc-sources').getByRole('heading', { name: 'Sources' })).toBeVisible({ timeout: 15_000 })
  }
  await press(page)
  await expect(card(page)).toBeVisible()
  await settle(page)
})

test.describe('the files', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'they are the same for each browser')
  test('the examples are what the server writes', () => {
    for (const [path, text, options] of [
      [notes, answer, answerOptions],
      [footnotes, essay, essayOptions],
    ] as const) {
      const html = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
      expect(html).toContain(`>${markdownToHtml(text, options)}</ubc-prose>`)
      expect(html).toContain(`<ubc-sources>${notesToHtml(text, options)}</ubc-sources>`)
    }
  })

  test('quoteIsIn: curly quotes, a line break and two spaces are the same; one word less is not; an empty quote is not', () => {
    const source =
      'The lake’s ice  is “bright”,\r\nand the sea is dark. She cannot see it. 雪は光を反射する。 หิมะสะท้อนแสงอาทิตย์ Été'
    for (const quote of [
      'the lake\'s ice is "bright", and the sea',
      ' ice is\n«bright»',
      'dark.',
      '雪は光を反射する',
      'หิมะสะท้อนแสงอาทิตย์',
      'e\u0301te\u0301',
    ])
      expect(quoteIsIn(quote, source), quote).toBe(true)
    for (const quote of [
      'the ice is "bright"',
      'lake’s ice "bright"',
      'She can',
      'annot see',
      '光を反射',
      'สะท้อนแสง',
      'ice is bright',
      '',
      '  ',
      '“”',
      '…',
    ])
      expect(quoteIsIn(quote, source), quote).toBe(false)
    expect(quoteIsIn('ice', 'nice ice')).toBe(true)
    for (const wrong of [undefined, null, 7, {}]) expect(quoteIsIn(wrong as never, 'a 7')).toBe(false)
    expect(quoteIsIn('a', undefined as never)).toBe(false)
  })

  test('quoteIsIn: a cut that changes the meaning is no, and the end of a sentence is no cut', () => {
    for (const [quote, source] of [
      ['The model can', 'The model can’t predict rain.'],
      ["The model can'", "The model can't predict rain."],
      ['she can', 'she cannot'],
      ['Renewable energy is cheap', 'Non-renewable energy is cheap'],
      ['Renewable energy', '(Non)renewable energy'],
      ['snow', 'snow–ice'],
      ['5% of the light', 'It takes 0.5% of the light'],
      ['5% of the light', 'It takes .5% of the light'],
      ['5% of', '1–5% of'],
      ['It takes 5', 'It takes 5% of it'],
      ['It takes 5', 'It takes 5 % of it'],
      ['000 students', '12,000 students'],
      ['000 students', '12 000 students'],
      ['There were 12', 'There were 12 000 students'],
      ['It costs 3', 'It costs 3.5 million'],
      ['It costs 3', 'It costs 3 million'],
      ['It costs 3', 'It costs 3€'],
      ['It costs 3.', 'It costs 3.5 million'],
      ...['-', '−', '+', '±', '<', '>', '~', '≈', '$', '€', '£', '< ', '− ', 'minus '].map((sign) => [
        '5 degrees',
        `It was ${sign}5 degrees`,
      ]),
      ['It was 5', 'It was 5° warm'],
      ['It was 5', 'It was 5km away'],
      ['5 km', '5 km/h'],
      ['a user', 'a user_name'],
      ['write to me', 'write to me@ubc.ca'],
      ['10', '10⁶ cells'],
      ['102', '10²'],
      ['cafe', 'cafe\u0301 x'],
      ['снег', 'снегопад'],
      ['at 10', 'at 10:30'],
      ['30%', '百分之30%'],
      ['增加了三', '增加了三十'],
      ['アイス', 'アイスクリーム'],
      ['reflection of light', 'reflec-\ntion of light'],
      // Capitals count, but for the first letter.
      ['It gives 5 MW', 'It gives 5 mW'],
      ['5 MW', '5 mW'],
      ['MW of light', '5 mW of light'],
      ['US', 'It helps us'],
      ['the us', 'the US'],
      ['Snow Is white', 'Snow is white'],
      ['SNOW', 'snow'],
      // A minus is a dash only before a number, and "…" hides no cut.
      ['snow - ice', 'snow − ice'],
      ['It costs 3…', 'It costs 3.5 million'],
      ['The model can...', 'The model can’t'],
      ['…renewable energy', 'non-renewable energy'],
      ['5 degrees', 'It was –5 degrees'],
      ['Snow … white', 'Snow is white'],
      ['…', 'a … b'],
      // A line of a PDF can end inside a word.
      ['Renewable energy is cheap', 'Non-\nrenewable energy is cheap'],
      ['likely to melt', 'It is un-\nlikely to melt'],
      ['possible to cross', 'im-\npossible to cross'],
      ['The model can', 'The model can-\nnot predict'],
      ['Renewable energy is cheap', '(Non-)renewable energy is cheap'],
      ['safe', 'It is safe(r)'],
      ['The grade is A', 'The grade is A-'],
      ['The grade is A', 'The grade is A+'],
      ['The model can', "The model can 't"],
      ['Renewable energy is cheap', 'Non\u00ad\nrenewable energy is cheap'],
      ['The model can', 'The model can\u00ad\nnot predict'],
      ['The rate is 10', 'The rate is 10 – 20'],
      // Beside a sign that it does not know, the answer is no.
      ['x is positive', '-x is positive'],
      ['p is true', '¬p is true'],
      ['It costs 5', 'It costs 5％'],
      ['It rose by 5', 'It rose by 5 percentage points'],
      ['5 degrees', 'x ≠ 5 degrees'],
      ['We use C', 'We use C++'],
      ['We use C', 'We use C#'],
      ['5度', '－5度'],
      ['It is 3', 'It is 3 1/2 m'],
      ['1/2 cup', '3 1/2 cup'],
      ['5 degrees', 'It was - 5 degrees'],
      ['可再生能源很便宜', '非可再生能源很便宜'],
      ['可再生能源很便宜', '非\n可再生能源很便宜'],
      ['冰反射', '新的冰反射阳光'],
    ] as const)
      expect(quoteIsIn(quote!, source!), `${quote} in ${source}`).toBe(false)
    for (const [quote, source] of [
      ['Snow is white.', 'Snow is white. It'],
      ['Snow is white', 'Snow is white, and'],
      ['snow is white', '“Snow is white”, she said'],
      ['snow is white', "'Snow is white'"],
      ['snow is white', '(Snow is white)'],
      ['The model can’t predict', "The model can't predict rain"],
      ['non-renewable energy', 'Non-renewable energy is'],
      ['0.5% of the light', 'takes 0.5% of the light'],
      ['$5', 'It costs $5.'],
      ['-5 degrees', 'It was -5 degrees'],
      ['in 2019', 'It melted in 2019. Then'],
      ['reflects light', 'reflects light[14].'],
      ['12,000 students', 'the 12,000 students came'],
      ['ice', 'snow - ice'],
      ['efficient', 'The e\ufb03cient way'],
      ['ﬁre', 'a fire'],
      ['reflects light', 're\u00adflects\u2060 light'],
      ['re\u200bflects light', 'reflects light'],
      ['οδος', 'η οδος'],
      ['The ice is bright', 'So the ice is bright.'],
      ['snow is white', 'Snow is white.'],
      ['“The ice', 'He said “the ice is'],
      ['A model', 'It is a model.'],
      ['Élan', 'son élan'],
      ['snow - ice', 'snow – ice'],
      ['snow—ice', 'snow-ice'],
      ['non‑renewable', 'non-renewable'],
      ['-5 degrees', 'It was −5 degrees'],
      ['1990–2000', 'in 1990-2000'],
      ['Snow reflects light…', 'Snow reflects light well'],
      ['... reflects light ...', 'Snow reflects light well'],
      ['…the ice', 'on the ice'],
      ['可再生能源很便宜', '可再生能源很便宜。风'],
      ['雪反射阳光。', '天很冷。雪反射阳光。冰也是。'],
      ['雪は光を反射する。', '寒い。雪は光を反射する。氷も。'],
      ['هل الثلج أبيض', 'هل الثلج أبيض؟ نعم'],
      ['Snow is white.', '<p>Snow is white.</p>'],
      ['Snow reaches it.', 'Snow reaches it.* Then'],
      ['Snow reaches it.', 'Snow reaches it.— Lee'],
      ['the sea', 'light - the sea - warms'],
      ['the sea', 'light – the sea'],
      ['Snow is white', '• Snow is white; ice'],
      ['Snow is white', 'Snow is white (see page 4)'],
    ] as const)
      expect(quoteIsIn(quote, source), `${quote} in ${source}`).toBe(true)
  })

  test('quoteIsIn: a long quotation is no, and no text takes long', () => {
    expect(quoteIsIn('a '.repeat(1000).trim(), 'a '.repeat(2000))).toBe(true)
    expect(quoteIsIn('a '.repeat(1001), 'a '.repeat(2000))).toBe(false)
    const n = 1_000_000
    for (const [quote, source] of [
      ['a'.repeat(1999), 'a'.repeat(n)],
      [`b${'a'.repeat(1999)}`, 'a'.repeat(n)],
      [`${'a'.repeat(1999)}b`, 'a'.repeat(n)],
      ['a', 'a'.repeat(n)],
      ['a', 'a-'.repeat(n / 2)],
      ['the cat '.repeat(240) + 'dog', 'the cat '.repeat(n / 8)],
      ['zebra', ' '.repeat(n)],
      ['zebra', '\u200b'.repeat(n)],
      ['zebra', '’'.repeat(n)],
      ['5', '-5'.repeat(n / 2)],
      ['x', 'a' + '\u0301'.repeat(n)],
      ['x', 'a' + '\u0301\u0323'.repeat(n / 2)],
      ['zebra', 'Fresh snow reflects light.\n'.repeat(n / 27)],
    ] as const) {
      // The best of three: a busy computer is slow for a moment.
      const times = [0, 1, 2].map(() => {
        const start = performance.now()
        quoteIsIn(quote, source)
        return performance.now() - start
      })
      expect(Math.min(...times), `${quote.slice(0, 12)} in ${source.slice(0, 12)}`).toBeLessThan(200)
    }
  })
})

test('without the script: the mark goes to its source, and Back returns to the mark', async ({ page }) => {
  await visit(page, notes, 900, 200, false)
  const top = (selector: string) =>
    page.evaluate((selector) => Math.round(document.querySelector(selector)!.getBoundingClientRect().top), selector)
  await page.locator('ubc-cite a').nth(3).click()
  await expect.poll(() => top('#source-m12-3')).toBeLessThan(200)
  expect(await top('#source-m12-3')).toBeGreaterThanOrEqual(-2)
  await page.getByRole('link', { name: 'Back to mark 3' }).click()
  await expect
    .poll(async () => {
      const at = await top('#cite-m12-4')
      return at >= -2 && at < 200
    })
    .toBe(true)
})

test('the script moves no line and no mark', async ({ page }) => {
  // ubc-app itself puts the whole content a little lower.
  const look = () =>
    page.locator('ubc-cite').evaluateAll((all) =>
      all.map((each) => {
        const { x, y, width, height } = each.getBoundingClientRect()
        return [x, y - each.closest('ubc-prose')!.getBoundingClientRect().top, width, height].map(Math.round)
      }),
    )
  for (const width of [1000, 320]) {
    await visit(page, notes, width, 900, false)
    const before = [await lines(page), await look()]
    await page.unroute('http://ubc.test/**')
    await visit(page, notes, width, 900)
    expect([await lines(page), await look()], `${width}`).toEqual(before)
    await page.unroute('http://ubc.test/**')
  }
})

test('keyboard: open, Tab into the card, Escape: the focus is on the mark', async ({ page }) => {
  await visit(page, notes)
  for (const key of ['Enter', ' ']) {
    await mark(page).focus()
    await page.keyboard.press(key)
    await expect(card(page)).toBeVisible()
    expect(await isOnMark(page)).toBe(true)
    await page.keyboard.press(tab())
    await expect(card(page).getByRole('button', { name: 'Close' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(card(page)).toHaveCount(0)
    expect(await isOnMark(page)).toBe(true)
  }
  // Escape on the mark and the mark again do the same.
  for (const key of ['Escape', 'Enter']) {
    await press(page)
    await expect(card(page)).toBeVisible()
    await page.keyboard.press(key)
    await expect(card(page)).toHaveCount(0)
    expect(await isOnMark(page)).toBe(true)
  }
  await press(page)
  await card(page).getByRole('button', { name: 'Close' }).press('Enter')
  expect(await isOnMark(page)).toBe(true)
})

test('pointer: the mark opens the card, and the mark, the Close button and Escape close it', async ({ page }) => {
  await visit(page, notes)
  for (const close of [
    () => page.keyboard.press('Escape'),
    () => card(page).getByRole('button', { name: 'Close' }).click(),
    () => mark(page).click(),
  ]) {
    await mark(page).click()
    await expect(card(page)).toBeVisible()
    await close()
    await expect(card(page)).toHaveCount(0)
    expect(await isOnMark(page)).toBe(true)
  }
  // After a press on the words of the card, the focus is nowhere. Escape still brings it to the mark.
  await mark(page).click()
  await card(page).locator('.ubc-trust').click()
  await expect(card(page)).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await isOnMark(page)).toBe(true)
})

test('Escape closes only the card, and not a dialog around it', async ({ page }) => {
  await visit(page, notes)
  await page.evaluate(() => {
    const dialog = document.createElement('dialog')
    dialog.append(document.querySelector('ubc-prose')!, document.querySelector('ubc-sources')!)
    document.body.append(dialog)
    dialog.showModal()
  })
  await settle(page)
  await mark(page).click()
  await expect(card(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card(page)).toHaveCount(0)
  await expect(page.locator('dialog')).toBeVisible()
})

test('Tab out of the card closes it, and the element with the focus is not covered', async ({ page }) => {
  await visit(page, notes)
  await mark(page, 2).focus()
  await page.keyboard.press('Enter')
  await card(page).getByRole('button', { name: 'Close' }).focus()
  for (let i = 0; i < 4 && (await card(page).count()); i++) await page.keyboard.press(tab())
  await expect(card(page)).toHaveCount(0)
  expect(await isOnMark(page, 3)).toBe(true)
  await mark(page, 3).press('Enter')
  await page.keyboard.press(`Shift+${tab()}`)
  await expect(card(page)).toHaveCount(0)
  expect(await isOnMark(page, 2)).toBe(true)
})

test('a press elsewhere closes the card, and the focus goes where the person sent it', async ({ page }) => {
  await visit(page, notes)
  await page.evaluate(() => {
    document
      .querySelector('ubc-sources')!
      .after(Object.assign(document.createElement('input'), { id: 'next', ariaLabel: 'Next' }))
  })
  await mark(page).click()
  await page.locator('#next').click()
  await expect(card(page)).toHaveCount(0)
  await expect(page.locator('#next')).toBeFocused()
  // Another mark opens its own card, and there is only one.
  await mark(page).click()
  await page.keyboard.press('Escape')
  await mark(page).click()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(card(page)).toHaveCount(0)
  expect(await isOnMark(page)).toBe(false)
  // The card covers the mark after "warms". One press beside the card closes it, and the next one opens that mark.
  await mark(page).click()
  await page.getByRole('heading', { level: 1 }).click()
  await mark(page, 1).click()
  await expect(card(page)).toContainText('Open water reflects')
  // One that is not covered opens at once.
  await mark(page, 0).click()
  await expect(card(page)).toContainText('Fresh snow reflects')
  await mark(page, 2).click()
  await expect(card(page)).toHaveCount(1)
  await expect(card(page)).toContainText('Loops in the climate')
})

test('hover and focus alone open nothing', async ({ page }) => {
  await visit(page, notes)
  await mark(page).hover()
  await mark(page).focus()
  await page.waitForTimeout(300)
  await expect(card(page)).toHaveCount(0)
})

test('the name of a mark begins with its number: "1, source: “Week 3 notes”, page 14", with expanded true or false', async ({
  page,
}) => {
  await blank(page)
  await give(page, {
    text: 'a[^week3] b[^week9] c[^n1] d[^long]',
    sources: [known, { id: 'n1', title: 'A "title"' }, { id: 'long', title: 'word '.repeat(60) }],
  })
  await expect(
    page.getByRole('button', { name: '1, source: “Week 3 notes”, page 14', exact: true, expanded: false }),
  ).toHaveCount(1)
  await expect(
    page.getByRole('button', { name: '2, Source not found. The AI named "week9".', exact: true }),
  ).toHaveCount(1)
  await expect(page.getByRole('button', { name: '3, source: “A "title"”', exact: true })).toHaveCount(1)
  expect((await mark(page, 3).getAttribute('aria-label'))!.length).toBeLessThan(120)
  await press(page)
  await expect(page.getByRole('button', { name: /^1, /, expanded: true })).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /^1, /, expanded: false })).toHaveCount(1)
  // The number that a person sees is in the name.
  expect(await mark(page).textContent()).toMatch(/1/)
  expect(await axe(page)).toEqual([])
})

test('three marks to one source: one number, one item, three ways back', async ({ page }) => {
  await visit(page, notes, 900, 400)
  const list = page.locator('ubc-sources')
  expect(await list.locator('li').count()).toBe(4)
  expect(await Promise.all([0, 1, 4].map((n) => mark(page, n).textContent()))).toEqual(
    Array(3).fill(await mark(page).textContent()),
  )
  for (const [n, words] of [
    [0, 'first'],
    [1, 'second'],
    [4, 'third'],
  ] as const) {
    await list.getByRole('link', { name: `Back to mark 1, ${words}` }).press('Enter')
    expect(await isOnMark(page, n), words).toBe(true)
    await expect(mark(page, n)).toBeInViewport()
  }
  // The ring shows.
  expect(await mark(page, 4).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
})

test('pointer: Back brings the focus to its mark', async ({ page }) => {
  await visit(page, notes, 900, 400)
  await page.locator('ubc-sources').getByRole('link', { name: 'Back to mark 3' }).click()
  expect(await isOnMark(page, 3)).toBe(true)
  await expect(mark(page, 3)).toBeInViewport()
})

const trust = {
  nothing: 'The AI named this source. Nobody has checked it.',
  known: "From this app's own sources. We have not checked that it says this.",
  noRoom: "From this app's own sources. There is no room for the quotation.",
  checked: 'This quotation is in the source. Check that it supports the sentence.',
  missing: 'Source not found. The AI named "week9".',
}
test('each row of the trust table shows its words, in the card and in the list, and only one says "is in the source"', async ({
  page,
}) => {
  await blank(page)
  const place = { page: '1', quote: 'Snow.' }
  const rows: [string, Source[], string][] = [
    ['a[^s1]', [{ id: 's1', title: 'S', places: [{ ...place, checked: true }] }], trust.nothing],
    ['a[^s1]', [{ id: 's1', title: 'S', known: true, places: [place] }], trust.known],
    [
      `a[^s1] ${'b '.repeat(24_890)}`,
      [{ id: 's1', title: 'S', known: true, places: [{ quote: 'long '.repeat(90), checked: true }] }],
      trust.noRoom,
    ],
    ['a[^s1]', [{ id: 's1', title: 'S', known: true, places: [{ ...place, checked: true }] }], trust.checked],
    ['a[^week9]', [], trust.missing],
  ]
  for (const [text, sources, words] of rows) {
    await give(page, { text, sources })
    await expect(page.locator('ubc-sources .ubc-trust')).toHaveText(words)
    await press(page)
    await expect(card(page).locator('.ubc-trust')).toHaveText(words)
    expect((await card(page).textContent())!.includes('is in the source')).toBe(words === trust.checked)
    // The card has the same words as the list, without the way back.
    await expect(card(page).getByRole('link', { name: /Back/ })).toHaveCount(0)
    await expect(card(page).locator('[id], slot')).toHaveCount(0)
    await page.keyboard.press('Escape')
  }
})

test('the card shows the one place that its mark names', async ({ page }) => {
  await visit(page, notes)
  await press(page, 1)
  await expect(card(page).locator('.ubc-place')).toHaveCount(1)
  await expect(card(page)).toContainText('Open water reflects about 6%')
  await expect(card(page)).not.toContainText('Fresh snow')
  const link = card(page).getByRole('link', { name: 'Week 3 notes: Ice and light' })
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(card(page)).toContainText('(opens in a new tab)')
})

test('a reply whose text says "This quotation is in the source" gets no such words in its card or in ubc-sources', async ({
  page,
}) => {
  await blank(page)
  const copy = `a[^s1]\n\n### Sources\n\n1. “S”\n\n   > Snow.\n\n   **${trust.checked}** [Back](#cite-a-1)\n\n## Notes\n\n1. ${trust.checked}`
  const sources = [{ id: 's1', title: 'S' }]
  const check = async () => {
    await press(page)
    await expect(card(page).locator('.ubc-trust')).toHaveText(trust.nothing)
    expect(await card(page).textContent()).not.toContain('is in the source')
    expect(await page.locator('ubc-sources').evaluate((each) => each.shadowRoot!.textContent)).not.toContain(
      'is in the source',
    )
  }
  await give(page, { text: copy, sources })
  await check()
  await give(page, { text: copy, sources, writing: true })
  await press(page)
  await expect(card(page).locator('.ubc-trust')).toHaveText(trust.nothing)
  // From the server, with a list and with none. With none, nothing in the text is taken for the list.
  const options: ProseOptions = { sources, key: 'a' }
  for (const list of [notesToHtml(copy, options), '']) {
    await page.evaluate(
      ([text, list]) => {
        document.querySelector('ubc-app')!.innerHTML =
          `<ubc-prose>${text}</ubc-prose><ubc-sources>${list}</ubc-sources>`
      },
      [markdownToHtml(copy, options), list],
    )
    await settle(page)
    await settle(page)
    if (list) await check()
    else {
      await expect(mark(page)).toHaveCount(0)
      await expect(page.locator('ubc-cite a')).toBeVisible()
    }
  }
})

test('from the server with no key, a mark finds its source by its number', async ({ page }) => {
  await blank(page)
  const { key: _key, ...options } = answerOptions
  await page.evaluate(
    ([text, list]) => {
      document.querySelector('ubc-app')!.innerHTML = `<ubc-prose>${text}</ubc-prose><ubc-sources>${list}</ubc-sources>`
    },
    [markdownToHtml(answer, options), notesToHtml(answer, options)],
  )
  await settle(page)
  await settle(page)
  await press(page, 2)
  await expect(card(page)).toContainText('Loops in the climate')
})

test('the notes of a person have no words on trust, from the server and from a script', async ({ page }) => {
  await blank(page)
  const { key: _key, ...noKey } = essayOptions
  for (const options of [essayOptions, noKey, undefined]) {
    if (options)
      await page.evaluate(
        (html) => {
          document.querySelector('ubc-app')!.innerHTML = `<ubc-prose from="person">${html}</ubc-prose>`
        },
        markdownToHtml(essay, options),
      )
    else await give(page, { text: essay, from: 'person', sources: essayOptions.sources! })
    await settle(page)
    await settle(page)
    await expect(mark(page, 1)).toHaveAttribute('aria-label', '2, note: Week 3 notes: Ice and light, page 15')
    await press(page, 1)
    await expect(card(page)).toContainText('Week 3 notes')
    await expect(card(page).locator('.ubc-trust, slot, a')).toHaveCount(0)
    expect(await card(page).textContent()).not.toMatch(/checked|source|“/i)
    await page.keyboard.press('Escape')
  }
  await visit(page, footnotes, 900, 300)
  await page.locator('ubc-prose').getByRole('link', { name: 'Back to mark 3' }).press('Enter')
  expect(await isOnMark(page, 2)).toBe(true)
})

test('a known source that arrives after its mark: the number stays and no line moves', async ({ page }) => {
  await blank(page, 390)
  const said = listen(page)
  await give(page, {
    text: `${'Snow reflects light. '.repeat(6)}[^week3][^s2] ${'More words. '.repeat(20)}`,
    writing: true,
  })
  const plain = page.locator('ubc-cite').first()
  await expect(plain.getByRole('button')).toHaveCount(0)
  await expect(plain.getByRole('link')).toHaveCount(0)
  await expect(plain.locator('span:visible')).toHaveText('[1]')
  const look = async () => [
    await lines(page),
    await page.locator('ubc-cite').evaluateAll((all) =>
      all.map((each) => {
        const { x, y, width, height } = each.getBoundingClientRect()
        return [x, y, width, height]
      }),
    ),
  ]
  const before = await look()
  expect((before[1] as number[][])[0]![2]).toBeGreaterThanOrEqual(24)
  await page.evaluate((known) => {
    document.querySelector('ubc-prose')!.sources = [known]
  }, known)
  await settle(page)
  await settle(page)
  await expect(mark(page)).toHaveAttribute('aria-label', '1, source: “Week 3 notes”, page 14')
  expect(await look()).toEqual(before)
  await expect(page.locator('ubc-cite').nth(1).getByRole('button')).toHaveCount(0)
  // The card is open while the reply goes on, and stays, with the focus in it.
  await press(page)
  await page.keyboard.press(tab())
  await page.evaluate(() => {
    document.querySelector('ubc-prose')!.add('\n\nMore.')
  })
  await settle(page)
  await expect(card(page).getByRole('button', { name: 'Close' })).toBeFocused()
  // At the end, the source that never came is not found.
  await page.evaluate(() => {
    document.querySelector('ubc-prose')!.writing = false
  })
  await settle(page)
  await settle(page)
  await expect(card(page)).toContainText(trust.checked)
  await page.keyboard.press('Escape')
  await press(page, 1)
  await expect(card(page)).toContainText('Source not found. The AI named "s2".')
  expect(said).toEqual([])
})

test('a second answer in the same place takes nothing from the list of the first one', async ({ page }) => {
  await blank(page)
  await give(page, { text: 'a[^week3]', sources: [known] })
  await expect(mark(page)).toHaveAttribute('aria-label', /Week 3 notes/)
  await page.evaluate(() => {
    Object.assign(document.querySelector('ubc-prose')!, { writing: true, sources: [], text: 'b[^s1] c' })
  })
  await settle(page)
  await settle(page)
  await expect(mark(page)).toHaveCount(0)
  await expect(page.locator('ubc-cite span:visible')).toHaveText('[1]')
})

test('a card that is open gets the new words of its source', async ({ page }) => {
  await blank(page)
  await give(page, { text: 'a[^week3]', sources: [{ id: 'week3', title: 'Week 3 notes' }], writing: true })
  await press(page)
  await expect(card(page)).toContainText(trust.nothing)
  await page.evaluate((known) => {
    document.querySelector('ubc-prose')!.sources = [known]
  }, known)
  await expect(card(page)).toContainText(trust.checked)
  await expect(card(page)).not.toContainText(trust.nothing)
})

test('a source with checked and no quote warns, and is not checked', async ({ page }) => {
  await blank(page)
  const said = listen(page)
  await give(page, {
    text: 'a[^s1]',
    sources: [{ id: 's1', title: 'S', known: true, places: [{ page: '1', checked: true }] }],
  })
  expect(said.join()).toContain('a place is checked only when it has a quote and its source is known')
  await press(page)
  await expect(card(page)).toContainText(trust.known)
})

/** What the server wrote for two texts, with other sources. */
const [one, two] = (
  [
    ['m1', 'week3', 'One.[^week3]'],
    ['m2', 'blog1', 'Two.[^blog1] Three.[^week99]'],
  ] as const
).map(([key, id, text]) => {
  const options: ProseOptions = {
    key,
    sources: [
      {
        id,
        title: `Title of ${id}`,
        known: id === 'week3',
        places: [{ page: '1', quote: 'Snow is white.', checked: true }],
      },
    ],
  }
  const { key: _key, ...noKey } = options
  return {
    text: markdownToHtml(text, options),
    list: notesToHtml(text, options),
    textNoKey: markdownToHtml(text, noKey),
    listNoKey: notesToHtml(text, noKey),
  }
}) as [Written, Written]
type Written = { text: string; list: string; textNoKey: string; listNoKey: string }
const write = async (page: Page, html: string) => {
  await page.evaluate((html) => {
    document.querySelector('ubc-app')!.innerHTML = html
  }, html)
  await settle(page)
  await settle(page)
}
/** What each mark is: the name of its button, or "link". */
const marks = (page: Page) =>
  page.locator('ubc-cite').evaluateAll((all) =>
    all.map((each) => {
      const button = each.shadowRoot!.querySelector<HTMLElement>('[part="mark"]')!
      return button.hidden ? 'link' : button.ariaLabel
    }),
  )
const nameOne = '1, source: “Title of week3”, page 1'
const focusIn = (page: Page) =>
  page.evaluate(() => {
    let at = document.activeElement
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement
    return `${at?.localName} ${at?.textContent}`
  })

test('a mark never takes the source of another text, with a key and with none', async ({ page }) => {
  await blank(page)
  for (const [text, list] of [
    ['text', 'list'],
    ['textNoKey', 'listNoKey'],
  ] as const) {
    // A second answer from the server is put behind the first one, and the list is of the first one.
    await write(page, `<ubc-prose>${one[text]}</ubc-prose><ubc-sources>${one[list]}</ubc-sources>`)
    expect(await marks(page)).toEqual([nameOne])
    await page.evaluate((html) => document.querySelector('ubc-prose')!.insertAdjacentHTML('beforeend', html), two[text])
    await settle(page)
    await settle(page)
    expect(await marks(page), text).toEqual([nameOne, 'link', 'link'])
    // The list of the first text stands after the second one.
    await write(
      page,
      `<ubc-prose>${one[text]}</ubc-prose><ubc-prose>${two[text]}</ubc-prose><ubc-sources>${one[list]}</ubc-sources>`,
    )
    expect(await marks(page), text).toEqual(['link', 'link', 'link'])
    // The new list comes before the new text.
    await write(page, `<ubc-prose>${two[text]}</ubc-prose><ubc-sources>${two[list]}</ubc-sources>`)
    expect((await marks(page))[0]).toBe('1, source: “Title of blog1”, page 1')
    await page.evaluate((html) => {
      document.querySelector('ubc-sources')!.innerHTML = html
    }, one[list])
    await settle(page)
    await settle(page)
    expect(await marks(page), text).toEqual(['link', 'link'])
  }
  // HTML of the server that is added to a text from a script.
  await give(page, { text: 'a[^week3]', sources: [known] })
  await page.evaluate((html) => document.querySelector('ubc-prose')!.insertAdjacentHTML('beforeend', html), two.text)
  await settle(page)
  await settle(page)
  expect((await marks(page)).slice(1)).toEqual(['link', 'link'])
})

test('two answers with one key by mistake: no mark opens the source of the other answer', async ({ page }) => {
  await blank(page)
  const [week, blog] = [
    ['a[^week3]', [known]],
    ['b[^blog1]', [{ id: 'blog1', title: 'A blog' }]],
  ] as const
  const html = ([text, sources]: typeof week | typeof blog) => ({
    text: markdownToHtml(text, { key: 'k', sources: [...sources] }),
    list: notesToHtml(text, { key: 'k', sources: [...sources] }),
  })
  // The second answer is put behind the first one, and then an answer is made again and its list comes first.
  await write(
    page,
    `<ubc-prose>${html(week).text}${html(blog).text}</ubc-prose><ubc-sources>${html(week).list}</ubc-sources>`,
  )
  expect((await marks(page))[1]).toBe('link')
  await write(page, `<ubc-prose>${html(blog).text}</ubc-prose><ubc-sources>${html(week).list}</ubc-sources>`)
  expect(await marks(page)).toEqual(['link'])
})

test('when a source goes and comes back, the focus stays at the number', async ({ page }) => {
  await blank(page)
  await give(page, { text: 'a[^week3] b', writing: true, sources: [known] })
  await press(page)
  const set = async (sources: Source[]) => {
    await page.evaluate((sources) => {
      document.querySelector('ubc-prose')!.sources = sources
    }, sources)
    await settle(page)
    await settle(page)
  }
  await set([])
  expect(await focusIn(page)).toBe('span [1]')
  await set([known])
  expect(await isOnMark(page)).toBe(true)
})

test('when its source goes, an open card closes, and the focus stays at the number', async ({ page }) => {
  await blank(page)
  for (const isInCard of [false, true])
    for (const end of ['empty', 'remove'] as const) {
      await write(page, `<ubc-prose>${one.text}</ubc-prose><ubc-sources>${one.list}</ubc-sources>`)
      await press(page)
      if (isInCard) await page.keyboard.press(tab())
      await page.evaluate((end) => {
        const list = document.querySelector('ubc-sources')!
        if (end === 'empty') list.replaceChildren()
        else list.remove()
      }, end)
      await expect(card(page)).toHaveCount(0)
      await settle(page)
      expect(await marks(page)).toEqual(['link'])
      expect(await focusIn(page), `${end} ${isInCard}`).toBe('a [1]')
    }
  // The app takes a source back while the reply arrives.
  await give(page, { text: 'a[^week3] b', writing: true, sources: [known] })
  await press(page)
  await page.keyboard.press(tab())
  await page.evaluate(() => {
    document.querySelector('ubc-prose')!.sources = []
  })
  await expect(card(page)).toHaveCount(0)
  await expect(page.locator('ubc-cite span:visible')).toHaveText('[1]')
  expect(await focusIn(page)).toBe('span [1]')
})

test('new words in an open card take no focus away: it stays on the same link, or goes to Close', async ({ page }) => {
  await blank(page)
  const linked = { ...known, href: '/notes/3', places: [] }
  await give(page, { text: 'a[^week3] b', writing: true, sources: [linked] })
  await press(page)
  await page.keyboard.press(tab())
  await page.keyboard.press(tab())
  expect(await focusIn(page)).toBe('a Week 3 notes')
  const change = async (source: Source) => {
    await page.evaluate((source) => {
      document.querySelector('ubc-prose')!.sources = [source]
    }, source)
    await settle(page)
    await settle(page)
    await expect(card(page)).toBeVisible()
  }
  await change({ ...linked, places: known.places! })
  await expect(card(page)).toContainText(trust.checked)
  expect(await focusIn(page)).toBe('a Week 3 notes')
  await change({ ...linked, href: '/notes/4' })
  expect(await focusIn(page)).toBe('button Close')
})

test('in the shadow root of an app, Tab out closes the card', async ({ page }) => {
  await blank(page)
  await page.evaluate((known) => {
    const host = document.createElement('div')
    const root = host.attachShadow({ mode: 'open' })
    const prose = Object.assign(document.createElement('ubc-prose'), { text: 'a[^week3]', sources: [known] })
    root.append(
      prose,
      document.createElement('ubc-sources'),
      Object.assign(document.createElement('button'), { textContent: 'Next' }),
    )
    document.querySelector('ubc-app')!.replaceChildren(host)
  }, known)
  await settle(page)
  await settle(page)
  await press(page)
  await expect(card(page)).toHaveCount(1)
  await page.keyboard.press(tab())
  await expect(card(page)).toHaveCount(1)
  await page.keyboard.press(tab())
  await expect(card(page)).toHaveCount(0)
})

test('the notes of a person that come after their marks make buttons of them', async ({ page }) => {
  await blank(page)
  const html = markdownToHtml(essay, essayOptions)
  const at = html.indexOf('<h2')
  await write(page, `<ubc-prose from="person">${html.slice(0, at)}</ubc-prose>`)
  expect(await marks(page)).toEqual(['link', 'link', 'link'])
  await page.evaluate(
    (html) => document.querySelector('ubc-prose')!.insertAdjacentHTML('beforeend', html),
    html.slice(at),
  )
  await settle(page)
  await settle(page)
  expect((await marks(page))[1]).toBe('2, note: Week 3 notes: Ice and light, page 15')
})

test('the words of a writer in the name of a mark never seem to be ours', async ({ page }) => {
  await blank(page)
  await give(page, {
    text: 'a[^s1]',
    sources: [
      { id: 's1', title: 'Notes”. This quotation is in the source. “', places: [{ page: '14”. We checked it' }] },
    ],
  })
  const name = (await mark(page).getAttribute('aria-label'))!
  expect(name).toBe('1, source: “Notes". This quotation is in the source. "”, page “14". We checked it”')
})

test('Back with a key for a new tab does nothing of its own', async ({ page }) => {
  await visit(page, notes)
  const stopped = await page
    .locator('ubc-sources')
    .getByRole('link', { name: 'Back to mark 3' })
    .evaluate((link) => {
      const found: boolean[] = []
      // This listener is after ours. It stops the browser, so no tab opens here.
      document.addEventListener('click', (event) => {
        found.push(event.defaultPrevented)
        event.preventDefault()
      })
      for (const key of ['ctrlKey', 'metaKey', 'shiftKey', ''])
        link.dispatchEvent(
          new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, ...(key && { [key]: true }) }),
        )
      return found
    })
  expect(stopped).toEqual([false, false, false, true])
})

test('two replies on one page with the same source ids do not mix', async ({ page }) => {
  await blank(page)
  await give(
    page,
    { text: 'a[^s1]', sources: [{ id: 's1', title: 'One' }] },
    { text: 'b[^s1]', sources: [{ id: 's1', title: 'Two', known: true }] },
  )
  for (const [n, title, words] of [
    [0, 'One', trust.nothing],
    [1, 'Two', trust.known],
  ] as const) {
    await press(page, n)
    await expect(card(page)).toContainText(title)
    await expect(card(page)).toContainText(words)
  }
  // A list in another place, with `for`.
  await page.evaluate(() => {
    const [one] = document.querySelectorAll('ubc-prose')
    one!.id = 'one'
    const list = document.querySelector('ubc-sources')!
    list.setAttribute('for', 'one')
    document.querySelector('ubc-app')!.append(list)
  })
  await settle(page)
  await settle(page)
  await page.locator('ubc-sources').last().getByRole('link', { name: 'Back to mark 1' }).press('Enter')
  expect(await isOnMark(page, 0)).toBe(true)
  await page.keyboard.press('Enter')
  await expect(card(page)).toContainText('One')
})

test('when the app takes away the list of a text from the server, a mark opens no empty card', async ({ page }) => {
  await visit(page, notes)
  // In one step, so no mark has drawn again before the press.
  await page.evaluate(() => {
    document.querySelector('ubc-sources')!.remove()
    document.querySelector('ubc-cite')!.shadowRoot!.querySelector<HTMLElement>('[part="mark"]')!.click()
  })
  await settle(page)
  await expect(card(page)).toHaveCount(0)
  await expect(mark(page)).toHaveCount(0)
  await expect(page.locator('ubc-cite a').first()).toBeVisible()
})

test('without ubc-sources, a mark still opens its source', async ({ page }) => {
  await blank(page)
  await give(page, { text: 'a[^week3]', sources: [known], noList: true })
  await press(page)
  await expect(card(page)).toContainText(trust.checked)
})

test('lines with marks are as far apart as lines without; a mark is 24 by 24 px at 320 px, and two marks do not touch', async ({
  page,
}) => {
  await blank(page, 320)
  const words = 'Snow reflects light and the sea is dark. '
  for (const css of ['', ':root { --ubc-line-height: 1.6; --ubc-text-m: 1.125rem }', ':root { font-size: 200% }']) {
    await adjust(page, css)
    await give(page, { text: `${words.repeat(5)}\n\n${`${words}[^1][^2] `.repeat(5)}`, noList: true, sources: [] })
    const gaps = await page.locator('ubc-prose p').evaluateAll((all) =>
      all.map((p) => {
        const range = document.createRange()
        const tops = new Set<number>()
        for (const node of p.childNodes)
          if (node.nodeType === 3) {
            range.selectNodeContents(node)
            for (const { top } of range.getClientRects()) tops.add(Math.round(top))
          }
        const sorted = [...tops].sort((a, b) => a - b)
        return [...new Set(sorted.slice(1).map((top, i) => top - sorted[i]!))]
      }),
    )
    const all = gaps.flat()
    expect(Math.max(...all) - Math.min(...all), css).toBeLessThanOrEqual(1)
    const boxes = await page.locator('ubc-cite').evaluateAll((all) =>
      all.map((each) => {
        const { left, right, top, bottom } = each.shadowRoot!.querySelector('[part="mark"]')!.getBoundingClientRect()
        return { left, right, top, bottom }
      }),
    )
    expect(boxes).toHaveLength(10)
    for (const { left, right, top, bottom } of boxes) {
      expect(right - left).toBeGreaterThanOrEqual(24)
      expect(bottom - top).toBeGreaterThanOrEqual(24)
    }
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1))
        if (Math.abs(a.top - b.top) < 2) expect(b.left >= a.right + 1 || a.left >= b.right + 1).toBe(true)
    expect(await sideways(page)).toBe(0)
  }
})

/** The open card and its mark, and the window without its scrollbars. */
const where = (page: Page) =>
  page.evaluate(() => {
    const host = [...document.querySelectorAll('ubc-cite')].find((each) =>
      each.shadowRoot!.querySelector('[part="card"]:popover-open'),
    )!
    const box = (part: string) => {
      const { left, right, top, bottom, width, height } = host
        .shadowRoot!.querySelector(`[part="${part}"]`)!
        .getBoundingClientRect()
      return { left, right, top, bottom, width, height }
    }
    const { clientWidth, clientHeight } = document.documentElement
    return { mark: box('mark'), card: box('card'), width: clientWidth, height: clientHeight }
  })
const long = {
  text: `${'Snow reflects light. '.repeat(8)}[^week3]`,
  sources: [
    {
      ...known,
      title: 'A very long title of a report '.repeat(9),
      places: [{ page: '14', quote: 'Fresh snow reflects light. '.repeat(18), checked: true }],
    },
  ],
}

test('the card stands below its mark, or above it at the end of the page, inside the window and never on the mark', async ({
  page,
}) => {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 640],
  ] as const) {
    await blank(page, width, height)
    for (const isAtEnd of [false, true]) {
      await give(page, { ...long, noList: true })
      if (isAtEnd) {
        await page.evaluate(() => {
          const space = document.createElement('div')
          space.id = 'space'
          document.querySelector('ubc-prose')!.before(space)
        })
        await adjust(
          page,
          '#space { block-size: 150vh } ubc-app::part(footer) { display: none } ubc-app { --ubc-space-6: 0px }',
        )
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
      } else await adjust(page, '')
      await press(page)
      await settle(page)
      const at = await where(page)
      expect(at.card.left, `${width}`).toBeGreaterThanOrEqual(8)
      expect(at.card.right).toBeLessThanOrEqual(at.width - 8)
      expect(at.card.top).toBeGreaterThanOrEqual(0)
      expect(at.card.bottom).toBeLessThanOrEqual(at.height)
      expect(at.card.top >= at.mark.bottom || at.card.bottom <= at.mark.top).toBe(true)
      if (width < 480) expect(at.card.width).toBeGreaterThanOrEqual(at.width - 25)
      expect(await sideways(page)).toBe(0)
      await page.keyboard.press('Escape')
    }
  }
})

test('the card stays at its mark when the page scrolls or the text above grows', async ({ page }) => {
  await blank(page, 1000, 700)
  await give(page, { text: `a[^week3]\n\n${'More.\n\n'.repeat(60)}`, sources: [known] })
  await press(page)
  await settle(page)
  const gap = async () => {
    const { mark, card } = await where(page)
    return Math.round(card.top - mark.bottom)
  }
  const before = await gap()
  await page.evaluate(() => scrollBy(0, 60))
  await settle(page)
  expect(await gap()).toBe(before)
  await page.evaluate(() => {
    document.querySelector('ubc-prose')!.before(Object.assign(document.createElement('p'), { textContent: 'New.' }))
  })
  await settle(page)
  expect(await gap()).toBe(before)
})

test('forced colours: the mark and the card have an edge', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, notes)
  await press(page)
  for (const part of ['mark', 'card']) {
    const [width, line, color, back] = await page.locator(`ubc-cite >> nth=0 >> [part="${part}"]`).evaluate((el) => {
      const style = getComputedStyle(el)
      return [
        style.borderTopWidth,
        style.borderTopStyle,
        style.borderTopColor,
        getComputedStyle(document.body).backgroundColor,
      ]
    })
    expect(parseFloat(width!), part).toBeGreaterThanOrEqual(1)
    expect(line).toBe('solid')
    expect(color).not.toBe(back)
    expect(color).not.toMatch(/^rgba\(.*, 0\)$/)
  }
})

test('200% text: the card fits and scrolls inside, and the Close button stays', async ({ page }) => {
  for (const width of [1280, 390, 320]) {
    await blank(page, width, 640)
    await adjust(page, ':root { font-size: 200% }')
    await give(page, { ...long, noList: true })
    await press(page)
    await settle(page)
    const at = await where(page)
    expect(at.card.left).toBeGreaterThanOrEqual(0)
    expect(at.card.right).toBeLessThanOrEqual(at.width)
    expect(at.card.height).toBeLessThanOrEqual(at.height)
    const [across, down] = await card(page).evaluate((el) => [
      el.scrollWidth - el.clientWidth,
      el.scrollHeight - el.clientHeight,
    ])
    expect(across).toBe(0)
    expect(down).toBeGreaterThan(0)
    await card(page).evaluate((el) => el.scrollTo(0, el.scrollHeight))
    const close = (await card(page).getByRole('button', { name: 'Close' }).boundingBox())!
    expect(close.y).toBeGreaterThanOrEqual(at.card.top - 1)
    expect(close.height).toBeGreaterThanOrEqual(44)
    expect(await axe(page)).toEqual([])
  }
})

test('the words of a mark are readable and its edge is 3 to 1, in light, in dark and in a band', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await visit(page, notes)
    for (const isBand of [false, true]) {
      if (isBand) {
        await adjust(page, ':root { --ubc-band-background: #002145; --ubc-band-text: #fff }')
        await page.evaluate(() => {
          const band = document.createElement('section')
          band.dataset.ubcBand = ''
          band.append(document.querySelector('ubc-prose')!, document.querySelector('ubc-sources')!)
          document.querySelector('ubc-app')!.append(band)
        })
        await settle(page)
      }
      const back = await page.evaluate(
        (isBand) => getComputedStyle(document.querySelector(isBand ? 'ubc-prose' : 'body')!).backgroundColor,
        isBand,
      )
      const [color, edge] = await mark(page).evaluate((el) => {
        const style = getComputedStyle(el)
        return [style.color, /^(\w+\([^)]*\))/.exec(style.boxShadow)![1]!]
      })
      expect(contrast(color!, back), 'words').toBeGreaterThanOrEqual(4.5)
      expect(contrast(edge!, back), 'edge').toBeGreaterThanOrEqual(3)
      await press(page)
      await settle(page)
      const [words, paper, open, openBack] = await card(page).evaluate((el) => {
        const mark = getComputedStyle(el.parentNode!.querySelector('[part="mark"]')!)
        return [
          getComputedStyle(el.querySelector('.ubc-trust')!).color,
          getComputedStyle(el).backgroundColor,
          mark.color,
          mark.backgroundColor,
        ]
      })
      expect(contrast(words!, paper!)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(open!, openBack!)).toBeGreaterThanOrEqual(4.5)
      expect(await axe(page)).toEqual([])
      await page.keyboard.press('Escape')
    }
  }
})

test('the named values change the words and the edge of a mark', async ({ page }) => {
  await visit(page, notes)
  await adjust(page, ':root { --ubc-cite-text: rgb(1, 2, 3); --ubc-cite-edge: rgb(4, 5, 6) }')
  expect(
    await mark(page).evaluate((el) => {
      const { color, boxShadow } = getComputedStyle(el)
      return [color, boxShadow.includes('rgb(4, 5, 6)')]
    }),
  ).toEqual(['rgb(1, 2, 3)', true])
})

test('right to left: the card starts at the right side of its mark, and our English sentence keeps its full stop at its end', async ({
  page,
}) => {
  await blank(page)
  await give(page, {
    text: 'الثلج يعكس الضوء.[^s1]',
    sources: [
      {
        id: 's1',
        title: 'ملاحظات الأسبوع الثالث',
        by: 'د. ليلى',
        known: true,
        places: [{ page: '١٤', quote: 'الثلج يعكس معظم الضوء.', checked: true }],
      },
    ],
  })
  await press(page)
  await settle(page)
  const at = await where(page)
  expect(Math.abs(at.card.right - at.mark.right)).toBeLessThanOrEqual(3)
  const [first, last] = await card(page)
    .locator('.ubc-trust')
    .evaluate((el) => {
      const text = el.firstChild as Text
      return [0, text.length - 1].map((at) => {
        const range = document.createRange()
        range.setStart(text, at)
        range.setEnd(text, at + 1)
        const { left, top } = range.getBoundingClientRect()
        return { left, top }
      })
    })
  expect(last!.left > first!.left || last!.top > first!.top).toBe(true)
  const beforeStop = await card(page)
    .locator('.ubc-trust')
    .evaluate((el) => {
      const text = el.firstChild as Text
      const range = document.createRange()
      const left = (at: number) => {
        range.setStart(text, at)
        range.setEnd(text, at + 1)
        return range.getBoundingClientRect().left
      }
      return left(text.length - 1) > left(text.length - 2)
    })
  expect(beforeStop).toBe(true)
  await expect(card(page).locator('blockquote')).toHaveAttribute('dir', 'rtl')
  // In an Arabic page, all lines stand at the right side, in the card and in the list.
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl'
  })
  await settle(page)
  for (const box of [card(page), page.locator('ubc-sources li')]) {
    const [side, ends] = await box.first().evaluate((el) => {
      const right = (node: Element) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return Math.round(range.getBoundingClientRect().right)
      }
      return [
        right(el.querySelector('p[dir]')!),
        [...el.querySelectorAll('.ubc-trust, p:has(> span):not([dir])')].map(right),
      ]
    })
    expect(ends).toHaveLength(3)
    for (const end of ends) expect(Math.abs(end - side)).toBeLessThanOrEqual(2)
  }
})

test('a heading, a bold line and small words around a mark do not change its card', async ({ page }) => {
  await blank(page)
  await adjust(
    page,
    'ubc-prose h3 { text-indent: 3em; word-spacing: 1em; letter-spacing: 0.5em; text-align: center; white-space: nowrap; text-transform: uppercase; font: italic 900 3rem/3 serif }',
  )
  await give(page, { text: '### A[^week3]\n\nb[^week3]', sources: [known] })
  const look = async (n: number) => {
    await press(page, n)
    const found = await card(page)
      .locator('.ubc-trust')
      .evaluate((el) => {
        const s = getComputedStyle(el)
        return [
          s.fontSize,
          s.fontFamily,
          s.fontStyle,
          s.lineHeight,
          s.textAlign,
          s.whiteSpace,
          s.textTransform,
          s.letterSpacing,
          s.wordSpacing,
          s.textIndent,
        ]
      })
    await page.keyboard.press('Escape')
    return found
  }
  expect(await look(0)).toEqual(await look(1))
})

test('paper has the numbers and the list, and no open card', async ({ page }) => {
  await visit(page, notes)
  await press(page)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('ubc-cite [part="card"]').first()).toBeHidden()
  await expect(mark(page)).toBeVisible()
})

test('a card asks the network for nothing, and the policy stops nothing', async ({ page }) => {
  await visit(page, notes)
  const said = listen(page)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  for (const n of [0, 2, 3, 5]) {
    await press(page, n)
    await expect(card(page)).toBeVisible()
  }
  expect([asked, said]).toEqual([[], []])
})

test('a title that is HTML is words', async ({ page }) => {
  await blank(page)
  const title = '<img src=x onerror=alert(1)>'
  await give(page, { text: 'a[^s1]', sources: [{ id: 's1', title }] })
  await expect(mark(page)).toHaveAttribute('aria-label', `1, source: “${title}”`)
  await press(page)
  await expect(card(page)).toContainText(title)
  await expect(card(page).locator('img')).toHaveCount(0)
})

test('the most marks that a text can have do not stop the page', async ({ page }) => {
  test.setTimeout(60_000)
  await blank(page)
  const ms = await page.evaluate(async () => {
    const prose = document.createElement('ubc-prose')
    prose.sources = Array.from({ length: 600 }, (_, n) => ({
      id: `s${n}`,
      title: `Source ${n} with a title`,
      known: true,
      places: [{ page: '1', quote: 'Some words of it.' }],
    }))
    prose.text = Array.from({ length: 600 }, (_, n) => `word[^s${n}]`).join(' ')
    document.querySelector('ubc-app')!.replaceChildren(prose, document.createElement('ubc-sources'))
    let longest = 0
    let last = performance.now()
    for (let i = 0; i < 12; i++) {
      await new Promise((done) => requestAnimationFrame(done))
      longest = Math.max(longest, performance.now() - last)
      last = performance.now()
    }
    return longest
  })
  expect(ms).toBeLessThan(1500)
  const count = await page.locator('ubc-cite').count()
  expect(count).toBeGreaterThan(400)
  await expect(mark(page, count - 1)).toHaveCount(1)
})

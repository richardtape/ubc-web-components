import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { adjust, contrast, expectFitted, pageScroll, settle, spacing, visit, windows, words } from './look.ts'
import { open } from './open.ts'
import { declared } from './values.ts'

type Row = { label: string; count: number }
type Chart = HTMLElement & { rows: Row[]; shadowRoot: ShadowRoot }

const bare = 'tests/chart/index.html'
const projector = 'examples/stage/light.html'
const dark = 'examples/stage/dark.html'
const lineBelow = 'examples/chart/line-below.html'
const root = new URL('../', import.meta.url)

const gases: Row[] = [
  { label: 'Water vapour', count: 5 },
  { label: 'Carbon dioxide', count: 3 },
  { label: 'Methane', count: 1 },
  { label: 'Ozone', count: 1 },
  { label: 'Nitrogen', count: 0 },
]

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
})

const chart = (page: Page) => page.locator('ubc-chart')

/** Gives the chart its data, as an app does, and waits for the drawing. */
const give = async (page: Page, rows: unknown, attributes: Record<string, string> = {}) => {
  await chart(page).evaluate(
    (el, [rows, attributes]) => {
      for (const [name, value] of Object.entries(attributes as Record<string, string>)) el.setAttribute(name, value)
      ;(el as Chart).rows = rows as Row[]
    },
    [rows, attributes] as const,
  )
  await settle(page)
}

const table = (rows: Row[], extra = '') =>
  `<table>${extra}${rows.map(({ label, count }) => `<tr><th scope="row">${label}</th><td>${count}</td></tr>`).join('')}</table>`

/** Puts HTML inside the chart, as a server does. */
const write = async (page: Page, html: string) => {
  await chart(page).evaluate((el, html) => {
    el.innerHTML = html
  }, html)
  await settle(page)
}

/** What each row shows: its words, its number, and how much of its track the bar fills when it stops moving. */
const drawn = (page: Page) =>
  page.locator('ubc-chart li').evaluateAll((rows) =>
    rows.map((row) => {
      const bar = row.querySelector('[part="bar"]')!
      for (const each of bar.getAnimations()) each.finish()
      const share = bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width
      return [
        row.querySelector('[part="label"]')!.textContent,
        row.querySelector('[part="count"]')!.textContent,
        Math.round(share * 100),
      ]
    }),
  )

const gasesDrawn = [
  ['Water vapour', '5', 50],
  ['Carbon dioxide', '3', 30],
  ['Methane', '1', 10],
  ['Ozone', '1', 10],
  ['Nitrogen', '0', 0],
]

test.describe('its data', () => {
  test('rows and a table draw the same chart', async ({ page }) => {
    await visit(page, bare)
    const look = () => chart(page).evaluate((el) => (el as Chart).shadowRoot.querySelector('ul')!.innerHTML)
    await write(page, table(gases, '<thead><tr><th>Gas</th><th>Answers</th></tr></thead>'))
    expect(await drawn(page)).toEqual(gasesDrawn)
    await expect(page.locator('ubc-chart table')).toBeHidden()
    const fromTable = await look()
    await visit(page, bare)
    await give(page, gases)
    expect(await drawn(page)).toEqual(gasesDrawn)
    expect(await look()).toBe(fromTable)
    expect(await chart(page).evaluate((el) => (el as Chart).rows)).toEqual(gases)
    expect(said).toEqual([])
  })

  test('a table keeps out what is not a row of data: its head, its foot, and a hidden row', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      `<table><caption>Gases by  answers</caption>
      <tr><th scope="col">Gas</th><th scope="col">Answers</th></tr>
      <tr><td> Water
        vapour </td><td> 12,345 </td></tr>
      <tr hidden><td>Rude words</td><td>9</td></tr>
      <tr><td>Ozone</td><td>12345.5</td></tr>
      <tfoot><tr><td>All</td><td>24,690.5</td></tr></tfoot></table>`,
    )
    expect(await drawn(page)).toEqual([
      ['Water vapour', '12,345', 50],
      ['Ozone', '12,345.5', 50],
    ])
    // The caption stays: a person sees it, and it names the list.
    await expect(page.getByRole('list', { name: 'Gases by answers' })).toBeVisible()
    await expect(page.locator('ubc-chart [part="caption"]')).toBeVisible()
    expect(said).toEqual([])
  })

  test('no rows, and all zeros, each say that there are no answers yet', async ({ page }) => {
    await visit(page, bare)
    const none = page.locator('ubc-chart [part="none"]:visible')
    await expect(none).toHaveText('No answers yet')
    await give(page, [])
    await expect(none).toHaveText('No answers yet')
    await expect(page.getByRole('list')).toHaveCount(0)
    await give(
      page,
      gases.map((row) => ({ ...row, count: 0 })),
      { unit: 'votes', total: '24' },
    )
    await expect(none).toHaveText('No votes yet')
    expect(await drawn(page)).toEqual(gases.map(({ label }) => [label, '0', 0])) // a person sees what the answers can be
    await give(page, gases)
    await expect(none).toHaveCount(0)
    await visit(page, bare)
    await write(page, '<table></table>')
    await expect(none).toHaveText('No answers yet')
    expect(said).toEqual([])
  })

  test('a bar is its share of the total, or of the sum', async ({ page }) => {
    await visit(page, bare)
    await give(page, gases, { total: '20' })
    expect((await drawn(page)).map((row) => row[2])).toEqual([25, 15, 5, 5, 0])
    await chart(page).evaluate((el) => el.removeAttribute('total'))
    await settle(page)
    expect((await drawn(page)).map((row) => row[2])).toEqual([50, 30, 10, 10, 0])
    expect(said).toEqual([])
  })

  test('a count above the total draws a full bar, and warns once', async ({ page }) => {
    await visit(page, bare)
    await give(page, gases, { total: '4' })
    expect((await drawn(page)).map((row) => row[2])).toEqual([100, 75, 25, 25, 0])
    await give(page, [{ label: 'Methane', count: 9 }], { total: '3' })
    await give(page, gases, { total: '0' })
    expect((await drawn(page)).map((row) => row[2])).toEqual([100, 100, 100, 100, 0])
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('total')
  })

  for (const total of ['many', '-3', '', 'Infinity'])
    test(`a total of "${total}" warns, and the sum is used`, async ({ page }) => {
      await visit(page, bare)
      await give(page, gases, { total })
      expect(await drawn(page)).toEqual(gasesDrawn)
      expect(said).toHaveLength(1)
      expect(said[0]).toContain('total')
    })

  test('rows of the wrong shape warn, and the last good chart stays', async ({ page }) => {
    await visit(page, bare)
    await give(page, gases)
    const wrong = await chart(page).evaluate(async (el) => {
      const values = [
        null,
        undefined,
        'words',
        { label: 'a', count: 1 },
        [null],
        [['a', 1]],
        [{ label: 'a' }],
        [{ count: 1 }],
        [{ label: true, count: 1 }],
        [{ label: NaN, count: 1 }],
        [{ label: ['a'], count: 1 }],
        [{ label: 'a', count: true }],
        [{ label: 'a', count: null }],
        [{ label: 'a', count: 3n }],
        [{ label: 'a', count: ['3'] }],
        [{ label: 'a', count: new Date(3) }],
        ...[
          '',
          ' 3',
          '3 ',
          '3\n',
          '3.5',
          '3.5 kg',
          '1,250',
          '1e3',
          '-1',
          '+1',
          '0x3',
          '٣',
          'three',
          '9'.repeat(400),
        ].map((count) => [{ label: 'a', count }]),
        [{ label: 'a', count: -1 }],
        [{ label: 'a', count: NaN }],
        [{ label: 'a', count: Infinity }],
        [{ label: 'a', count: 1 }, { label: 'b' }],
      ]
      for (const value of values) (el as Chart).rows = value as Row[]
      return (el as Chart).rows
    })
    await settle(page)
    expect(wrong).toEqual(gases)
    expect(await drawn(page)).toEqual(gasesDrawn)
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('rows must be a list of { label: string, count: number }')
  })

  test('a label that is a number or null, as a database gives it, is text', async ({ page }) => {
    await visit(page, bare)
    await give(page, [
      { label: 2026, count: 5 },
      { label: null, count: 3 },
      { label: 0, count: 1 },
      { label: '', count: 1 },
    ])
    expect((await drawn(page)).map(([label]) => label)).toEqual(['2026', '(no label)', '0', '(no label)'])
    expect(await chart(page).evaluate((el) => (el as Chart).rows.map(({ label }) => label))).toEqual([
      '2026',
      '',
      '0',
      '',
    ])
    expect(said).toEqual([])
  })

  test('the warning names the first wrong row and what is wrong in it', async ({ page }) => {
    for (const [bad, words] of [
      [{ label: 'Ozone', count: '1,250' }, 'Row 3 has the count "1,250".'],
      [{ count: 1 }, 'Row 3 has the label undefined.'],
      [null, 'Row 3 is null.'],
      [{ label: 'Ozone', count: NaN }, 'Row 3 has the count NaN.'],
      [{ label: 'Ozone', count: 'x'.repeat(500) }, `Row 3 has the count "${'x'.repeat(79)}…`],
    ] as const) {
      said = []
      await visit(page, bare)
      await give(page, [...gases.slice(0, 2), bad, null])
      await give(page, [null, bad]) // live data can have a new wrong row each second
      expect(said).toHaveLength(1)
      expect(said[0]).toContain(words)
    }
  })

  test('on paper the bars stay, also when the browser leaves out backgrounds', async ({ page }) => {
    await visit(page, projector)
    await page.emulateMedia({ media: 'print' })
    for (const part of ['track', 'bar'])
      expect(
        await page
          .locator(`ubc-chart [part="${part}"]`)
          .first()
          .evaluate((el) => getComputedStyle(el).printColorAdjust),
        part,
      ).toBe('exact')
  })

  test('a count that is text with only digits, as Postgres gives it, is a number', async ({ page }) => {
    await visit(page, bare)
    await give(
      page,
      [
        { label: 'Postgres', count: '1250' },
        { label: 'SQLite', count: 1250 },
        { label: 'Zero', count: '0' },
        { label: 'Zeros', count: '000' },
      ],
      { total: '2500' },
    )
    expect(await drawn(page)).toEqual([
      ['Postgres', '1,250', 50],
      ['SQLite', '1,250', 50],
      ['Zero', '0', 0],
      ['Zeros', '0', 0],
    ])
    expect(await chart(page).evaluate((el) => (el as Chart).rows.map(({ count }) => count))).toEqual([1250, 1250, 0, 0])
    await chart(page).evaluate((el) => el.removeAttribute('total'))
    await settle(page)
    expect(
      (await drawn(page)).map((row) => row[2]),
      'the sum is of numbers',
    ).toEqual([50, 50, 0, 0])
    expect(said).toEqual([])
  })

  test('a table that it cannot read warns, and hides nothing', async ({ page }) => {
    for (const html of [
      '<table><tr><td>Water vapour</td><td>many</td></tr></table>',
      '<table><tr><td>Water vapour</td></tr></table>',
      '<table><tr><td>Water vapour</td><td>-5</td></tr></table>',
      '<table><tr><td>Water vapour</td><td>1,5</td></tr></table>',
    ]) {
      said = []
      await visit(page, bare)
      await write(page, html) // there is no good chart, so the table itself shows
      await expect(page.locator('ubc-chart table')).toBeVisible()
      await expect(page.locator('ubc-chart [part]:visible')).toHaveCount(0)
      await write(page, table(gases))
      await expect(page.locator('ubc-chart table')).toBeHidden()
      await write(page, html) // now there is one
      await expect(page.locator('ubc-chart table')).toBeHidden()
      expect(await drawn(page)).toEqual(gasesDrawn)
      expect(said).toHaveLength(1)
      expect(said[0]).toContain('cannot read its table')
    }
  })

  test('a change to the rows that it gives back does not change the chart', async ({ page }) => {
    await visit(page, bare)
    await give(page, gases)
    await chart(page).evaluate((el) => {
      const { rows } = el as Chart
      rows[0]!.count = -7
      rows.pop()
      el.setAttribute('unit', 'votes')
    })
    await settle(page)
    expect(await drawn(page)).toEqual(gasesDrawn)
    expect(await chart(page).evaluate((el) => (el as Chart).rows)).toEqual(gases)
  })

  test('what the page hides in a table is not drawn, and a hidden chart still reads its table', async ({ page }) => {
    await visit(page, bare)
    await chart(page).evaluate((el) => {
      ;(el as Chart).hidden = true
    })
    await write(
      page,
      `<table>
      <tbody><tr><td>Water<br>vapour <span hidden>(right)</span></td><td>3<span hidden>4</span></td></tr><tr><td hidden>id-7</td><td>Ozone</td><td>1</td></tr></tbody>
      <tbody hidden><tr><td>Rude words</td><td>9</td></tr></tbody></table>`,
    )
    await chart(page).evaluate((el) => {
      ;(el as Chart).hidden = false
    })
    expect(await drawn(page)).toEqual([
      ['Water vapour', '3', 75],
      ['Ozone', '1', 25],
    ])
    await page
      .locator('ubc-chart tbody')
      .last()
      .evaluate((el) => {
        ;(el as HTMLElement).hidden = false
      })
    await settle(page)
    expect((await drawn(page)).map(([label]) => label)).toEqual(['Water vapour', 'Ozone', 'Rude words'])
    expect(said).toEqual([])
  })

  test('a number in a table is read only when it can mean one number', async ({ page }) => {
    await visit(page, bare)
    const read = async (words: string) => {
      await visit(page, bare)
      await write(page, `<table><tr><td>Ozone</td><td>${words}</td></tr></table>`)
      return chart(page).evaluate((el) => (el as Chart).rows[0]?.count)
    }
    for (const [words, count] of [
      ['0', 0],
      ['007', 7],
      ['0.125', 0.125],
      ['125', 125],
      ['1,234', 1234],
      ['12 345,678', undefined],
      ['12,345,678.5', 12345678.5],
      ['0,125', undefined],
      ['0 125', undefined],
      ['012,345', undefined],
      ['1,5', undefined],
      ['', undefined],
      ['70<sup>1</sup>', undefined],
      ['<b>70</b><sup><a href="#n">1</a></sup>', undefined],
      ['<div>8</div><div>5</div>', undefined],
      ['8<br>500', undefined],
      ['<div><b>85</b></div>', 85],
    ] as const)
      expect(await read(words), words).toBe(count)
  })

  test('a label with a lowered part or with two lines reads as a person reads it', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      '<table><tr><td>CO<sub>2</sub></td><td>3</td></tr><tr><td><div>Water</div><div>vapour</div></td><td>1</td></tr></table>',
    )
    expect((await drawn(page)).map(([label]) => label)).toEqual(['CO2', 'Water vapour'])
    expect(said).toEqual([])
  })

  test('rows that the app changes later do not change the chart until the app sets them again', async ({ page }) => {
    await visit(page, bare)
    await chart(page).evaluate((el) => {
      const rows = [
        { label: 'a', count: 1 },
        { label: 'b', count: 1 },
      ]
      ;(el as Chart).rows = rows
      Object.assign(window, { rows })
    })
    await settle(page)
    await chart(page).evaluate((el) => {
      const { rows } = window as unknown as { rows: Row[] }
      rows[0]!.count = -5
      el.setAttribute('unit', 'votes')
    })
    await settle(page)
    expect(await drawn(page)).toEqual([
      ['a', '1', 50],
      ['b', '1', 50],
    ])
    await chart(page).evaluate((el) => {
      const { rows } = window as unknown as { rows: Row[] }
      rows[0]!.count = 3
      ;(el as Chart).rows = rows
    })
    await settle(page)
    expect(await drawn(page)).toEqual([
      ['a', '3', 75],
      ['b', '1', 25],
    ])
  })
})

test.describe('data that arrives often', () => {
  test('before the script loads, the last rows are the ones it draws', async ({ page }) => {
    await page.addInitScript(() => {
      new MutationObserver((_, watcher) => {
        const el = document.querySelector('ubc-chart') as Chart | null
        if (!el) return
        watcher.disconnect()
        for (let count = 1; count <= 20; count++)
          el.rows = [
            { label: 'Water vapour', count },
            { label: 'Ozone', count: 20 },
          ]
      }).observe(document, { childList: true, subtree: true })
    })
    await visit(page, projector)
    expect(await drawn(page)).toEqual([
      ['Water vapour', '20', 50],
      ['Ozone', '20', 50],
    ])
    expect(said).toEqual([])
  })

  for (const way of ['rows', 'a table that changes in place'])
    test(`${way}: many changes in a frame draw once, and every frame shows whole data`, async ({ page }) => {
      await visit(page, projector)
      const seen = await chart(page).evaluate(async (el, way) => {
        const list = (el as Chart).shadowRoot.querySelector('ul')!
        const number = () => list.querySelector('[part="count"]')!
        let writes = 0
        new MutationObserver((records) => {
          writes += records.filter(({ target }) => target === number() || target.parentElement === number()).length
        }).observe(list, { subtree: true, childList: true, characterData: true })
        const cell = el.querySelector('td')!
        const wrong: string[] = []
        for (let frame = 1; frame <= 20; frame++) {
          for (let i = 0; i < 5; i++) {
            const count = frame * 10 + i
            if (way === 'rows')
              (el as Chart).rows = [
                { label: 'Water vapour', count },
                { label: 'Ozone', count: 1 },
              ]
            else cell.textContent = String(count)
          }
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
          if (number().textContent !== String(frame * 10 + 4)) wrong.push(`${frame}: ${number().textContent}`)
          if (!list.checkVisibility() || list.getBoundingClientRect().height < 100) wrong.push(`${frame}: no list`)
        }
        return { writes, wrong }
      }, way)
      expect(seen).toEqual({ writes: 20, wrong: [] })
    })

  test('a new count keeps the same elements, the scroll position and the selected words', async ({ page }) => {
    await visit(page, 'examples/chart/long-answers.html', 390, 500)
    const result = await chart(page).evaluate(async (el) => {
      const list = (el as Chart).shadowRoot.querySelector('ul')!
      const before = [...list.children]
      const label = before[5]!.querySelector('[part="label"]')!
      scrollTo(0, 500)
      const at = scrollY
      const words = document.createTreeWalker(label, NodeFilter.SHOW_TEXT).nextNode()!
      getSelection()!.setBaseAndExtent(words, 2, words, 9)
      const selected = getSelection()!.toString()
      // One row changes its count, one row goes in at the end, and one goes away.
      const cells = el.querySelectorAll('td')
      cells[5]!.textContent = '13'
      cells[0]!.textContent = '20'
      el.querySelector('table')!.rows[11]!.remove()
      el.querySelector('table')!.insertRow().innerHTML = '<th>One more step</th><td>1</td>'
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const after = [...list.children]
      return {
        at,
        moved: scrollY - at,
        selected,
        still: getSelection()!.toString(),
        same: before.slice(0, 11).every((row, i) => row === after[i]),
        last: after[11]!.textContent,
      }
    })
    expect(result.at).toBeGreaterThan(300)
    expect(result.selected.length).toBeGreaterThan(3)
    expect(result).toMatchObject({ moved: 0, still: result.selected, same: true, last: 'One more step1 of 31' })
  })
})

test.describe('movement', () => {
  /** The bar of a row: its width as a share of the track now, and its animation. */
  const bar = (page: Page, label: string) =>
    page.locator('ubc-chart li').filter({ hasText: label }).locator('[part="bar"]')
  const share = (page: Page, label: string) =>
    bar(page, label).evaluate((el) =>
      Math.round((el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width) * 100),
    )
  /** Stops the bars at a time after the start of their movement. So the test does not depend on the speed of the computer. */
  const holdAt = (page: Page, time: number) =>
    page.locator('ubc-chart [part="bar"]').evaluateAll(
      (bars, time) =>
        bars
          .flatMap((el) => el.getAnimations())
          .map((each) => {
            each.pause()
            each.currentTime = time
            return each.effect!.getTiming().duration
          }),
      time,
    )
  /** Sets the rows and holds the movement in the same frame that starts it. */
  const giveAndHold = async (page: Page, rows: Row[], time: number) => {
    const lengths = await chart(page).evaluate(
      async (el, [rows, time]) => {
        ;(el as Chart).rows = rows
        await new Promise(requestAnimationFrame)
        return [...(el as Chart).shadowRoot.querySelectorAll('[part="bar"]')]
          .flatMap((bar) => bar.getAnimations())
          .map((each) => {
            each.pause()
            each.currentTime = time
            return each.effect!.getTiming().duration
          })
      },
      [rows, time] as const,
    )
    return lengths
  }
  const two = (first: number, second: number): Row[] => [
    { label: 'Water', count: first },
    { label: 'Ozone', count: second },
  ]

  test('the first drawing does not move, and a new count moves in 200 ms', async ({ page }) => {
    await visit(page, bare)
    expect(await giveAndHold(page, two(50, 50), 0)).toEqual([])
    expect(await giveAndHold(page, two(20, 80), 0)).toEqual([200, 200])
    expect(await share(page, 'Water')).toBe(50)
    await holdAt(page, 100)
    const middle = await share(page, 'Water')
    expect(middle).toBeLessThan(50)
    expect(middle).toBeGreaterThan(20)
    await holdAt(page, 200)
    expect(await share(page, 'Water')).toBe(20)
    expect(await giveAndHold(page, two(20, 80), 0), 'the same data does not move').toEqual([])
  })

  test('data that arrives while a bar moves starts from where the bar is', async ({ page }) => {
    await visit(page, bare)
    await give(page, two(50, 50))
    await giveAndHold(page, two(0, 100), 100)
    const middle = await share(page, 'Water')
    expect(middle).toBeLessThan(45)
    await giveAndHold(page, two(90, 10), 0)
    expect(await share(page, 'Water')).toBe(middle)
  })

  test('a bar whose row changes its place moves from where it is too', async ({ page }) => {
    await visit(page, bare)
    await give(page, two(60, 40))
    for (const rows of [
      [
        { label: 'Ozone', count: 70 },
        { label: 'Water', count: 30 },
      ],
      [
        { label: 'Water', count: 80 },
        { label: 'Ozone', count: 20 },
      ],
    ]) {
      const before = [await share(page, 'Water'), await share(page, 'Ozone')]
      expect(await giveAndHold(page, rows, 0)).toEqual([200, 200])
      expect([await share(page, 'Water'), await share(page, 'Ozone')]).toEqual(before)
      await holdAt(page, 200)
    }
  })

  test('nothing moves for a person who asks for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await visit(page, bare)
    await give(page, two(50, 50))
    expect(await giveAndHold(page, two(10, 90), 0)).toEqual([])
    expect(await share(page, 'Water')).toBe(10)
  })
})

test.describe('what a screen reader gets', () => {
  test('a list with each label and its number', async ({ page }) => {
    await visit(page, projector)
    await expect(chart(page)).toMatchAriaSnapshot(`
      - list:
        - listitem: Water vapour 5
        - listitem: Carbon dioxide 3
        - listitem: Methane 1
        - listitem: Ozone 1
        - listitem: Nitrogen 0
      - status
    `)
    // A sighted person sees how full the bar is. This says it in words.
    await chart(page).evaluate((el) => el.setAttribute('total', '1200'))
    await settle(page)
    await expect(chart(page)).toMatchAriaSnapshot(`
      - list:
        - listitem: Water vapour 5 of 1,200
        - listitem: Carbon dioxide 3 of 1,200
        - listitem: Methane 1 of 1,200
        - listitem: Ozone 1 of 1,200
        - listitem: Nitrogen 0 of 1,200
      - status
    `)
    await expect(page.locator('ubc-chart [part="count"]').first()).toHaveText('5')
    await chart(page).evaluate((el) => el.setAttribute('total', 'many'))
    await settle(page)
    await expect(page.locator('ubc-chart li').first()).toHaveText(/5$/)
  })

  /** Starts a clock that only the test moves, and records what the live region says and when. */
  const start = async (page: Page) => {
    await visit(page, bare)
    await page.clock.install({ time: 0 })
    await page.clock.pauseAt(1000)
    await page.evaluate(() => {
      const status = document.querySelector('ubc-chart')!.shadowRoot!.querySelector('[role="status"]')!
      const heard: [number, string][] = []
      new MutationObserver(() => heard.push([Date.now() - 1000, status.textContent!])).observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      })
      Object.assign(window, { heard })
    })
    return async () => await page.evaluate(() => (window as unknown as { heard: [number, string][] }).heard)
  }
  const set = (page: Page, rows: Row[]) =>
    chart(page).evaluate((el, rows) => {
      ;(el as Chart).rows = rows
    }, rows)

  test('it says nothing on first load, then the latest at most every 5 seconds, and it always ends with the latest', async ({
    page,
  }) => {
    const heard = await start(page)
    await set(page, gases)
    await page.clock.runFor(20_000)
    expect(await heard()).toEqual([])

    // Twenty times a second for 12 seconds.
    for (let i = 1; i <= 240; i++) {
      await set(page, [
        { label: 'Water vapour', count: 5 + i },
        { label: 'Ozone', count: 1 },
      ])
      await page.clock.runFor(50)
    }
    await page.clock.runFor(20_000)
    const all = await heard()
    expect(all.length).toBe(4)
    expect(all[0]![0]).toBeLessThan(20_100)
    for (const [i, [time]] of all.slice(1).entries()) expect(time - all[i]![0]).toBeGreaterThanOrEqual(5000)
    expect(all.at(-1)![1]).toBe('Answers: 246. Water vapour is first with 245.')
  })

  test('data that comes back to what it said last is not said again', async ({ page }) => {
    const heard = await start(page)
    await set(page, gases)
    await page.clock.runFor(100)
    const more = [{ label: 'Water vapour', count: 6 }, ...gases.slice(1)]
    for (const rows of [more, gases, more]) {
      await set(page, rows)
      await page.clock.runFor(100)
    }
    await page.clock.runFor(20_000)
    expect((await heard()).map(([, words]) => words)).toEqual(['Answers: 11. Water vapour is first with 6.'])
  })

  test('a chart that leaves the page in a quiet time and comes back draws the new data, and says it once', async ({
    page,
  }) => {
    const heard = await start(page)
    await set(page, gases)
    await page.clock.runFor(100)
    await set(page, [{ label: 'Ozone', count: 11 }])
    await page.clock.runFor(1000)
    await chart(page).evaluate((el) => {
      const parent = el.parentElement!
      el.remove()
      ;(el as Chart).rows = [{ label: 'Methane', count: 12 }]
      Object.assign(window, { back: () => parent.append(el) })
    })
    await page.clock.runFor(1000)
    await page.evaluate(() => {
      ;(window as unknown as { back: () => void }).back()
    })
    await page.clock.runFor(100)
    expect(await drawn(page)).toEqual([['Methane', '12', 100]])
    await page.clock.runFor(20_000)
    const all = await heard()
    expect(all.map(([, words]) => words)).toEqual([
      'Answers: 11. Ozone is first with 11.',
      'Answers: 12. Methane is first with 12.',
    ])
    expect(all[1]![0] - all[0]![0]).toBeGreaterThanOrEqual(5000)
  })

  test('it says when there is a tie, when the answers are gone, and uses the unit', async ({ page }) => {
    const heard = await start(page)
    await chart(page).evaluate((el) => el.setAttribute('unit', 'votes'))
    await set(page, gases)
    await page.clock.runFor(100)
    const cases: [Row[], string][] = [
      [
        [
          { label: 'A', count: 2 },
          { label: 'B', count: 2 },
          { label: 'C', count: 1 },
        ],
        'Votes: 5. A and B tie for first with 2 each.',
      ],
      [
        [
          { label: 'A', count: 2 },
          { label: 'B', count: 2 },
          { label: 'C', count: 2 },
        ],
        'Votes: 6. A, B and C tie for first with 2 each.',
      ],
      [['A', 'B', 'C', 'D'].map((label) => ({ label, count: 1200 })), 'Votes: 4,800. 4 tie for first with 1,200 each.'],
      [[{ label: 'A', count: 0 }], 'No votes yet'],
      [[{ label: '', count: 1 }], 'Votes: 1. (no label) is first with 1.'],
      [[{ label: 'w'.repeat(2000), count: 1 }], `Votes: 1. ${'w'.repeat(80)}… is first with 1.`],
    ]
    for (const [rows, words] of cases) {
      await set(page, rows)
      await page.clock.runFor(6000)
      expect((await heard()).at(-1)![1]).toBe(words)
    }
  })

  test('in a background tab it waits, and says the latest when the tab is seen', async ({ page }) => {
    const heard = await start(page)
    const hide = (isHidden: boolean) =>
      page.evaluate((isHidden) => {
        Object.defineProperty(document, 'hidden', { value: isHidden, configurable: true })
        document.dispatchEvent(new Event('visibilitychange'))
      }, isHidden)
    await set(page, gases)
    await page.clock.runFor(100)
    await hide(true)
    for (const count of [11, 12]) {
      await set(page, [{ label: 'Ozone', count }])
      await page.clock.runFor(10_000)
    }
    expect(await drawn(page)).toEqual([['Ozone', '12', 100]])
    expect(await heard()).toEqual([])
    await hide(false)
    await page.clock.runFor(20_000)
    expect((await heard()).map(([, words]) => words)).toEqual(['Answers: 12. Ozone is first with 12.'])
  })

  test('the live region is polite, and is not seen', async ({ page }) => {
    await visit(page, projector)
    const status = chart(page).getByRole('status')
    await expect(status).toHaveCount(1)
    expect(await status.getAttribute('aria-live')).not.toBe('assertive')
    await expect(status).toHaveText('')
    await give(page, [{ label: 'Methane', count: 4 }])
    await expect(status).toHaveText('Answers: 4. Methane is first with 4.')
    const box = (await status.boundingBox())!
    expect(box.width * box.height).toBeLessThanOrEqual(1)
    expect(await pageScroll(page)).toEqual([0, 0])
  })
})

test.describe('words that people write', () => {
  const odd: Row[] = [
    { label: '<img src=x onerror=alert(1)>', count: 4 },
    { label: 'بخار الماء هو أهم غاز (H2O)', count: 3 },
    { label: '🌊💨 Wind and waves 👩🏽‍🔬', count: 2 },
    { label: '', count: 2 },
    { label: 'w'.repeat(2000), count: 1234567 },
    { label: 'Same words', count: 1 },
    { label: 'Same words', count: 2 },
  ]

  for (const [path, width, height] of [
    [bare, 320, 640],
    [bare, 1440, 900],
    [projector, 1024, 768],
    [projector, 320, 640],
  ] as const)
    test(`all of them fit in ${path} at ${width} px, as words`, async ({ page }) => {
      await visit(page, path, width, height)
      await give(page, odd)
      const labels = page.locator('ubc-chart [part="label"]')
      await expect(labels).toHaveText([
        '<img src=x onerror=alert(1)>',
        odd[1]!.label,
        odd[2]!.label,
        '(no label)',
        'w'.repeat(2000),
        'Same words',
        'Same words',
      ])
      await expect(page.locator('ubc-chart img')).toHaveCount(0)
      expect((await pageScroll(page))[0]).toBe(0)
      if (width === 1024) expect((await pageScroll(page))[1]).toBe(0)
      const cut = await page.locator('ubc-chart li').evaluateAll((rows) =>
        rows.flatMap((row) => {
          const box = row.getBoundingClientRect()
          const inside = (part: string) => {
            const range = document.createRange()
            range.selectNodeContents(row.querySelector(`[part="${part}"]`)!)
            return range.getBoundingClientRect()
          }
          const [label, count] = [inside('label'), inside('count')]
          const isWhole = [label, count].every(
            (each) =>
              each.left >= box.left &&
              each.right <= box.right + 0.5 &&
              each.top >= box.top - 0.5 &&
              each.bottom <= box.bottom + 0.5,
          )
          return isWhole && label.right <= count.left + 0.5 ? [] : [row.textContent!.slice(0, 30)]
        }),
      )
      expect(cut).toEqual([])
      expect(said).toEqual([])
    })

  test('right-to-left words start beside the bar, and their brackets are in the right place', async ({ page }) => {
    await visit(page, bare, 390, 844)
    const starts = () =>
      page.locator('ubc-chart li').evaluateAll((rows) =>
        rows.map((row) => {
          const range = document.createRange()
          range.selectNodeContents(row.querySelector('[part="label"]')!)
          const [words, box, bar] = [
            range.getBoundingClientRect(),
            row.getBoundingClientRect(),
            row.querySelector('[part="bar"]')!.getBoundingClientRect(),
          ]
          return {
            left: Math.round(words.left - box.left),
            right: Math.round(box.right - words.right),
            barLeft: Math.round(bar.left - box.left),
            barRight: Math.round(box.right - bar.right),
          }
        }),
      )
    await give(page, [
      { label: 'Ozone', count: 1 },
      { label: 'بخار', count: 1 },
    ])
    let [latin, arabic] = await starts()
    expect(arabic!.left).toBe(latin!.left)
    expect(arabic!.barLeft).toBe(0)
    await expect(page.locator('ubc-chart li bdi')).toHaveCount(2)
    // A page in Arabic has its bars on the right.
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl'
    })
    ;[latin, arabic] = await starts()
    expect(arabic!.right).toBe(latin!.right)
    expect(arabic!.barRight).toBe(0)
    expect(arabic!.barLeft).toBeGreaterThan(100)
  })

  test('twelve rows with labels of 80 characters are readable at 320 px, also with text spacing', async ({ page }) => {
    await visit(page, 'examples/chart/long-answers.html', 320, 640)
    await expect(page.locator('ubc-chart li')).toHaveCount(12)
    for (const isSpaced of [false, true]) {
      if (isSpaced) await adjust(page, spacing)
      await settle(page)
      expect((await pageScroll(page))[0]).toBe(0)
      const rows = await page.locator('ubc-chart li').evaluateAll((all) =>
        all.map((row) => {
          const label = row.querySelector('[part="label"]')!
          return {
            size: parseFloat(getComputedStyle(label).fontSize),
            width: label.getBoundingClientRect().width,
            top: row.getBoundingClientRect().top,
            bottom: row.getBoundingClientRect().bottom,
            fits: label.scrollHeight <= row.clientHeight,
          }
        }),
      )
      for (const [i, row] of rows.entries()) {
        expect(row).toMatchObject({ fits: true })
        expect(row.size).toBeGreaterThanOrEqual(16)
        expect(row.width).toBeGreaterThan(180)
        if (i) expect(row.top).toBeGreaterThan(rows[i - 1]!.bottom)
      }
    }
  })

  test('an ordinary number stays on one line beside long words', async ({ page }) => {
    for (const path of [bare, projector]) {
      await visit(page, path, 320, 640)
      await give(page, [{ label: 'Water vapour that rises from a warmer ocean. '.repeat(3), count: 1234567 }])
      const lines = await page.locator('ubc-chart [part="count"]').evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getClientRects().length
      })
      expect(lines).toBe(1)
    }
  })
})

test.describe('on a stage', () => {
  test('a long question and eight bars fit at each size, at 24 px or more, and fill the space', async ({ page }) => {
    for (const isBeside of [false, true]) {
      await visit(page, dark)
      await expect(page.locator('ubc-chart li')).toHaveCount(8)
      if (isBeside) await adjust(page, ':root { --ubc-stage-columns: minmax(0, 5fr) minmax(0, 6fr) }')
      for (const [width, height] of windows) {
        await page.setViewportSize({ width, height })
        await settle(page)
        await expectFitted(page, `${width} x ${height}`)
        const [last, aside] = [
          (await page.locator('ubc-chart li').last().boundingBox())!,
          (await page.locator('ubc-stage .aside').boundingBox())!,
        ]
        expect(aside.y - last.y - last.height, 'empty space below the last bar').toBeLessThan(height * 0.06)
      }
    }
  })

  test('longer words fit again in the same frame, and a new count alone does not ask for a fit', async ({ page }) => {
    await visit(page, projector, 1024, 768)
    const result = await chart(page).evaluate(async (el) => {
      const list = (el as Chart).shadowRoot.querySelector('ul')!
      const aside = document.querySelector('ubc-stage')!.shadowRoot!.querySelector('.aside')!
      let fits = 0
      el.addEventListener('ubc-refit', () => {
        fits++
      })
      const size = () => parseFloat(getComputedStyle(list).fontSize)
      const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      const small = size()
      const rows = ['Water vapour', 'Ozone', 'Methane'].map((label) => ({ label, count: 1 }))
      ;(el as Chart).rows = rows
      await frame()
      const few = {
        size: size(),
        fits,
        clear: list.getBoundingClientRect().bottom <= aside.getBoundingClientRect().top + 1.5,
      }
      ;(el as Chart).rows = rows.map((row) => ({ ...row, count: 9 }))
      await frame()
      const counted = fits
      ;(el as Chart).rows = Array.from({ length: 11 }, (_, i) => ({
        label: `${i} is an answer that needs more than one line of the page at the size that it had`,
        count: 1,
      }))
      await frame()
      const many = {
        size: size(),
        fits,
        clear: list.getBoundingClientRect().bottom <= aside.getBoundingClientRect().top + 1.5,
      }
      return { small, few, counted, many }
    })
    expect(result.few).toMatchObject({ fits: 1, clear: true })
    expect(result.counted).toBe(1)
    expect(result.many.fits).toBe(2)
    expect(result.many.size).toBe(24)
  })

  test('rows that cannot fit scroll alone, and words give how many there are', async ({ page }) => {
    await visit(page, projector, 1024, 768)
    await give(
      page,
      Array.from({ length: 20 }, (_, i) => ({ label: `Answer ${i + 1}`, count: i })),
    )
    expect(await pageScroll(page)).toEqual([0, 0])
    expect((await words(page)).filter(({ size }) => size < 24)).toEqual([])
    await expect(page.locator('ubc-stage .content .more')).toHaveText(/^\d+ more below\. Scroll to see them\.$/)
    // A new count keeps the place of the person who reads.
    const scroller = page.locator('ubc-stage .content .scroller')
    await scroller.evaluate((el) => el.scrollTo(0, 120))
    await give(
      page,
      Array.from({ length: 20 }, (_, i) => ({ label: `Answer ${i + 1}`, count: i + 100 })),
    )
    expect(await scroller.evaluate((el) => el.scrollTop)).toBe(120)
  })
})

test.describe('its look', () => {
  /** Where the bar and the words of the first row are, and their colours. */
  const look = (page: Page) =>
    page
      .locator('ubc-chart li')
      .first()
      .evaluate((row) => {
        const part = (name: string) => row.querySelector(`[part="${name}"]`)!
        for (const each of part('bar').getAnimations()) each.finish()
        const box = (el: Element) => {
          const { top, bottom, left, right, height } = el.getBoundingClientRect()
          return { top, bottom, left, right, height }
        }
        const range = document.createRange()
        range.selectNodeContents(part('label'))
        // The browser gives a colour such as oklch() as it is, so a canvas turns it into red, green and blue.
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const paint = (color: string) => {
          canvas.clearRect(0, 0, 1, 1)
          canvas.fillStyle = color
          canvas.fillRect(0, 0, 1, 1)
          return `rgb(${[...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).join()})`
        }
        return {
          row: box(row),
          track: box(part('track')),
          bar: box(part('bar')),
          words: range.getBoundingClientRect().toJSON() as DOMRect,
          count: box(part('count')),
          colours: {
            words: paint(getComputedStyle(part('label')).color),
            count: paint(getComputedStyle(part('count')).color),
            bar: paint(getComputedStyle(part('bar')).backgroundColor),
            track: paint(getComputedStyle(part('track')).backgroundColor),
          },
        }
      })

  test('a bar is a full band behind its words, and both sides of its end are readable', async ({ page }) => {
    for (const path of [projector, dark]) {
      await visit(page, path)
      await give(page, [
        { label: 'Water vapour', count: 1 },
        { label: 'Ozone', count: 30 },
      ])
      const { row, track, bar, words, count, colours } = await look(page)
      expect([track.top, track.bottom, bar.top, bar.bottom]).toEqual([row.top, row.bottom, row.top, row.bottom])
      expect(bar.right).toBeGreaterThan(words.left)
      expect(bar.right).toBeLessThan(words.right) // it ends behind the words
      expect(track.right).toBeGreaterThan(count.right)
      for (const front of [colours.words, colours.count])
        for (const back of [colours.bar, colours.track]) expect(contrast(front, back)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(colours.bar, colours.track)).toBeGreaterThanOrEqual(3)
    }
  })

  test('named values alone put a line below the words', async ({ page }) => {
    const css = readFileSync(new URL('examples/chart/line-below.css', root), 'utf8')
    expect(declared(css).every((name) => name.startsWith('--ubc-'))).toBe(true)
    expect(
      css
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .match(/[^{}]+(?=\{)/g)!
        .map((selector) => selector.trim()),
    ).toEqual([':root'])
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/[{;]\s*[a-z]/)
    const { stdout, status } = spawnSync('node', ['scripts/check-theme.ts', 'examples/chart/line-below.css'], {
      cwd: root,
      encoding: 'utf8',
    })
    expect(stdout).toContain('Every pair passes')
    expect(status).toBe(0)
    for (const [width, height] of [...windows, [390, 844]] as const) {
      await visit(page, lineBelow, width, height)
      const { row, track, bar, words, count, colours } = await look(page)
      expect(words.bottom).toBeLessThanOrEqual(track.top)
      expect(count.bottom).toBeLessThanOrEqual(track.top)
      expect(track.top - words.bottom, 'the line is near its words').toBeLessThan(words.height)
      expect(track.bottom).toBe(row.bottom)
      expect(bar.height).toBe(track.height)
      expect(track.height).toBeLessThan(row.height / 4)
      expect(words.left).toBeCloseTo(track.left, 1)
      expect(count.right).toBeCloseTo(track.right, 1)
      expect(contrast(colours.bar, colours.track)).toBeGreaterThanOrEqual(3)
    }
  })

  test('in forced colours a bar still shows, and is not behind its words', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    await page.emulateMedia({ forcedColors: 'active' })
    for (const path of [projector, dark, lineBelow]) {
      await visit(page, path)
      await expectFitted(page, path)
      await give(page, gases)
      const { track, bar, words, count, colours } = await look(page)
      expect(bar.right - bar.left).toBeCloseTo((track.right - track.left) / 2, -1)
      expect(bar.height).toBeGreaterThan(6)
      expect(contrast(colours.bar, colours.track)).toBeGreaterThanOrEqual(3)
      expect(contrast(colours.words, colours.track)).toBeGreaterThanOrEqual(4.5)
      expect(words.bottom).toBeLessThanOrEqual(track.top)
      expect(count.bottom).toBeLessThanOrEqual(track.top)
    }
  })

  test('a person who sets larger text gets a larger chart', async ({ page }) => {
    await visit(page, 'examples/chart/phone.html', 390, 844)
    const size = () =>
      page
        .locator('ubc-chart [part="label"]')
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    const before = await size()
    await adjust(page, 'html { font-size: 200% }')
    expect(await size()).toBe(before * 2)
    expect((await pageScroll(page))[0]).toBe(0)
  })
})

test('the live example shows new answers, stops, and goes on', async ({ page }) => {
  await page.clock.install({ time: 0 })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'examples/chart/live.html')
  const sum = () =>
    page
      .locator('ubc-chart [part="count"]')
      .evaluateAll((all) => all.reduce((sum, el) => sum + Number(el.textContent), 0))
  await page.clock.runFor(100)
  await expect(page.locator('ubc-chart').getByText('No answers yet')).toBeVisible()
  await page.clock.runFor(700)
  await expect(page.locator('#count')).toHaveText('1 answer so far')
  await page.clock.runFor(7000)
  const before = await sum()
  expect(before).toBeGreaterThan(8)
  await expect(page.locator('#count')).toHaveText(`${before} answers so far`)
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.clock.runFor(5000)
  expect(await sum()).toBe(before)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.clock.runFor(60_000)
  expect(await sum()).toBe(60)
  expect(said).toEqual([])
})

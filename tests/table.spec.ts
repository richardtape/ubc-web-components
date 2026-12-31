import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { adjust, contrast, expectFitted, pageScroll, settle, spacing, visit, wcag, windows } from './look.ts'

type Column = { key: string; label: string; number?: boolean; name?: boolean; sort?: string }
type Row = Record<string, string | number | null>
type Table = HTMLElement & { columns: Column[]; rows: Row[]; shadowRoot: ShadowRoot }

const bare = 'tests/table/index.html'
const pages = ['grades', 'compare', 'bookings', 'data', 'stage'].map((name) => `examples/table/${name}.html`)
const [grades, compare, bookings, data, stage] = pages as [string, string, string, string, string]

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  await page.addInitScript(() => addEventListener('error', (event) => console.log(`error: ${event.message}`)))
})

const host = (page: Page) => page.locator('ubc-table')
const search = (page: Page) => page.getByRole('searchbox', { name: 'Find in this table' })
const orders = (page: Page) => page.getByRole('combobox', { name: 'Sort by' })
const heading = (page: Page, name: string) => page.getByRole('columnheader', { name, exact: true })
const sortBy = async (page: Page, name: string) => {
  await heading(page, name).getByRole('button').click()
  await settle(page)
}
const status = (page: Page) => page.locator('ubc-table .voice')
const count = (page: Page) => page.locator('ubc-table .count')

/** The words of the rows that a person sees, one string for each row. */
const seen = (page: Page) =>
  page
    .locator('ubc-table tbody tr:visible')
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...(row as HTMLTableRowElement).cells].map((cell) => cell.textContent.replace(/\s+/g, ' ').trim()).join('|'),
      ),
    )
/** The first words of each row that a person sees. */
const firsts = async (page: Page) => (await seen(page)).map((row) => row.split('|')[0])

/** Puts HTML inside the element, as a server does. */
const write = async (page: Page, html: string, attributes: Record<string, string> = {}) => {
  await host(page).evaluate(
    (el, [html, attributes]) => {
      for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
      el.innerHTML = html
    },
    [html, attributes] as const,
  )
  await settle(page)
}
/** Gives the element its data, as an app does. */
const give = async (page: Page, columns: unknown, rows: unknown, attributes: Record<string, string> = {}) => {
  await host(page).evaluate(
    (el, [columns, rows, attributes]) => {
      for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
      if (columns !== null) (el as Table).columns = columns as Column[]
      if (rows !== null) (el as Table).rows = rows as Row[]
    },
    [columns, rows, attributes] as const,
  )
  await settle(page)
}

const table = (
  head: string[],
  rows: string[][],
  extra = '',
) => `<table>${extra}<thead><tr>${head.map((words) => `<th scope="col">${words}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(([first, ...others]) => `<tr><th scope="row">${first}</th>${others.map((words) => (words.startsWith('<td') ? words : `<td>${words}</td>`)).join('')}</tr>`).join('')}</tbody></table>`
const column = (values: string[]) =>
  table(
    ['Name', 'Value'],
    values.map((value, i) => [`r${i}`, value]),
  )
const columns: Column[] = [
  { key: 'who', label: 'Student', name: true },
  { key: 'place', label: 'Place' },
  { key: 'grade', label: 'Grade', number: true },
]
const people: Row[] = [
  { id: 'a', who: 'Ada', place: 'Room 2', grade: 9 },
  { id: 'b', who: 'Bo', place: 'Online', grade: 100 },
  { id: 'c', who: 'Cy', place: 'Room 10', grade: 75 },
]

test.describe('its data', () => {
  test('a table in the page and a table from data end as the same table', async ({ page }) => {
    const look = () =>
      page.locator('table').evaluate((el) => {
        const read = (part: Element): unknown => [
          part.localName,
          ...['scope', 'role', 'data-number', 'data-ubc-label'].map((name) => part.getAttribute(name)),
          part.children.length && !part.matches('th, td') ? [...part.children].map(read) : part.textContent,
        ]
        return read(el)
      })
    await visit(page, bare)
    await give(page, columns, people, { sortable: '' })
    const fromData = await look()
    expect(await seen(page)).toEqual(['Ada|Room 2|9', 'Bo|Online|100', 'Cy|Room 10|75'])
    await expect(heading(page, 'Grade')).toHaveAttribute('scope', 'col')
    await expect(page.getByRole('rowheader', { name: 'Ada' })).toHaveAttribute('scope', 'row')

    await visit(page, bare)
    await write(
      page,
      table(
        ['Student', 'Place', 'Grade'],
        people.map(({ who, place, grade }) => [who, place, grade].map(String)),
      ).replace('<th scope="col">Grade', '<th scope="col" data-number>Grade'),
      { sortable: '' },
    )
    expect(await look()).toEqual(fromData)
    expect(said).toEqual([])
  })

  test('data keeps the caption and the foot of the table in the page, and replaces its rows', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      `${table(['Old'], [['old']], '<caption>Grades</caption>').replace('</table>', '<tfoot><tr><th>All</th><td>3</td></tr></tfoot></table>')}`,
    )
    await give(page, columns, people)
    await expect(page.getByRole('table', { name: 'Grades' })).toHaveCount(1)
    expect(await seen(page)).toHaveLength(3)
    expect(await page.locator('table').evaluate((el) => [...el.children].map((part) => part.localName))).toEqual([
      'caption',
      'thead',
      'tbody',
      'tfoot',
    ])
    await expect(page.getByText('Old', { exact: true })).toHaveCount(0)
  })

  test('data that was set before the script loaded is kept', async ({ page }) => {
    await page.addInitScript(
      ([columns, people]) => {
        addEventListener(
          'DOMContentLoaded',
          () => Object.assign(document.querySelector('ubc-table')!, { columns, rows: people }),
          { capture: true },
        )
      },
      [columns, people] as const,
    )
    await visit(page, bare)
    expect(await seen(page)).toHaveLength(3)
  })

  test('a table with no thead and no scope gets both, so its headings are headings', async ({ page }) => {
    await visit(page, bare)
    await write(page, '<table><tr><th>Gas</th><th>Share</th></tr><tr><th>Ozone</th><td>1</td></tr></table>', {
      sortable: '',
    })
    await expect(heading(page, 'Gas').getByRole('button')).toHaveCount(1)
    expect(await page.locator('thead tr').count()).toBe(1)
    await expect(page.getByRole('rowheader', { name: 'Ozone' })).toHaveAttribute('scope', 'row')
  })

  test('the app cannot change the data without giving it again', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, people)
    expect(
      await host(page).evaluate((el) => {
        const { rows, columns } = el as Table
        rows[0]!.who = 'Changed'
        columns.pop()
        return [(el as Table).rows[0]!.who, (el as Table).columns.length]
      }),
    ).toEqual(['Ada', 3])
  })

  for (const inside of [
    '',
    '<table><caption>Grades</caption></table>',
    '<table><thead></thead><tbody></tbody></table>',
  ])
    test(`columns and rows can come late, in each order, and nothing warns: ${inside || 'no table'}`, async ({
      page,
    }) => {
      for (const [first, second] of [
        [
          [columns, null],
          [null, people],
        ],
        [
          [null, people],
          [columns, null],
        ],
        [
          [[], []],
          [columns, people],
        ],
      ] as [[unknown, unknown], [unknown, unknown]][]) {
        await visit(page, bare)
        await write(page, inside, { sortable: '', filter: '' })
        await page.waitForTimeout(100)
        await give(page, ...first)
        await page.waitForTimeout(100)
        expect(said).toEqual([])
        await give(page, ...second)
        expect(await firsts(page)).toEqual(['Ada', 'Bo', 'Cy'])
        await sortBy(page, 'Student')
        expect(said).toEqual([])
      }
    })

  test('rows with no headings warn once, also when they come late', async ({ page }) => {
    await visit(page, bare)
    await write(page, '<table><caption>Grades</caption></table>', { sortable: '' })
    expect(said).toEqual([])
    for (const name of ['Ada', 'Bo']) {
      await host(page).evaluate((el, name) => {
        el.querySelector('table')!.insertRow().insertCell().textContent = name
      }, name)
      await settle(page)
    }
    expect(said).toEqual([expect.stringContaining('has no headings')])
  })

  test('data of the wrong shape warns once and keeps the last good table', async ({ page }) => {
    for (const [name, value, warning] of [
      ['columns', 'who', 'columns must be a list'],
      ['columns', [{ key: 'who' }], 'columns must be a list'],
      ['columns', [columns[0], columns[0]], 'each with its own key'],
      ['columns', [{ key: 'who', label: 'Student', number: 'yes' }], 'columns must be a list'],
      ['rows', { who: 'Ada' }, 'rows must be a list of objects'],
      ['rows', [['Ada', 5]], 'rows must be a list of objects'],
    ] as const) {
      said = []
      await visit(page, bare)
      await give(page, columns, people)
      for (let i = 0; i < 2; i++) await give(page, name === 'columns' ? value : null, name === 'rows' ? value : null)
      expect(said, JSON.stringify(value)).toHaveLength(1)
      expect(said[0]).toContain(warning)
      expect(await seen(page)).toEqual(['Ada|Room 2|9', 'Bo|Online|100', 'Cy|Room 10|75'])
      expect(await host(page).evaluate((el) => [(el as Table).rows.length, (el as Table).columns.length])).toEqual([
        3, 3,
      ])
    }
    said = []
    await visit(page, bare)
    await give(page, null, people)
    await expect.poll(() => said).toEqual([expect.stringContaining('has rows and no columns')])
  })

  test('a value that is missing is an empty cell, and other values of a row do not matter', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, [{ who: 'Ada', place: null, tags: ['x'] }])
    expect(await seen(page)).toEqual(['Ada||'])
    expect(said).toEqual([])
  })

  test('rows as SQLite, Postgres and Mongo give them show, and sort', async ({ page }) => {
    const all: Column[] = [
      columns[0]!,
      { key: 'paid', label: 'Paid' },
      { key: 'count', label: 'Count' },
      { key: 'at', label: 'At' },
    ]
    const [early, late] = ['2025-12-30T18:00:00.000Z', '2026-01-09T08:00:00.000Z']
    for (const [rows, paid] of [
      [
        [
          { id: 1, who: 'Ada', paid: 1, count: 10, at: late },
          { id: 2, who: 'Bo', paid: 0, count: 9, at: early },
          { id: 3, who: 'Cy', paid: null, count: null, at: null },
        ],
        ['0', '1', ''],
      ], // SQLite
      [
        [
          { id: '1', who: 'Ada', paid: true, count: '10', at: new Date(late) },
          { id: '2', who: 'Bo', paid: false, count: '9', at: new Date(early) },
          { id: '3', who: 'Cy', paid: null, count: null, at: null },
        ],
        ['No', 'Yes', ''],
      ], // Postgres
      [
        [
          { _id: 'a1', who: 'Ada', paid: true, count: 10, at: new Date(late), tags: ['x'] },
          { _id: 'b2', who: 'Bo', paid: false, count: 9, at: new Date(early) },
          { _id: 'c3', who: 'Cy' },
        ],
        ['No', 'Yes', ''],
      ], // Mongo
    ] as const) {
      await visit(page, bare)
      await give(page, all, rows, { sortable: '', filter: '' })
      expect(await seen(page)).toEqual([`Ada|${paid[1]}|10|${late}`, `Bo|${paid[0]}|9|${early}`, 'Cy|||'])
      for (const name of ['Paid', 'Count', 'At']) {
        await sortBy(page, name)
        expect(await firsts(page), name).toEqual(['Bo', 'Ada', 'Cy'])
        await sortBy(page, name)
        expect(await firsts(page), name).toEqual(['Ada', 'Bo', 'Cy'])
      }
      if (paid[0] === 'No') {
        await search(page).fill('yes')
        expect(await firsts(page)).toEqual(['Ada'])
      }
    }
    expect(said).toEqual([])
  })

  test('a value that it cannot show is an empty cell with a warning, and the other rows and columns are as before', async ({
    page,
  }) => {
    for (const [bad, what] of [
      [['x'], 'a list'],
      [{ points: 9 }, 'an object'],
      [NaN, 'NaN'],
      [Infinity, 'Infinity'],
      [9n, 'a bigint'],
      ['not a date', 'a date that is not valid'],
    ] as const) {
      said = []
      await visit(page, bare)
      for (let i = 0; i < 2; i++)
        await host(page).evaluate(
          (el, [columns, rows]) => {
            el.setAttribute('sortable', '')
            const [, { grade }] = rows as unknown as [Row, { grade: unknown }]
            Object.assign(el, {
              columns,
              rows:
                grade === 'not a date'
                  ? rows.map((row, i) => (i === 1 ? { ...row, grade: new Date(NaN) } : row))
                  : rows,
            }) // Playwright cannot send this date
          },
          [columns, [people[0]!, { ...people[1], grade: bad }, people[2]!]] as const,
        )
      await settle(page)
      expect(await seen(page), what).toEqual(['Ada|Room 2|9', 'Bo|Online|', 'Cy|Room 10|75'])
      expect(await page.locator('.ubc-sort').allTextContents(), what).toEqual(['Student', 'Place'])
      expect(said, what).toHaveLength(1)
      expect(said[0]).toContain(what)
      expect(said[0]).toMatch(/“Grade”.*“Bo”/)
    }
    said = []
    await give(page, null, people)
    expect(await seen(page)).toEqual(['Ada|Room 2|9', 'Bo|Online|100', 'Cy|Room 10|75'])
    await expect(heading(page, 'Grade').getByRole('button'), 'good rows sort again').toHaveCount(1)
    expect(said).toEqual([])
  })

  test('many values that it cannot show give one warning for a column; a row with no name has its number', async ({
    page,
  }) => {
    await visit(page, bare)
    await give(page, columns, [
      { who: ['Ada'], grade: 1 },
      ...Array.from({ length: 20 }, (_, i) => ({ who: `r${i}`, grade: [i] })),
    ])
    expect(await seen(page)).toHaveLength(21)
    expect(said).toEqual([expect.stringMatching(/“Student”.*row 1\b/), expect.stringMatching(/“Grade”.*“r0”.*“r4”/)])
    expect(said[1]).not.toContain('“r5”')
    await give(page, null, [
      { who: 'Ada', grade: 1 },
      { who: 'Bo', grade: { points: 9 } },
    ])
    await give(
      page,
      columns.map((each) => ({ ...each, label: `${each.label} now` })),
      [{ who: ['Cy'], grade: NaN }],
    )
    expect(said, 'other rows are not a new warning').toHaveLength(2)
    await give(page, null, [{ who: 'Ada', place: ['x'] }])
    expect(said, 'another column is').toHaveLength(3)
  })

  test('a value for `sort` that it cannot use takes the sort button away, and the words stay', async ({ page }) => {
    await visit(page, bare)
    const days = [
      { key: 'who', label: 'Student', name: true },
      { key: 'day', label: 'Day', sort: 'at' },
    ]
    await give(
      page,
      days,
      [
        { who: 'Ada', day: 'January 9', at: new Date('2026-01-09') },
        { who: 'Bo', day: 'December 30', at: new Date('2025-12-30') },
      ],
      { sortable: '' },
    )
    await sortBy(page, 'Day')
    expect(await firsts(page)).toEqual(['Bo', 'Ada'])
    expect(said).toEqual([])
    await give(page, null, [
      { who: 'Ada', day: 'January 9', at: { day: 9 } },
      { who: 'Bo', day: 'December 30', at: new Date('2025-12-30') },
    ])
    expect(await seen(page)).toEqual(['Ada|January 9', 'Bo|December 30'])
    await expect(heading(page, 'Day').getByRole('button')).toHaveCount(0)
    expect(said).toEqual([expect.stringMatching(/“at”.*“Day”.*“Ada”/)])
  })

  test('people’s words are words: HTML, Arabic, emoji, nothing, and 2,000 characters with no space', async ({
    page,
  }) => {
    const words = ['<img src=x onerror=alert(1)>', 'مرحبا (5)', '👩🏽‍🔬 🇨🇦', '', 'w'.repeat(2000)]
    await visit(page, bare, 320, 640)
    await give(
      page,
      columns,
      words.map((place, i) => ({ who: `r${i}`, place, grade: i })),
      { sortable: '', filter: '' },
    )
    expect(
      await page.locator('tbody td:first-of-type').evaluateAll((all) => all.map((cell) => cell.textContent)),
    ).toEqual(words)
    await expect(page.locator('ubc-table img')).toHaveCount(0)
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 640 })
      await settle(page)
      expect((await pageScroll(page))[0], `${width}`).toBe(0)
    }
    await search(page).fill('w'.repeat(2001))
    expect((await pageScroll(page))[0]).toBe(0)
    await search(page).fill('مرحبا')
    expect(await firsts(page)).toEqual(['r1'])
    expect(said).toEqual([])
  })

  test('no rows says so, and the headings stay', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, [], { filter: '', sortable: '' })
    await expect(page.getByText('There are no rows yet.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Show all rows' })).toBeHidden()
    await expect(heading(page, 'Student')).toBeVisible()
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
    await give(page, null, people)
    expect(await seen(page)).toHaveLength(3)
    await expect(page.getByText('There are no rows yet.')).toBeHidden()
  })
})

test.describe('sorting', () => {
  test('one press sorts, the next reverses, the third gives the first order; the state is in aria-sort and said', async ({
    page,
  }) => {
    await visit(page, bare)
    await give(page, columns, people, { sortable: '' })
    for (const [order, state, words] of [
      [['Ada', 'Cy', 'Bo'], 'ascending', 'Sorted by Grade, ascending'],
      [['Bo', 'Cy', 'Ada'], 'descending', 'Sorted by Grade, descending'],
      [['Ada', 'Bo', 'Cy'], null, 'Rows are in their first order'],
    ] as const) {
      await heading(page, 'Grade').getByRole('button').press('Enter') // Safari takes the focus away from a button that a person clicks
      await settle(page)
      expect(await firsts(page)).toEqual(order)
      expect(await heading(page, 'Grade').getAttribute('aria-sort')).toBe(state)
      await expect(status(page)).toHaveText(words)
      await expect(page.locator('[aria-sort]')).toHaveCount(state ? 1 : 0)
      await expect(heading(page, 'Grade').getByRole('button')).toBeFocused() // the button is the same one
    }
    await sortBy(page, 'Grade')
    await sortBy(page, 'Student')
    expect(await page.locator('[aria-sort]').allTextContents()).toEqual(['Student'])
  })

  test('it works by keyboard, and the shape of each state is different', async ({ page, browserName }) => {
    await visit(page, bare)
    await give(page, columns, people, { sortable: '' })
    const button = heading(page, 'Grade').getByRole('button')
    await button.focus()
    const shapes = new Set<string>()
    for (const key of ['Enter', 'Space', 'Enter']) {
      shapes.add(await button.evaluate((el) => getComputedStyle(el, '::after').clipPath))
      await page.keyboard.press(key)
      await settle(page)
    }
    expect(shapes.size).toBe(3)
    expect(await firsts(page)).toEqual(['Ada', 'Bo', 'Cy'])
    if (browserName === 'webkit') return // it has no forced colours
    await page.emulateMedia({ forcedColors: 'active' })
    const [shape, ground] = await button.evaluate((el) => [
      getComputedStyle(el, '::after').backgroundColor,
      getComputedStyle(document.body).backgroundColor,
    ])
    expect(contrast(shape, ground)).toBeGreaterThan(3)
  })

  test('numbers sort as numbers, words by language, and an empty cell is last both ways', async ({ page }) => {
    await visit(page, bare)
    for (const [values, up, down] of [
      [
        ['10', '9', '', '1,000', '-2', '9.5'],
        ['-2', '9', '9.5', '10', '1,000', ''],
        ['1,000', '10', '9.5', '9', '-2', ''],
      ],
      [
        ['Week 10', 'week 2', '–', 'Étude', 'Zoo', 'eel'],
        ['eel', 'Étude', 'week 2', 'Week 10', 'Zoo', '–'],
        ['Zoo', 'Week 10', 'week 2', 'Étude', 'eel', '–'],
      ],
      [
        ['78%', '100%', '9%'],
        ['9%', '78%', '100%'],
        ['100%', '78%', '9%'],
      ],
    ] as const) {
      await write(page, column([...values]), { sortable: '' })
      const order = () => page.locator('tbody td').allTextContents()
      await sortBy(page, 'Value')
      expect(await order()).toEqual(up)
      await sortBy(page, 'Value')
      expect(await order()).toEqual(down)
      await sortBy(page, 'Value')
      expect(await order()).toEqual(values)
    }
  })

  test('the order of words is the order of the language of the page', async ({ page }) => {
    await visit(page, bare)
    for (const [lang, order] of [
      ['en', ['Åsa', 'Zoë']],
      ['sv', ['Zoë', 'Åsa']],
      ['not a language', ['Åsa', 'Zoë']],
    ] as const) {
      await page.evaluate((lang) => {
        document.documentElement.lang = lang
      }, lang)
      await write(page, column(['Zoë', 'Åsa']), { sortable: '' })
      await sortBy(page, 'Value')
      expect(await page.locator('tbody td').allTextContents(), lang).toEqual(order)
      await sortBy(page, 'Value')
      await sortBy(page, 'Value')
    }
    expect(said).toEqual([])
  })

  test('data-sort gives another order, and so does `sort` in a column', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      column([
        '<td data-sort="2026-01-09">January 9</td>',
        '<td data-sort="">Not sent</td>',
        '<td data-sort="2025-12-30">December 30</td>',
      ]),
      { sortable: '' },
    )
    await sortBy(page, 'Value')
    expect(await page.locator('tbody td').allTextContents()).toEqual(['December 30', 'January 9', 'Not sent'])

    await visit(page, bare)
    await give(
      page,
      [{ key: 'day', label: 'Day', sort: 'date' }],
      [
        { day: 'January 9', date: '2026-01-09' },
        { day: 'December 30', date: '2025-12-30' },
      ],
      { sortable: '' },
    )
    await sortBy(page, 'Day')
    expect(await seen(page)).toEqual(['December 30', 'January 9'])
  })

  test('the sort holds when the data changes, and when a column moves or goes', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, people, { sortable: '' })
    await sortBy(page, 'Grade')
    await give(page, null, [...people, { id: 'd', who: 'Di', place: 'Online', grade: 80 }])
    expect(await firsts(page)).toEqual(['Ada', 'Cy', 'Di', 'Bo'])
    await give(page, [columns[2], columns[0]], null)
    expect(await firsts(page)).toEqual(['9', '75', '80', '100'])
    await expect(heading(page, 'Grade')).toHaveAttribute('aria-sort', 'ascending')
    await give(page, [columns[0]], null)
    expect(await firsts(page)).toEqual(['Ada', 'Bo', 'Cy', 'Di'])
    await expect(page.locator('[aria-sort]')).toHaveCount(0)
  })

  test('the page can change its own table while it is sorted, and the first order still comes back', async ({
    page,
  }) => {
    await visit(page, bare)
    await write(
      page,
      table(
        ['Name', 'Value'],
        [
          ['c', '3'],
          ['a', '1'],
          ['b', '2'],
        ],
      ),
      { sortable: '' },
    )
    await sortBy(page, 'Name')
    await page.evaluate(() => {
      const body = document.querySelector('tbody')!
      body.insertRow().innerHTML = '<th scope="row">aa</th><td>9</td>'
      body.rows[1]!.remove() // b
    })
    await settle(page)
    expect(await firsts(page)).toEqual(['a', 'aa', 'c'])
    await page
      .locator('tbody td')
      .first()
      .evaluate((cell) => {
        cell.previousElementSibling!.textContent = 'z'
      })
    await settle(page)
    expect(await firsts(page)).toEqual(['aa', 'c', 'z'])
    await sortBy(page, 'Name')
    await sortBy(page, 'Name')
    expect(await firsts(page)).toEqual(['c', 'z', 'aa'])
  })

  test('each group of rows sorts alone, and a row that is not data keeps its place', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      `<table><thead><tr><th>Name</th></tr></thead>
      <tbody><tr><th scope="rowgroup">Tuesday</th></tr><tr><td>b</td></tr><tr hidden><td>secret</td></tr><tr><td>a</td></tr></tbody>
      <tbody><tr><td>d</td></tr><tr><td>c</td></tr></tbody></table>`,
      { sortable: '' },
    )
    for (const order of [
      ['Tuesday', 'a', 'b', 'c', 'd'],
      ['Tuesday', 'b', 'a', 'd', 'c'],
      ['Tuesday', 'b', 'a', 'd', 'c'],
    ]) {
      await sortBy(page, 'Name')
      expect(await seen(page)).toEqual(order)
    }
    await expect(page.getByText('secret')).toBeHidden()
  })

  test('grouped headings sort by the lowest one, and a heading with a link or no words has no button', async ({
    page,
  }) => {
    await visit(page, bare)
    await write(
      page,
      `<table><thead><tr><th rowspan="2">Name</th><th colspan="2">Grades</th><th rowspan="2"><a href="#">Help</a></th><td rowspan="2"></td></tr><tr><th>One</th><th>Two</th></tr></thead>
      <tbody><tr><td>a</td><td>1</td><td>4</td><td></td><td></td></tr><tr><td>b</td><td>2</td><td>3</td><td></td><td></td></tr></tbody></table>`,
      { sortable: '' },
    )
    expect(await page.locator('.ubc-sort').allTextContents()).toEqual(['Name', 'One', 'Two'])
    await sortBy(page, 'Two')
    expect(await firsts(page)).toEqual(['b', 'a'])
    expect(said).toEqual([])
  })

  test('what it cannot sort, it leaves as it is and says why', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      '<table><thead><tr><th>Day</th><th>Time</th></tr></thead><tr><td rowspan="2">Tuesday</td><td>9</td></tr><tr><td>8</td></tr></table>',
      { sortable: '', filter: '' },
    )
    await expect(page.locator('.ubc-sort')).toHaveCount(0)
    await expect(search(page)).toBeHidden()
    expect(said).toEqual([expect.stringContaining('has a body cell with rowspan')])
    said = []
    await visit(page, bare)
    await write(page, '<table><tr><td>a</td></tr></table>', { sortable: '' })
    expect(said).toEqual([expect.stringContaining('has no headings')])
  })

  test('without the attribute again, the table is the first table', async ({ page }) => {
    await visit(page, bare)
    const html = table(
      ['Name', 'Value'],
      [
        ['b', '1'],
        ['a', '2'],
      ],
    )
    await write(page, html, { sortable: '' })
    await sortBy(page, 'Name')
    await host(page).evaluate((el) => el.removeAttribute('sortable'))
    await settle(page)
    await expect(page.locator('.ubc-sort')).toHaveCount(0)
    await expect(page.locator('[aria-sort]')).toHaveCount(0)
    expect(await firsts(page)).toEqual(['b', 'a'])
  })
})

test.describe('the filter', () => {
  const rows = [
    ['José García', 'Room 214'],
    ['Ada Lee', 'Online'],
    ['Zoë Chan', 'Room 118'],
    ['Jose Ruiz', 'online'],
  ]
  const start = async (page: Page) => {
    await visit(page, bare)
    await write(page, table(['Name', 'Place'], rows), { filter: '' })
  }

  test('it finds words in any cell, with no regard to capitals, accents or spaces around them', async ({ page }) => {
    await start(page)
    await expect(count(page)).toHaveText('4 rows')
    for (const [query, found] of [
      ['jose', ['José García', 'Jose Ruiz']],
      ['ONLINE', ['Ada Lee', 'Jose Ruiz']],
      ['  room   2 ', ['José García']],
      ['Zoé', ['Zoë Chan']],
      ['', rows.map(([name]) => name)],
    ] as const) {
      await search(page).fill(query)
      expect(await firsts(page), query).toEqual(found)
      await expect(count(page)).toHaveText(query ? `${found.length} of 4 rows` : '4 rows')
    }
  })

  test('stripes stay right, also with a sort', async ({ page }) => {
    await start(page)
    await host(page).evaluate((el) => el.setAttribute('sortable', ''))
    await settle(page)
    await search(page).fill('o') // all four
    await search(page).fill('room') // the first and the third
    const stripes = () =>
      page
        .locator('tbody tr:visible')
        .evaluateAll((all) =>
          all.map((row) => (getComputedStyle(row).backgroundColor === 'rgba(0, 0, 0, 0)' ? '-' : '#')).join(''),
        )
    expect(await stripes()).toBe('-#')
    await sortBy(page, 'Place')
    expect(await firsts(page)).toEqual(['Zoë Chan', 'José García'])
    expect(await stripes()).toBe('-#')
  })

  test('it says the result once, after the person stops typing', async ({ page }) => {
    await start(page)
    await page.evaluate(() => {
      const status = document.querySelector('ubc-table')!.shadowRoot.querySelector('.voice')!
      const log = ((window as unknown as { log: string[] }).log = [] as string[])
      new MutationObserver(() => log.push(status.textContent)).observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      })
    })
    await expect(status(page)).toHaveRole('status')
    await search(page).pressSequentially('jose', { delay: 80 })
    await expect(count(page)).toHaveText('2 of 4 rows') // the words on the screen do not wait
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual([])
    await expect(status(page)).toHaveText('2 of 4 rows')
    await search(page).pressSequentially('x')
    await expect(status(page)).toHaveText('No row has “josex”.')
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log.filter(Boolean))).toHaveLength(2) // it is empty while a person types
    await expect(page.locator('ubc-table .count[role], ubc-table .count[aria-live]')).toHaveCount(0)
  })

  test('words that change while the table is off the page, or while it moves, are found', async ({ page }) => {
    await start(page)
    await search(page).fill('ada')
    expect(await firsts(page)).toEqual(['Ada Lee'])
    await host(page).evaluate((el) => {
      const parent = el.parentElement!
      el.remove()
      ;[...el.querySelectorAll('tbody th')].find((each) => each.textContent === 'Ada Lee')!.textContent = 'Zed'
      parent.append(el)
    })
    await settle(page)
    await search(page).fill('zed')
    expect(await firsts(page)).toEqual(['Zed'])
    await search(page).fill('ada')
    expect(await firsts(page)).toEqual([])
  })

  test('nothing found says so, and one button brings all rows back and returns to the search', async ({ page }) => {
    await start(page)
    await search(page).fill('<b>zzz')
    await expect(page.getByText('No row has “<b>zzz”.', { exact: true }).first()).toBeVisible()
    await page.getByRole('button', { name: 'Show all rows' }).click()
    await expect(search(page)).toHaveValue('')
    await expect(search(page)).toBeFocused()
    expect(await seen(page)).toHaveLength(4)
    await expect(page.getByRole('button', { name: 'Show all rows' })).toBeHidden()
  })

  test('a row that the page hides is not found, not counted and not shown', async ({ page }) => {
    await start(page)
    await page
      .locator('tbody tr')
      .first()
      .evaluate((row: HTMLElement) => {
        row.hidden = true
      })
    await settle(page)
    await expect(count(page)).toHaveText('3 rows')
    await search(page).fill('jose')
    await expect(count(page)).toHaveText('1 of 3 rows')
    await search(page).fill('')
    expect(await firsts(page)).toEqual(['Ada Lee', 'Zoë Chan', 'Jose Ruiz'])
  })

  test('it holds when the data changes, and new words are found', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, people, { filter: '' })
    await search(page).fill('online')
    expect(await firsts(page)).toEqual(['Bo'])
    await give(
      page,
      null,
      people.map((row) => ({ ...row, place: row.who === 'Cy' ? 'Online' : 'Room 1' })),
    )
    expect(await firsts(page)).toEqual(['Cy'])
    await expect(count(page)).toHaveText('1 of 3 rows')
  })

  test('words that the page changes just before a search are found', async ({ page }) => {
    await start(page)
    await search(page).fill('ada')
    const found = await page.evaluate(() => {
      const el = document.querySelector('ubc-table')!
      const input = el.shadowRoot.querySelector('input')!
      el.querySelector('tbody th')!.textContent = 'Zed'
      input.value = 'zed'
      input.dispatchEvent(new Event('input'))
      return [...el.querySelectorAll('tbody tr')]
        .filter((row) => row.checkVisibility())
        .map((row) => row.querySelector('th')!.textContent)
    })
    expect(found).toEqual(['Zed'])
  })

  test('each finished search is heard, also when the number is the same', async ({ page }) => {
    await start(page)
    await page.evaluate(() => {
      const status = document.querySelector('ubc-table')!.shadowRoot.querySelector('.voice')!
      const log = ((window as unknown as { log: string[] }).log = [] as string[])
      new MutationObserver(() => status.textContent && log.push(status.textContent)).observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      })
    })
    const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log)
    for (const [at, query] of ['jose', 'online', 'room'].entries()) {
      await search(page).fill(query)
      await expect.poll(log).toEqual(Array(at + 1).fill('2 of 4 rows'))
    }
  })
})

test.describe('the tables that instructors have', () => {
  const label = (page: Page) =>
    page
      .locator('tbody tr')
      .evaluateAll((rows) =>
        rows.map((row) =>
          [...row.children]
            .map(
              (cell) =>
                `${(getComputedStyle(cell, '::before').content.match(/^"(.*)"$/) ?? [])[1] ?? ''}: ${cell.textContent}`,
            )
            .join(' | '),
        ),
      )
  const order = async (page: Page, values: string[], { lang = 'en', head = '<th scope="col">Value</th>' } = {}) => {
    await visit(page, bare)
    await page.evaluate((lang) => {
      document.documentElement.lang = lang
    }, lang)
    await write(page, column(values).replace('<th scope="col">Value</th>', head), { sortable: '' })
    const read = async () => {
      await sortBy(page, 'Value')
      return page.locator('tbody td').allTextContents()
    }
    return [await read(), await read()] as const
  }

  test('a merged cell: each value has its own column, the table keeps its columns, and a warning says why', async ({
    page,
  }) => {
    for (const attributes of [{}, { sortable: '', filter: '' }] as Record<string, string>[]) {
      said = []
      await visit(page, bare, 390, 800)
      await write(
        page,
        `<table><caption>Quizzes</caption><thead><tr><th>Student</th><th>Quiz</th><th data-number>Grade</th></tr></thead><tbody>
        <tr><th rowspan="2">Ada</th><td>Quiz 1</td><td>70</td></tr><tr><td>Quiz 2</td><td>80</td></tr></tbody></table>`,
        attributes,
      )
      expect(await page.locator('table').evaluate((el) => getComputedStyle(el).display)).toBe('table')
      expect(await page.locator('tbody [data-number]').allTextContents()).toEqual(['70', '80'])
      expect((await pageScroll(page))[0]).toBe(0)
      expect(said).toEqual([expect.stringContaining('rowspan')])
      await expect(
        page.locator('ubc-table button:visible, ubc-table input:visible, ubc-table select:visible'),
      ).toHaveCount(0)
    }
    // It scrolls when it does not fit.
    const head = Array.from({ length: 9 }, (_, i) => `Column${i}`)
    await write(
      page,
      table(head, [head])
        .replace('<td>', '<td rowspan="1">')
        .replace('<th scope="row">', '<th scope="row" rowspan="2">')
        .replace('</tr></tbody>', '</tr><tr><td>x</td></tr></tbody>'),
    )
    await expect(page.getByRole('region')).toHaveCount(1)
    expect((await pageScroll(page))[0]).toBe(0)
  })

  test('one cell over two columns has the names of both, and the cells after it have their own', async ({ page }) => {
    await visit(page, bare, 390, 800)
    await write(
      page,
      '<table><thead><tr><th>Student</th><th>Quiz 1</th><th>Quiz 2</th><th>Total</th></tr></thead><tbody><tr><th>Ada</th><td colspan="2">excused</td><td>5</td></tr></tbody></table>',
      { sortable: '' },
    )
    expect(await label(page)).toEqual(['Student: Ada | Quiz 1, Quiz 2: excused | Total: 5'])
  })

  test('two rows of headings: columns with the same name have the name of their group too', async ({ page }) => {
    await visit(page, bare, 390, 800)
    await write(
      page,
      '<table><thead><tr><th rowspan="2">Student</th><th colspan="2">Fall</th><th colspan="2">Spring</th></tr><tr><th>Quiz</th><th>Essay</th><th>Quiz</th><th>Exam</th></tr></thead><tbody><tr><th>Ada</th><td>1</td><td>2</td><td>3</td><td>4</td></tr><tr><th>Bo</th><td>2</td><td>2</td><td>1</td><td>4</td></tr></tbody></table>',
      { sortable: '' },
    )
    expect((await label(page))[0]).toBe('Student: Ada | Fall, Quiz: 1 | Essay: 2 | Spring, Quiz: 3 | Exam: 4')
    await orders(page).selectOption({ label: 'Spring, Quiz, ascending' })
    expect(await page.locator('tbody th').allTextContents()).toEqual(['Bo', 'Ada'])
  })

  test('a student never moves to another group, in one tbody or in several', async ({ page }) => {
    const group = (name: string, ...rows: [string, string][]) =>
      `<tr>${name}</tr>${rows.map(([who, grade]) => `<tr><th scope="row">${who}</th><td>${grade}</td><td>x</td></tr>`).join('')}`
    for (const [title, between] of [
      ['<th colspan="3" scope="rowgroup">Section 1</th>', ''],
      ['<td colspan="3">Section 1</td>', ''],
      ['<th colspan="3">Section 1</th>', '</tbody><tbody>'],
      ['<td>Section 1</td>', ''],
      ['<th>Section 1</th><td colspan="2"></td>', ''],
      ['<th scope="rowgroup">Section 1</th><td></td><td></td>', ''],
    ] as const) {
      await visit(page, bare)
      await write(
        page,
        `<table><thead><tr><th>Student</th><th>Grade</th><th>Note</th></tr></thead><tbody>
        ${group(title, ['Cy', '70'], ['Bo', '90'])}<tr hidden><th>Gone</th><td>1</td></tr>${group('', ['Al', '80'])}${between}${group(title.replace('1', '2'), ['Zed', '60'], ['Ada', '95'])}</tbody></table>`.replaceAll(
          '<tr></tr>',
          '',
        ),
        { sortable: '', filter: '' },
      )
      await expect(count(page), title).toHaveText('5 rows')
      await sortBy(page, 'Student')
      expect(await firsts(page), title).toEqual(['Section 1', 'Al', 'Bo', 'Cy', 'Section 2', 'Ada', 'Zed'])
      await sortBy(page, 'Student')
      expect(await firsts(page), title).toEqual(['Section 1', 'Cy', 'Bo', 'Al', 'Section 2', 'Zed', 'Ada'])
      await search(page).fill('ada')
      expect(await firsts(page), title).toEqual(['Section 1', 'Section 2', 'Ada'])
    }
  })

  /** The same column in a table of the page, and from `rows`. A number is a number there. */
  const both = async (
    page: Page,
    values: (string | number)[],
    { lang = 'en', isNumber = false } = {},
    check: (way: string) => Promise<void>,
  ) => {
    for (const way of ['the page', 'rows']) {
      said = []
      await visit(page, bare)
      await page.evaluate((lang) => {
        document.documentElement.lang = lang
      }, lang)
      if (way === 'rows')
        await give(
          page,
          [
            { key: 'name', label: 'Name', name: true },
            { key: 'value', label: 'Value', number: isNumber },
          ],
          values.map((value, i) => ({ name: `r${i}`, value })),
          { sortable: '' },
        )
      else
        await write(
          page,
          column(values.map(String)).replace(
            '<th scope="col">Value',
            isNumber ? '<th scope="col" data-number>Value' : '$&',
          ),
          { sortable: '' },
        )
      await check(way)
    }
  }
  const values = (page: Page) => page.locator('tbody td').allTextContents()

  for (const [what, cells, reason, lang] of [
    ['words between numbers', [70, 'excused', 'absent', 88], 'excused'],
    ['one word', [88, 70, 9, 100, 'excused'], 'excused'],
    ['a note after a number', [88, '95 (late)', 9], '95 (late)'],
    ['a decimal comma beside numbers', [88, '9,5', 10], '9,5'],
    ['decimal commas on an English page', ['9,5', '9,25', '10,1'], '9,5'],
    ['decimal commas on a French page', ['9,5', '9,25', '10,1'], '9,5', 'fr'],
    ['a letter after a percentage', ['70% (B)', '9% (F)'], '70% (B)'],
    ['units of time', ['45 min', '1 hour'], '45 min'],
    ['units of size', ['500 MB', '2 GB'], '500 MB'],
    ['a percentage beside a share', ['95%', 0.9], undefined],
    ['marks out of different totals', ['8/10', '5/6'], '5/6'],
    ['marks beside a number', ['8/10', 9], undefined],
    ['money', ['$9.50', '$10'], '$9.50'],
    ['the mark of a note', [70, '70*'], '70*'],
    ['dates', ['9/1/2026', '30/12/2025'], '9/1/2026'],
    ['12-hour times', ['9:30', '1:15', '10:00'], '9:30'],
    ['letter grades', ['A-', 'B+', 'A'], 'A-'],
    ['letter grades and codes', ['B', 'W', 'A', 'INC'], 'B'],
    ['a letter grade and a word', ['A-', 'excused'], 'A-'],
    ['letter grades with a percentage', ['A- (82%)', 'A+ (95%)', 'A (88%)', 'excused'], 'A- (82%)'],
    ['letter grades with a mark', ['B / 75', 'A- / 82', 'A / 88'], 'B / 75'],
    ['letter grades with a mark and no sign', ['A (95%)', 'B (71%)', 'A (88%)', 'absent'], 'A (95%)'],
    ['letter grades with a note', ['A- (late)', 'A', 'B+ sent again'], 'A- (late)'],
    ['letter grades after a word', ['Final: A-', 'Final: A', 'Final: A+'], 'Final: A-'],
    ['small letter grades', ['a-', 'a', 'a+'], 'a-'],
    ['two letter grades', ['A/A-', 'A/A+', 'B/B+'], 'A/A-'],
    ['a letter grade that touches its mark', ['A-82', 'A88', 'A+95'], 'A-82'],
    ['letter grades with a star', ['A', 'A*', 'B'], 'A'],
    ['a date and a time in words', ['Dec 9 at 1:15pm', 'Jan 3 at 10:00am'], 'Dec 9 at 1:15pm'],
    ['dates with a year', ['Dec 9, 2025', 'Jan 3, 2026', 'none'], 'Dec 9, 2025'],
    ['a date beside a time', ['2026-01-09', '10:15'], '2026-01-09'],
    ['dates with a space and with a T', ['2026-01-09 23:00:00', '2026-01-09T08:00:00'], '2026-01-09 23:00:00'],
    ['times with and without a time zone', ['2026-01-09 08:00:00', '2026-01-09 07:00:00+00'], '2026-01-09 08:00:00'],
    ['ISO times with and without a time zone', ['2026-01-09T08:00Z', '2026-01-09T07:00'], '2026-01-09T08:00Z'],
    ['a date alone beside a time zone', ['2026-01-09T08:00Z', '2026-01-09'], '2026-01-09T08:00Z'],
    ['two time zones', ['2026-07-09 08:00:00-07', '2026-01-09 08:00:00-08'], '2026-07-09 08:00:00-07'],
    ['marks after the same words', ['Got 8/10', 'Got 5/6'], 'Got 8/10'],
    ['decimals after the same words', ['Score 9.5', 'Score 9.25', 'absent'], 'Score 9.5'],
    ['thousands after the same words', ['CA$900', 'CA$1,200'], 'CA$1,200'],
    ['negative numbers after the same words', ['Change -10', 'Change -5'], 'Change -10'],
    ['places', ['10th', '2nd'], '10th'],
    ['a few words before a number', ['<5', '12+'], '<5'],
  ] as [string, (string | number)[], string | undefined, string?][])
    test(`no order is certain, so there is no sort: ${what}`, async ({ page }) => {
      await both(page, cells, { lang }, async (way) => {
        await expect(heading(page, 'Name').getByRole('button'), way).toHaveCount(1)
        await expect(heading(page, 'Value').getByRole('button'), way).toHaveCount(0)
        expect(await page.locator('ubc-table select option').allTextContents()).toEqual([
          'First order',
          'Name, ascending',
          'Name, descending',
        ])
        expect(said, way).toHaveLength(1)
        expect(said[0]).toContain('“Value”')
        if (reason) expect(said[0]).toContain(`“${reason}”`)
        for (const help of ['number: true', 'sort: "otherKey"', 'data-sort']) expect(said[0]).toContain(help)
      })
    })

  test('what has a certain order sorts, and nothing warns', async ({ page }) => {
    for (const [cells, lang] of [
      [['9.25%', '9.5%', '10%', '100 %']],
      [['7.75/10', '8.25/10', '8.5/10', '10/10']],
      [['4 of 6', '5 out of 6', '6 / 6']],
      [['−2', '-1', '0', '+0.5', '3', '1,200']],
      [['9.25', '9.5', '10', '1 200.5'], 'fr'],
      [['2025-12-30', '2026-01-09', '2026-01-09T10:15']],
      [['2025-12-30 18:00:00', '2026-01-09 06:11:00', '2026-01-09 23:00:00']], // SQLite
      [
        [
          '2026-01-09',
          '2026-01-09 06:11',
          '2026-01-09 06:11:07',
          '2026-01-09 06:11:07.25',
          '2026-01-09 06:11:07.5',
          '2026-01-09 06:11:08',
        ],
      ],
      [
        [
          '2026-01-09 06:11:07+00',
          '2026-01-09 06:11:07.123456+00',
          '2026-01-09 06:11:07.5+00',
          '2026-01-09 06:12:00+00',
        ],
      ], // Postgres, as text
      [['2026-01-09T06:11Z', '2026-01-09T06:11:07Z', '2026-01-09T06:11:07.25Z', '2026-01-09T06:11:07.5Z']],
      [['09:05', '10:15', '13:00']],
      [['Room 2', 'Room 10', 'Zoo']],
      [['absent', 'excused']],
      [['A Smith', 'B Jones', 'C Lee', 'D-Day']],
      [['Aerosols at 1.5 °C', 'B cells and T cells', 'B- and T-cell receptors', 'C++ for climate models', 'Oceans']],
      [['Lab-2', 'Lab-10']],
    ] as [(string | number)[], string?][]) {
      await both(page, [...cells].reverse(), { lang }, async (way) => {
        await sortBy(page, 'Value')
        expect(await values(page), way).toEqual(cells.map(String))
        await sortBy(page, 'Value')
        expect(await values(page), way).toEqual([...cells].reverse().map(String))
        expect(said, `${way} ${cells}`).toEqual([])
      })
    }
  })

  test('a number in data is a number in every language', async ({ page }) => {
    await visit(page, bare)
    await page.evaluate(() => {
      document.documentElement.lang = 'fr'
    })
    await give(
      page,
      columns.map(({ number: _number, ...column }) => column),
      [
        { who: 'a', grade: 9.5 },
        { who: 'b', grade: 9.25 },
        { who: 'c', grade: 1.125 },
      ],
      { sortable: '' },
    )
    await sortBy(page, 'Grade')
    expect(await firsts(page)).toEqual(['c', 'b', 'a'])
    expect(said).toEqual([])
  })

  test('in a column that the app calls numbers, what cannot be read is last both ways, and a warning lists it', async ({
    page,
  }) => {
    await both(page, ['excused', 9, 100, '', '95 (late)', 80], { isNumber: true }, async (way) => {
      await sortBy(page, 'Value')
      expect(await values(page), way).toEqual(['9', '80', '100', '95 (late)', 'excused', ''])
      await sortBy(page, 'Value')
      expect(await values(page), way).toEqual(['100', '80', '9', 'excused', '95 (late)', ''])
      expect(said, way).toHaveLength(1)
      expect(said[0]).toMatch(/“excused”, “95 \(late\)”.*“Value”/)
    })
    await both(page, ['95%', '0.9', '80%'], { isNumber: true }, async () => {
      await sortBy(page, 'Value')
      expect(await values(page)).toEqual(['80%', '95%', '0.9'])
      expect(said[0]).toContain('“0.9”')
    })
  })

  test('data-sort on some of the cells is not an order, and on all of them it is', async ({ page }) => {
    for (const [cells, reason] of [
      [['<td data-sort="3.7">A-</td>', '<td data-sort="4">A</td>', '<td>B</td>'], '“B”'],
      [['<td data-sort="70">70 (late)</td>', '', '88', '9'], '“88”'],
    ] as const) {
      said = []
      await visit(page, bare)
      await write(page, column([...cells]), { sortable: '' })
      await expect(heading(page, 'Value').getByRole('button')).toHaveCount(0)
      expect(said).toEqual([expect.stringContaining(reason)])
    }
    said = []
    expect(
      (
        await order(page, [
          '<td data-sort="3.7">A-</td>',
          '<td data-sort="4">A</td>',
          '',
          '<td data-sort="">W</td>',
          '<td data-sort="3">B</td>',
        ])
      )[1],
    ).toEqual(['A', 'A-', 'B', '', 'W'])
    expect(said).toEqual([])
  })

  test('the button goes and comes with the data; the focus stays in the table, and the old sort ends', async ({
    page,
  }) => {
    await visit(page, bare)
    await give(
      page,
      columns.map(({ number: _number, ...column }) => column),
      people,
      { sortable: '', filter: '' },
    )
    await heading(page, 'Grade').getByRole('button').press('Enter')
    expect(await firsts(page)).toEqual(['Ada', 'Cy', 'Bo'])
    await give(
      page,
      null,
      people.map((row) => (row.who === 'Bo' ? { ...row, grade: 'excused' } : row)),
    )
    await expect(heading(page, 'Grade').getByRole('button')).toHaveCount(0)
    expect(await firsts(page)).toEqual(['Ada', 'Bo', 'Cy'])
    await expect(page.locator('[aria-sort]')).toHaveCount(0)
    await expect(status(page)).toHaveText('Rows are in their first order')
    await expect(heading(page, 'Student').getByRole('button')).toBeFocused()
    // The same on a phone, with a different problem in the same column.
    await give(page, null, people)
    await page.setViewportSize({ width: 390, height: 800 })
    await settle(page)
    await orders(page).selectOption({ label: 'Grade, descending' })
    await give(
      page,
      null,
      people.map((row) => (row.who === 'Ada' ? { ...row, grade: '9 (late)' } : row)),
    )
    await expect(orders(page)).toHaveValue('')
    expect(await orders(page).locator('option', { hasText: 'Grade' }).count()).toBe(0)
    expect(said).toEqual([expect.stringContaining('“excused”'), expect.stringContaining('“9 (late)”')])
  })

  /** A table of the page, whose cells hold more than words. */
  const cells = async (page: Page, html: string[], head = '<th scope="col">Value</th>') => {
    said = []
    await visit(page, bare)
    await write(page, column(html).replace('<th scope="col">Value</th>', head), { sortable: '' })
    return heading(page, 'Value').getByRole('button').count()
  }

  test('a cell with a control or a picture has no order, until data-sort gives one', async ({ page }) => {
    for (const [html, reason] of [
      [['<input value="88">', '<input value="9">'], '<input>'],
      [['70', '<input value="9">', '88'], '<input>'],
      [['<input type="checkbox" checked>', '<input type="checkbox">'], '<input>'],
      [['<label><input type="checkbox"> Sent</label>', ''], '<input> Sent'],
      [['<img alt="Late">', '<img alt="On time">'], '<img>'],
      [['<svg role="img" aria-label="Late"></svg>', 'Sent'], '<svg>'],
      [['<select><option>A<option selected>B</select>', '<select><option selected>A<option>B</select>'], '<select>'],
      [['<textarea>Good</textarea>', '<textarea>Late</textarea>'], '<textarea>'],
      [['<span role="img" aria-label="Late"></span>', '<span role="img" aria-label="Sent"></span>'], '<span>'],
      [['<progress value="7" max="10"></progress>', '<progress value="3" max="10"></progress>'], '<progress>'],
    ] as const)
      for (const head of ['<th scope="col">Value</th>', '<th scope="col" data-number>Value</th>']) {
        expect(await cells(page, [...html], head), html[0]).toBe(0)
        expect(said, html[0]).toEqual([expect.stringContaining(`“${reason}`)])
        expect(said[0]).toContain('“Value”')
        expect(said[0]).toContain('data-sort')
      }

    // The same in a part of the page that is hidden now, such as a tab.
    said = []
    await visit(page, bare)
    await host(page).evaluate((el) => {
      ;(el as HTMLElement).hidden = true
    })
    await write(page, column(['<input value="88">', '<input value="9">']), { sortable: '' })
    expect(await page.locator('.ubc-sort').allTextContents()).toEqual(['Name'])
    expect(said).toEqual([expect.stringContaining('“<input>”')])

    expect(
      await cells(
        page,
        ['88', '9', '', '100'].map((value) => `<td data-sort="${value}"><input value="${value}"></td>`),
      ),
    ).toBe(1)
    const read = () =>
      page.locator('tbody input').evaluateAll((all) => all.map((each) => (each as HTMLInputElement).value))
    await sortBy(page, 'Value')
    expect(await read()).toEqual(['9', '88', '100', ''])
    // The app keeps data-sort up to date.
    await page
      .locator('tbody input')
      .last()
      .evaluate((el) => {
        ;(el as HTMLInputElement).value = '95'
        el.closest('td')!.dataset.sort = '95'
      })
    await settle(page)
    expect(await read()).toEqual(['9', '88', '95', '100'])
    expect(said).toEqual([])
  })

  test('a picture beside words does not change the order, and a picture alone has none', async ({ page }) => {
    const names = ['Cy', 'Ada', 'Bo']
    for (const photo of [
      '<img alt="">',
      '<img alt="Photo of Ada">',
      '<svg role="img"><title>Zoe</title><text>Zoe</text></svg>',
      '<canvas>Zoe</canvas>',
    ]) {
      // The photo of Ada is beside another name in one row, so a read of it would change the order.
      expect(
        await cells(
          page,
          names.map((name, i) => (i === 1 ? name : `${photo} ${name}`)),
        ),
        photo,
      ).toBe(1)
      await sortBy(page, 'Value')
      expect(await firsts(page), photo).toEqual(['r1', 'r2', 'r0'])
      expect(await cells(page, [`${photo} 10`, '9', `9.5 ${photo}`]), photo).toBe(1)
      await sortBy(page, 'Value')
      expect(await firsts(page), photo).toEqual(['r1', 'r2', 'r0'])
      expect(said, photo).toEqual([])

      const name = /\w+/.exec(photo)![0]
      for (const html of [
        [photo, photo],
        [`${photo} Cy`, photo, 'Bo'],
        ['88', photo, '9'],
      ]) {
        expect(await cells(page, html), html.join()).toBe(0)
        expect(said, html.join()).toEqual([expect.stringContaining(`“<${name}>”`)])
      }
    }
    expect(
      await cells(page, ['<td data-sort="2"><img alt="Late"></td>', '<td data-sort="1"><img alt="Sent"></td>']),
    ).toBe(1)
    await sortBy(page, 'Value')
    expect(await firsts(page)).toEqual(['r1', 'r0'])
    expect(said).toEqual([])
  })

  test('a link, a button beside words, emphasis and what is hidden do not stop a sort', async ({ page }) => {
    expect(
      await cells(page, [
        '<a href="#b">b</a>',
        '<b>a</b> <button><svg></svg>Edit</button>',
        '<em>c</em><input type="hidden" value="7"><span hidden><input></span>',
        '<span></span>',
      ]),
    ).toBe(1)
    await sortBy(page, 'Value')
    expect(await firsts(page)).toEqual(['r1', 'r0', 'r2', 'r3'])
    expect(await cells(page, ['<b>10</b>', '<a href="#9">9</a>', '<b>8</b>.5', '<i>7</i>'])).toBe(1)
    await sortBy(page, 'Value')
    expect(await firsts(page)).toEqual(['r3', 'r2', 'r1', 'r0'])
    expect(said).toEqual([])
  })

  test('a raised or a lowered part, and lines of numbers, are never read as one number', async ({ page }) => {
    for (const [html, reason] of [
      [['70<sup>1</sup>', '88', '9'], '701'],
      [['88', '<b>70</b><sup><a href="#note">1</a></sup>'], '701'],
      [['70<sup>1</sup>/100', '88/100'], '701/100'],
      [['Quiz 1<sup>2</sup>', 'Quiz 3'], 'Quiz 12'],
      [['<sup>a</sup>70', '<sup>b</sup>9'], 'a70'],
      [['<div>8</div><div>5</div>', '9'], '8 5'],
      [['<div>70</div><div>100</div>', '<div>9</div><div>100</div>'], '70 100'],
      [['8<br>500', '900'], '8 500'],
      [['<span>8</span><span>10</span>', '<span>10</span><span>10</span>'], '810'],
    ] as const) {
      expect(await cells(page, [...html]), html[0]).toBe(0)
      expect(said, html[0]).toEqual([expect.stringContaining(`“${reason}”`)])
    }
    expect(await cells(page, ['70<sup>1</sup>', '88', '9'], '<th scope="col" data-number>Value</th>')).toBe(1)
    await sortBy(page, 'Value')
    expect(await firsts(page)).toEqual(['r2', 'r1', 'r0'])
    expect(said).toEqual([expect.stringContaining('“701”')])

    expect(
      await cells(page, [
        'H<sub>2</sub>O',
        'CO<sub>2</sub>',
        '<div>Ada</div><div>Room 12</div>',
        '<div>Ada</div><div>Room 9</div>',
      ]),
    ).toBe(1)
    await sortBy(page, 'Value')
    expect(await firsts(page)).toEqual(['r3', 'r2', 'r1', 'r0'])
    expect(said).toEqual([])
  })

  test('`sort` with a key that no row has gives no button, and a row without its value is the reason for none', async ({
    page,
  }) => {
    const [who, day] = [
      { key: 'who', label: 'Student', name: true },
      { key: 'day', label: 'Day', sort: 'startAt' },
    ]
    const rows = [
      { who: 'Ada', day: 'January 9', startsAt: '2026-01-09' },
      { who: 'Bo', day: 'December 30', startsAt: '2025-12-30' },
    ]
    await visit(page, bare)
    await give(page, [who, day], rows, { sortable: '' })
    expect(await page.locator('.ubc-sort').allTextContents()).toEqual(['Student'])
    expect(said).toEqual([expect.stringMatching(/“Day”.*startAt/)])

    for (const [last, buttons, order] of [
      [{ who: 'Cy', day: 'May 1' }, 0],
      [{ who: 'Cy', day: '' }, 1, ['Bo', 'Ada', 'Cy']],
      [{ who: 'Cy', day: 'Not sent', startsAt: null }, 1, ['Bo', 'Ada', 'Cy']],
    ] as const) {
      said = []
      await visit(page, bare)
      await give(page, [who, { ...day, sort: 'startsAt' }], [...rows, last], { sortable: '' })
      await expect(heading(page, 'Day').getByRole('button')).toHaveCount(buttons)
      expect(said).toEqual(buttons ? [] : [expect.stringContaining('“May 1”')])
      if (order) {
        await sortBy(page, 'Day')
        expect(await firsts(page)).toEqual(order)
      }
    }
  })

  test('in a column of numbers, the commonest kind of number wins, not the first', async ({ page }) => {
    await both(page, ['8/10', 95, 9, 80], { isNumber: true }, async (way) => {
      await sortBy(page, 'Value')
      expect(await values(page), way).toEqual(['9', '80', '95', '8/10'])
      expect(said, way).toEqual([expect.stringMatching(/cannot read “8\/10” as/)])
    })
  })

  test('when every sort button goes and there is no filter, the focus stays in the table', async ({ page }) => {
    const focused = () =>
      page.evaluate(() => document.activeElement!.closest('ubc-table')?.contains(document.activeElement) ?? false)
    for (const width of [1440, 390]) {
      await visit(page, bare, width, 800)
      await give(page, [{ key: 'grade', label: 'Grade' }], [{ grade: 9 }, { grade: 8 }], { sortable: '' })
      if (width > 1000) await heading(page, 'Grade').getByRole('button').focus()
      else await orders(page).focus()
      await give(page, null, [{ grade: 9 }, { grade: 'excused' }])
      await expect(page.locator('.ubc-sort')).toHaveCount(0)
      expect(await focused(), `${width}`).toBe(true)
      await expect(page.locator('table')).toBeFocused()
      // It is not a stop for the keyboard afterwards.
      await page.locator('table').evaluate((el) => el.blur())
      await expect(page.locator('table')).not.toHaveAttribute('tabindex')
    }
  })

  test('a group heading over one column does not take the place of the name of the column', async ({ page }) => {
    for (const group of [
      '<th>Exams</th><th colspan="2">Labs</th>',
      '<th scope="colgroup">Exams</th><th scope="colgroup">Lab</th><th scope="colgroup">Field</th>',
    ]) {
      await visit(page, bare, 390, 800)
      await write(
        page,
        `<table><thead><tr><th rowspan="2">Student</th>${group}</tr><tr><th>Midterm</th><th>One</th><th>Two</th></tr></thead><tbody><tr><th>Ada</th><td>1</td><td>2</td><td>3</td></tr></tbody></table>`,
        { sortable: '' },
      )
      expect((await label(page))[0]).toMatch(/^Student: Ada \| Exams, Midterm: 1 \| /)
      expect(await page.locator('.ubc-sort').allTextContents()).toEqual(['Student', 'Midterm', 'One', 'Two'])
    }
  })

  test('a gradebook: each column has the right order, or no button and a warning', async ({ page }) => {
    const head = ['Student', 'Section', 'Quiz 1', 'Final', 'Last activity', 'Sent', 'Midterm', 'Lab']
    await visit(page, bare)
    await write(
      page,
      table(head, [
        [
          'Raman, Priya',
          'CLIM 201 L10',
          '9.5',
          'A- (82%)',
          'Dec 9 at 1:15pm',
          '<input type="checkbox" aria-label="Sent">',
          '70<sup>1</sup>',
          '8/10',
        ],
        [
          'Eklund, Tomas',
          'CLIM 201 L02',
          '-',
          'A+ (95%)',
          'Dec 10 at 9:00am',
          '<input type="checkbox" aria-label="Sent" checked>',
          '88',
          'EX',
        ],
        [
          'Tanaka, Mei',
          'CLIM 201 101',
          '10',
          'B (71%)',
          'Jan 3 at 2:05pm',
          '<input type="checkbox" aria-label="Sent">',
          '9',
          '10/10',
        ],
      ]),
      { sortable: '' },
    )
    expect(await page.locator('.ubc-sort').allTextContents()).toEqual(['Student', 'Section', 'Quiz 1'])
    for (const [name, order] of [
      ['Student', ['Eklund', 'Raman', 'Tanaka']],
      ['Section', ['Tanaka', 'Eklund', 'Raman']],
      ['Quiz 1', ['Raman', 'Tanaka', 'Eklund']],
    ] as const) {
      await sortBy(page, name)
      expect(
        (await firsts(page)).map((each) => each!.split(',')[0]),
        name,
      ).toEqual(order)
    }
    expect(said).toEqual(
      ['Final', 'Last activity', 'Sent', 'Midterm', 'Lab'].map((name) =>
        expect.stringContaining(`does not sort the column “${name}”`),
      ),
    )
  })

  test('a row of totals in a tfoot stays last', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      column(['2', '1']).replace('</table>', '<tfoot><tr><th>Class average</th><td>1.5</td></tr></tfoot></table>'),
      { sortable: '' },
    )
    await sortBy(page, 'Value')
    expect(await page.locator('tr td').allTextContents()).toEqual(['1', '2', '1.5'])
    expect(said).toEqual([])
  })

  test('a second row of headings, such as the highest marks, does not take the place of the names', async ({
    page,
  }) => {
    for (const cell of ['th', 'td']) {
      await visit(page, bare, 390, 800)
      await write(
        page,
        `<table><thead><tr><th>Student</th><th>Quiz 1</th><th>Quiz 2</th></tr><tr><${cell}>Out of</${cell}><${cell}>10</${cell}><${cell}>20</${cell}></tr></thead><tbody><tr><th>Ada</th><td>8</td><td>15</td></tr></tbody></table>`,
        { sortable: '' },
      )
      expect(await label(page), cell).toEqual(['Student: Ada | Quiz 1: 8 | Quiz 2: 15'])
      await page.setViewportSize({ width: 1440, height: 800 })
      await settle(page)
      expect(await page.locator('.ubc-sort').allTextContents(), cell).toEqual(['Student', 'Quiz 1', 'Quiz 2'])
    }
  })

  test('a student with no grade at all is a student when the page says so; when nobody can tell, nothing sorts', async ({
    page,
  }) => {
    const rows = (name: string) =>
      `<table><thead><tr><th>Student</th><th>One</th><th>Two</th></tr></thead><tbody><tr>${name.replace('?', 'Cy')}<td>7</td><td>9</td></tr><tr>${name.replace('?', 'Ada')}<td></td><td></td></tr><tr>${name.replace('?', 'Bo')}<td>5</td><td>6</td></tr></tbody></table>`
    await visit(page, bare)
    await write(page, rows('<th scope="row">?</th>'), { sortable: '', filter: '' })
    await sortBy(page, 'One')
    expect(await firsts(page)).toEqual(['Bo', 'Cy', 'Ada'])
    expect(said).toEqual([])
    for (const name of ['<th>?</th>', '<td>?</td>']) {
      said = []
      await visit(page, bare)
      await write(page, rows(name), { sortable: '', filter: '' })
      await expect(page.locator('.ubc-sort')).toHaveCount(0)
      expect(said).toEqual([expect.stringMatching(/“Ada”.*scope="row".*scope="rowgroup"/)])
      await search(page).fill('ada')
      expect(await firsts(page)).toEqual(['Ada'])
    }
    await visit(page, bare)
    await give(page, columns, [{ who: 'Cy', grade: 7 }, { who: 'Ada' }, { who: 'Bo', grade: 5 }], { sortable: '' })
    await sortBy(page, 'Grade')
    expect(await firsts(page)).toEqual(['Bo', 'Cy', 'Ada'])
  })

  test('two students with the same name are two rows, with and without an id', async ({ page }) => {
    await visit(page, bare)
    await give(
      page,
      columns,
      [
        { who: 'Wei Chen', grade: 90 },
        { who: 'Wei Chen', grade: 60 },
      ],
      { sortable: '', filter: '' },
    )
    await sortBy(page, 'Grade')
    expect(await seen(page)).toEqual(['Wei Chen||60', 'Wei Chen||90'])
    await give(page, null, [{ who: 'Wei Chen', grade: 60 }])
    expect(await seen(page)).toEqual(['Wei Chen||60'])
    await search(page).fill('wei')
    await expect(count(page)).toHaveText('1 of 1 row')
  })
})

test.describe('data that comes in parts', () => {
  const nothing = (page: Page) => expect(page.locator('ubc-table .none')).toBeHidden()

  test('columns and rows can come in any order, some time apart', async ({ page }) => {
    for (const first of ['rows', 'columns']) {
      await visit(page, bare)
      await give(page, first === 'columns' ? columns : null, first === 'rows' ? people : null, { filter: '' })
      await nothing(page)
      expect(
        await host(page).evaluate((el) => [(el as Table).rows.length, (el as Table).columns.length]),
        first,
      ).toEqual(first === 'rows' ? [3, 0] : [0, 3])
      await give(page, first === 'rows' ? columns : null, first === 'columns' ? people : null)
      expect(await seen(page), first).toEqual(['Ada|Room 2|9', 'Bo|Online|100', 'Cy|Room 10|75'])
      expect(said).toEqual([])
    }
  })

  test('rows that are not a list do not take the columns away, the page does not say that there are no rows, and good rows then show', async ({
    page,
  }) => {
    for (const bad of [[['Ada', 9]], 'Ada']) {
      said = []
      await visit(page, bare)
      await give(page, columns, bad, { filter: '' })
      await expect(heading(page, 'Grade')).toBeVisible()
      await expect(page.getByText('We could not show the rows.')).toBeVisible()
      await expect(page.getByText('There are no rows yet.')).toBeHidden()
      expect(said).toHaveLength(1)
      await give(page, null, people)
      expect(await seen(page)).toHaveLength(3)
      await nothing(page)
    }
  })

  test('new rows with new columns, where a value cannot show, do not show old rows under names that they never had', async ({
    page,
  }) => {
    await visit(page, bare)
    await give(page, columns, people)
    await give(page, [{ key: 'room', label: 'Room' }], [{ room: ['a'] }, { room: 'b' }])
    await expect(heading(page, 'Room')).toBeVisible()
    expect(await seen(page)).toEqual(['', 'b'])
  })
})

test.describe('a person keeps their place', () => {
  test('the sort of a table in the page stays with its heading, and ends when the heading goes', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      table(
        ['Name', 'Grade'],
        [
          ['a', '2'],
          ['b', '1'],
          ['c', '3'],
        ],
      ),
      { sortable: '' },
    )
    await sortBy(page, 'Grade')
    await page.evaluate(() => {
      for (const row of document.querySelectorAll('tr'))
        row.children[0]!.after(
          Object.assign(document.createElement(row.closest('thead') ? 'th' : 'td'), {
            textContent: row.closest('thead') ? 'Email' : `${row.textContent.at(-1)}@x`,
          }),
        )
    })
    await settle(page)
    await expect(heading(page, 'Grade')).toHaveAttribute('aria-sort', 'ascending')
    await expect(page.locator('[aria-sort]')).toHaveCount(1)
    expect(await firsts(page)).toEqual(['b', 'a', 'c'])
    await page.evaluate(() => {
      for (const row of document.querySelectorAll('tr')) row.lastElementChild!.remove()
    })
    await settle(page)
    await expect(page.locator('[aria-sort]')).toHaveCount(0)
    expect(await firsts(page)).toEqual(['a', 'b', 'c'])
  })

  test('the focus on a sort button goes to the list of orders when the rows become blocks, and back again', async ({
    page,
  }) => {
    await visit(page, bare)
    await give(page, columns, people, { sortable: '' })
    await heading(page, 'Place').getByRole('button').focus()
    for (let i = 0; i < 2; i++) {
      await page.setViewportSize({ width: 390, height: 800 })
      await settle(page)
      await expect(orders(page)).toBeFocused()
      await page.setViewportSize({ width: 1440, height: 800 })
      await settle(page)
      await expect(heading(page, 'Place').getByRole('button')).toBeFocused()
    }
  })

  const many = (count: number): Row[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `s${i}`,
      who: `Student ${i}`,
      place: i % 3 ? 'Online' : 'Room 2',
      grade: (i * 37) % 101,
    }))

  test('new data keeps the focus, the scroll position and the selected words, sorted or not', async ({ page }) => {
    await visit(page, bare, 1440, 600)
    await give(page, columns, many(60), { sortable: '' })
    for (const sorted of [false, true]) {
      if (sorted) await sortBy(page, 'Grade')
      const line = page.locator('tbody tr', { hasText: 'Student 30' })
      const where = await line.evaluate((row: HTMLElement) => {
        row.tabIndex = -1
        row.scrollIntoView({ block: 'center' })
        row.focus({ preventScroll: true })
        getSelection()!.selectAllChildren(row.querySelector('th bdi')!)
        return row.getBoundingClientRect().top
      })
      await give(
        page,
        null,
        many(60).map((row, i) => ({ ...row, place: `New ${i}` })),
      )
      expect(
        await page.evaluate(() => [document.activeElement!.querySelector('th')!.textContent, String(getSelection())]),
      ).toEqual(['Student 30', 'Student 30'])
      expect(Math.abs((await line.evaluate((row) => row.getBoundingClientRect().top)) - where)).toBeLessThan(2)
    }
  })

  test('a row without an id is known by its name', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, [
      { who: 'Ada', grade: 1 },
      { who: 'Bo', grade: 2 },
    ])
    await page
      .locator('tbody tr')
      .nth(1)
      .evaluate((row) => {
        ;(window as unknown as { bo: Element }).bo = row
      })
    await give(page, null, [
      { who: 'New', grade: 0 },
      { who: 'Ada', grade: 1 },
      { who: 'Bo', grade: 3 },
    ])
    expect(await page.evaluate(() => (window as unknown as { bo: HTMLElement }).bo.textContent)).toBe('Bo3')
  })

  test('500 rows sort and filter quickly', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, many(500), { sortable: '', filter: '' })
    const times = await page.evaluate(async () => {
      const el = document.querySelector('ubc-table')!
      const time = (work: () => void) => {
        const start = performance.now()
        work()
        el.getBoundingClientRect()
        return performance.now() - start
      }
      const input = el.shadowRoot.querySelector('input')!
      const rows = (el as Table).rows
      // From new data to a new picture.
      const fresh = (change: (row: Row, i: number) => Row) =>
        new Promise<number>((done) => {
          const start = performance.now()
          ;(el as Table).rows = rows.map(change)
          // The element asked for this frame first, so it has drawn. The timer runs after the browser shows the frame.
          requestAnimationFrame(() => setTimeout(() => done(performance.now() - start)))
        })
      return [
        await fresh((row, i) => ({ ...row, grade: i })),
        await fresh((row, i) => ({ ...row, id: `new ${i}` })),
        await fresh((row) => row),
        time(() => el.querySelectorAll<HTMLElement>('.ubc-sort')[2]!.click()),
        time(() => el.querySelectorAll<HTMLElement>('.ubc-sort')[2]!.click()),
        time(() => {
          input.value = 'student 4'
          input.dispatchEvent(new Event('input'))
        }),
      ]
    })
    expect(await seen(page)).toHaveLength(111)
    // Two builders share this computer; a person waits for less than 400 ms. The machines of GitHub are slower: in WebKit each of the
    // six took 1.8 to 2.7 times as long as on a laptop, where the longest takes 255 ms.
    expect(Math.max(...times), times.join()).toBeLessThan(process.env.CI ? 1000 : 400)
  })
})

test.describe('in a small space', () => {
  const isStacked = (page: Page) => page.locator('table').evaluate((el) => getComputedStyle(el).display === 'block')

  test('each row is a block: its name first, then each cell beside the name of its column', async ({ page }) => {
    await visit(page, bare, 390, 844)
    // The name is not the first cell here.
    await write(
      page,
      '<table><thead><tr><th>Grade</th><th>Student</th><th>Notes from the teaching assistant</th></tr></thead><tbody><tr><td>86</td><th scope="row">Ada</th><td>Good</td></tr><tr><td>7</td><th scope="row">Bo</th><td></td></tr></tbody></table>',
    )
    expect(await isStacked(page)).toBe(true)
    const row = await page
      .locator('tbody tr')
      .first()
      .evaluate((row) =>
        [...row.children].map((cell) => {
          const { top, bottom } = cell.getBoundingClientRect()
          const range = document.createRange()
          range.selectNodeContents(cell)
          const label = getComputedStyle(cell, '::before')
          return {
            words: cell.textContent,
            top,
            bottom,
            left: range.getBoundingClientRect().left,
            label: label.content,
            start: cell.getBoundingClientRect().left,
          }
        }),
      )
    const [grade, name, notes] = row
    expect(name!.bottom).toBeLessThanOrEqual(grade!.top + 0.5)
    expect(grade!.bottom).toBeLessThanOrEqual(notes!.top + 0.5)
    expect([grade!.label, notes!.label]).toEqual(['"Grade"', '"Notes from the teaching assistant"'])
    expect(notes!.left - notes!.start).toBeGreaterThan(100) // the label has room beside the words
    expect(notes!.bottom - notes!.top).toBeGreaterThan(50) // a label of more than one line does not cover the next cell
    expect((await pageScroll(page))[0]).toBe(0)
  })

  test('the space of the table decides, not the window', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, people)
    expect(await isStacked(page)).toBe(false)
    await adjust(page, 'main { inline-size: 400px }')
    await settle(page)
    expect(await isStacked(page)).toBe(true)
    await adjust(page, 'main { inline-size: 700px }')
    await settle(page)
    expect(await isStacked(page)).toBe(false)
  })

  test('a table that does not fit its space becomes blocks too, and columns again when there is room', async ({
    page,
  }) => {
    await visit(page, bare, 700, 800)
    const long = Array.from({ length: 7 }, (_, i) => `Heading${i}isLong`)
    await write(page, table(long, [long]))
    expect(await isStacked(page)).toBe(true)
    expect((await pageScroll(page))[0]).toBe(0)
    await adjust(page, ':root { --ubc-page-width: none }')
    await page.setViewportSize({ width: 1440, height: 800 })
    await settle(page)
    expect(await isStacked(page)).toBe(false)
    await page.setViewportSize({ width: 700, height: 800 })
    await settle(page)
    expect(await isStacked(page)).toBe(true)
  })

  test('a list sorts there, and follows the headings', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, people, { sortable: '' })
    await expect(orders(page)).toBeHidden()
    await sortBy(page, 'Grade')
    await page.setViewportSize({ width: 390, height: 844 })
    await settle(page)
    expect(await orders(page).locator('option').allTextContents()).toEqual([
      'First order',
      'Student, ascending',
      'Student, descending',
      'Place, ascending',
      'Place, descending',
      'Grade, ascending',
      'Grade, descending',
    ])
    await expect(orders(page).locator('option:checked')).toHaveText('Grade, ascending')
    await orders(page).selectOption({ label: 'Place, ascending' })
    expect(await page.locator('tbody th').allTextContents()).toEqual(['Bo', 'Ada', 'Cy']) // Online, Room 2, Room 10
    await expect(status(page)).toHaveText('Sorted by Place, ascending')
    await orders(page).selectOption({ label: 'First order' })
    expect(await page.locator('tbody th').allTextContents()).toEqual(['Ada', 'Bo', 'Cy'])
    await host(page).evaluate((el) => el.removeAttribute('sortable'))
    await settle(page)
    await expect(orders(page)).toBeHidden()
  })

  test('a block has the stripe of its row, and with no stripes a line', async ({ page }) => {
    await visit(page, bare, 390, 844)
    await give(page, columns, people)
    const grounds = () =>
      page.locator('tbody tr').evaluateAll((all) => all.map((row) => getComputedStyle(row).backgroundColor))
    const [first, second, third] = await grounds()
    expect(second).not.toBe(first)
    expect(third).toBe(first)
    await adjust(page, ':root { --ubc-table-stripe: transparent; --ubc-table-line: rgb(1, 2, 3) }')
    expect(
      await page.locator('tbody tr').evaluateAll((all) => all.map((row) => getComputedStyle(row).borderBottomColor)),
    ).toEqual(Array(3).fill('rgb(1, 2, 3)'))
  })

  test('`wide` keeps the columns, in a box that scrolls by keyboard and has a name', async ({ page, browserName }) => {
    await visit(page, bare, 390, 844)
    const head = Array.from({ length: 10 }, (_, i) => `Column${i}`)
    await write(page, table(head, [head], '<caption>Every quiz</caption>'), { wide: '', sortable: '' })
    expect(await isStacked(page)).toBe(false)
    expect((await pageScroll(page))[0]).toBe(0)
    const box = page.getByRole('region', { name: 'Every quiz' })
    await box.focus()
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+ArrowRight' : 'ArrowRight')
    await expect.poll(() => box.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
    await expect(orders(page)).toBeHidden()
    await expect(heading(page, 'Column0').getByRole('button')).toBeVisible()
    await adjust(page, ':root { --ubc-page-width: none }')
    await page.setViewportSize({ width: 1900, height: 844 })
    await settle(page)
    await expect(page.getByRole('region')).toHaveCount(0)
  })
})

test.describe('the names stay in place while a table scrolls', () => {
  const box = (page: Page) => page.locator('ubc-table .box')
  const scrollTo = async (page: Page, share: number) => {
    await box(page).evaluate((el, share) => {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) * share * (getComputedStyle(el).direction === 'rtl' ? -1 : 1)
    }, share)
    await settle(page)
  }
  /** How far the first cell of each row is from the edge of the box where a line of text starts, and how wide the names are. */
  const names = (page: Page) =>
    page.locator('ubc-table').evaluate((el) => {
      const box = el.shadowRoot!.querySelector('.box')!
      const outer = box.getBoundingClientRect()
      const isRight = getComputedStyle(box).direction === 'rtl'
      const cells = [...el.querySelector('table')!.rows].map((row) => row.cells[0]!.getBoundingClientRect())
      return {
        from: cells.map((cell) => Math.abs(Math.round(isRight ? outer.right - cell.right : cell.left - outer.left))),
        width: Math.max(...cells.map((cell) => cell.width)),
        box: outer.width,
      }
    })
  const quizzes = (who: string[]) =>
    table(
      ['Student', ...Array.from({ length: 10 }, (_, i) => `Week ${i + 1}`)],
      who.map((name) => [name, ...Array.from({ length: 10 }, () => '4')]),
    )
  const wide = async (page: Page, css = '', width = 390, who = ['Priya Raman', 'Tomas Eklund', 'Mei Tanaka']) => {
    await visit(page, bare, width, 800)
    await adjust(page, css)
    await write(
      page,
      quizzes(who).replace('</table>', '<tfoot><tr><th scope="row">Class average</th><td>4</td></tr></tfoot></table>'),
      { wide: '', sortable: '' },
    )
  }

  test('each name, the corner and the name of a foot stay at the start edge, from left to right and from right to left', async ({
    page,
  }) => {
    for (const direction of ['ltr', 'rtl']) {
      await wide(page)
      await page.evaluate((direction) => {
        document.documentElement.dir = direction
      }, direction)
      await settle(page)
      for (const share of [0, 0.5, 1]) {
        await scrollTo(page, share)
        expect((await names(page)).from, `${direction} ${share}`).toEqual([0, 0, 0, 0, 0])
      }
      expect((await pageScroll(page))[0]).toBe(0)
    }
  })

  test('the caption stays in place too, and a long one wraps in the box', async ({ page }) => {
    for (const caption of ['Every quiz', 'Every quiz of the term, with the class average '.repeat(4)]) {
      await visit(page, bare, 390)
      await write(page, quizzes(['Ada']).replace('<table>', `<table><caption>${caption}</caption>`), { wide: '' })
      for (const share of [0, 0.5, 1]) {
        await scrollTo(page, share)
        const [words, outer] = await page.locator('caption').evaluate((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return [range.getBoundingClientRect(), document.querySelector('ubc-table')!.getBoundingClientRect()].map(
            ({ left, right }) => ({ left, right }),
          )
        })
        expect(Math.abs(words!.left - outer!.left), `${share}`).toBeLessThan(1)
        expect(words!.right).toBeLessThanOrEqual(outer!.right + 1)
      }
    }
  })

  test('a table with no names of rows scrolls as before, and one that fits has nothing in place', async ({ page }) => {
    await visit(page, bare, 390)
    await write(page, quizzes(['Ada']).replace('<th scope="row">Ada</th>', '<td>Ada</td>'), { wide: '' })
    await scrollTo(page, 1)
    expect((await names(page)).from[1]).toBeGreaterThan(100)
    await wide(page, ':root { --ubc-page-width: none }', 1900)
    expect(
      await page
        .locator('tbody th')
        .first()
        .evaluate((el) => getComputedStyle(el).position),
    ).toBe('static')
  })

  for (const mode of ['light', 'dark', 'forced colours'] as const)
    test(`nothing shows through the names or the corner, ${mode}`, async ({ page, browserName }) => {
      test.skip(mode === 'forced colours' && browserName === 'webkit', 'WebKit has no forced colours')
      await page.emulateMedia(mode === 'forced colours' ? { forcedColors: 'active' } : { colorScheme: mode })
      const half = 'rgb(200 40 40 / 0.5)'
      for (const css of [
        '',
        `:root { --ubc-table-stripe: ${half} }`,
        `:root { --ubc-table-first-column-background: ${half}; --ubc-table-first-row-background: ${half} }`,
        ':root { --ubc-table-stripe: transparent }',
      ]) {
        await wide(page, css)
        await scrollTo(page, 0.5)
        // A person's own colours replace ours, so a picture of our colours must go too: dark words on it are lost.
        if (mode === 'forced colours')
          expect(
            await page
              .locator('[data-ubc-name]')
              .evaluateAll((all) => [...new Set(all.map((cell) => getComputedStyle(cell).backgroundImage))]),
          ).toEqual(['none'])
        const areas = await page.locator('tr > :first-child').evaluateAll((cells) =>
          cells.map((cell) => {
            const { left, top, width, height } = cell.getBoundingClientRect()
            return {
              x: Math.ceil(left),
              y: Math.ceil(top) + 3,
              width: Math.floor(width) - 5,
              height: Math.floor(height) - 6,
            }
          }),
        )
        const look = async () => {
          const all: string[] = []
          for (const clip of areas) all.push((await page.screenshot({ clip })).toString('base64'))
          return all
        }
        // The cells under the names are full of black marks, then they are gone. The picture of the names is the same.
        await adjust(
          page,
          `${css} :is(td, thead th:not(:first-child)) { box-shadow: inset 0 0 0 100px #000 !important; background: #000 !important }`,
        )
        const marked = await look()
        await adjust(page, `${css} :is(td, thead th:not(:first-child)) { visibility: hidden }`)
        await settle(page)
        expect(
          (await look()).map((each, i) => each === marked[i]),
          css,
        ).toEqual([true, true, true, true, true])
      }
    })

  /** The red, green, blue and alpha of each pixel of a picture. */
  const levels = async (page: Page, picture: Buffer) => {
    const blank = await page.context().newPage() // the policy of our page blocks a picture in a data: address
    const found = await blank.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas').getContext('2d')!
      canvas.drawImage(image, 0, 0)
      return [...canvas.getImageData(0, 0, image.width, image.height).data]
    }, picture.toString('base64'))
    await blank.close()
    return found
  }

  test('a name has the same background as its row, so the stripe is whole', async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await wide(page)
      for (const at of [0, 1]) {
        const cells = await page
          .locator('tbody tr')
          .nth(at)
          .locator('th, td')
          .evaluateAll((all) =>
            all.slice(0, 2).map((cell) => {
              const { left, top } = cell.getBoundingClientRect()
              return { x: Math.ceil(left) + 1, y: Math.ceil(top) + 3, width: 3, height: 3 }
            }),
          )
        const [name, cell] = [await page.screenshot({ clip: cells[0]! }), await page.screenshot({ clip: cells[1]! })]
        // The name has its stripe in a gradient, and a browser draws that with dots that are one level of 255 lighter or darker.
        const [one, other] = [await levels(page, name), await levels(page, cell)]
        expect(
          Math.max(...one.map((level, i) => Math.abs(level - other[i]!))),
          `${colorScheme} ${at}`,
        ).toBeLessThanOrEqual(1)
      }
    }
  })

  test('a line at the edge of the names shows only while the table is scrolled, and one value changes it', async ({
    page,
  }) => {
    await wide(page, ':root { --ubc-table-scrolled-line: rgb(1, 2, 3) }')
    const line = () =>
      page
        .locator('tbody th')
        .first()
        .evaluate((el) => {
          const { content, borderInlineEndWidth, borderInlineEndStyle, borderInlineEndColor } = getComputedStyle(
            el,
            '::after',
          )
          return content === 'none' ? null : `${borderInlineEndWidth} ${borderInlineEndStyle} ${borderInlineEndColor}`
        })
    expect(await line()).toBeNull()
    await scrollTo(page, 0.5)
    await expect.poll(line).toBe('2px solid rgb(1, 2, 3)')
    await scrollTo(page, 0)
    await expect.poll(line).toBeNull()
  })

  test('at 320 px there is room for two more columns, and a name of any length wraps', async ({ page }) => {
    await visit(page, compare, 320, 800)
    const whole = await page.locator('ubc-table').evaluate((el) => {
      const box = el.shadowRoot!.querySelector('.box')!.getBoundingClientRect()
      const [name, ...others] = [...el.querySelector('tbody tr')!.children].map((cell) => cell.getBoundingClientRect())
      return others.filter((cell) => cell.left >= name!.right - 1 && cell.right <= box.right + 1).length
    })
    expect(whole).toBeGreaterThanOrEqual(2)
    await wide(page, '', 320, ['w'.repeat(2000), 'Bartholomew Featherstonehaugh', 'Ada'])
    const { width, box: space } = await names(page)
    expect(width).toBeLessThanOrEqual(space * 0.41)
    expect((await pageScroll(page))[0]).toBe(0)
    await scrollTo(page, 1)
    expect((await names(page)).from[1]).toBe(0)
  })

  test('when the names would take too much of the box, they scroll away again', async ({ page }) => {
    for (const [width, stays] of [
      [320, false],
      [1280, true],
    ] as const) {
      await wide(page, ':root { font-size: 200% }', width)
      await scrollTo(page, 1)
      const { from } = await names(page)
      if (stays) expect(from[1]).toBe(0)
      else expect(from[1]).toBeGreaterThan(50)
    }
  })

  test('what gets the focus is never behind the names, with Tab and Shift+Tab', async ({ page, browserName }) => {
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab' // Safari goes to links only with Option
    for (const direction of ['ltr', 'rtl']) {
      await wide(page)
      await page.evaluate((direction) => {
        document.documentElement.dir = direction
        for (const cell of document.querySelectorAll('tbody tr:first-child td')) cell.innerHTML = '<a href="#">4</a>'
        document.querySelector('tbody th')!.innerHTML = '<a href="#">Priya</a>'
      }, direction)
      await settle(page)
      const focused = () =>
        page.evaluate(() => {
          const cell = document.activeElement!.closest<HTMLTableCellElement>('th, td')
          const name = cell?.parentElement!.firstElementChild
          if (!cell || cell === name) return null
          // The ring is a part of the thing that has the focus: 3 px, 3 px away, or inside a sort button.
          const ring = document.activeElement!.localName === 'a' ? 6 : 0
          const [a, b] = [document.activeElement!.getBoundingClientRect(), name!.getBoundingClientRect()]
          const outer = document.querySelector('ubc-table')!.getBoundingClientRect()
          const isRight = document.documentElement.dir === 'rtl'
          return {
            what: `${cell.localName} ${cell.cellIndex}`,
            isBehind: isRight ? a.right + ring > b.left + 0.5 : a.left - ring < b.right - 0.5,
            isOutside: isRight ? a.left < outer.left - 1 : a.right > outer.right + 1,
          }
        })
      await heading(page, 'Student').getByRole('button').focus()
      const seen = new Set<string>()
      for (const key of [tab, `Shift+${tab}`])
        for (let i = 0; i < 21; i++) {
          await page.keyboard.press(key)
          await settle(page)
          const state = await focused()
          if (!state) continue
          seen.add(state.what)
          expect(state, `${direction} ${key}`).toMatchObject({ isBehind: false, isOutside: false })
        }
      expect(seen.size, direction).toBe(20) // ten sort buttons and ten links
    }
  })

  test('a heading over the whole table stays in view, and a heading over the names and more lets the names go', async ({
    page,
  }) => {
    await visit(page, bare, 390)
    const head = (first: string) =>
      `<table><thead><tr>${first}</tr><tr><th>Student</th><th>Email</th>${'<th>Week</th>'.repeat(9)}</tr></thead><tbody><tr><th colspan="11">Section 1</th></tr><tr><th>Ada</th><td>a@x</td>${'<td>4</td>'.repeat(9)}</tr></tbody></table>`
    await write(page, head('<th colspan="11">Climate Science 201</th>'), { wide: '' })
    for (const share of [0, 0.5, 1]) {
      await scrollTo(page, share)
      const found = await page
        .locator('thead tr:first-child th, tbody tr:first-child th, tbody tr:last-child th')
        .evaluateAll((cells) =>
          cells.map((cell) => {
            const range = document.createRange()
            range.selectNodeContents(cell)
            return Math.round(
              range.getBoundingClientRect().left - document.querySelector('ubc-table')!.getBoundingClientRect().left,
            )
          }),
        )
      for (const left of found) expect(left, `${share}`).toBeGreaterThanOrEqual(0)
      for (const left of found) expect(left, `${share}`).toBeLessThan(20)
    }
    await write(page, head('<th colspan="2">About</th><th colspan="9">Fall</th>'), { wide: '' })
    await scrollTo(page, 1)
    expect((await names(page)).from.at(-1)).toBeGreaterThan(100)
  })

  test('a mouse that presses a half covered input does not move the table under it', async ({ page }) => {
    await wide(page)
    await page
      .locator('tbody tr:first-child td')
      .first()
      .evaluate((cell) => {
        cell.innerHTML = '<input aria-label="Grade" size="6">'
      })
    await settle(page)
    const input = page.locator('tbody input')
    await box(page).evaluate((el) => {
      el.scrollLeft = 40
    })
    await settle(page)
    const { x, y, width, height } = (await input.boundingBox())!
    await page.mouse.move(x + width - 5, y + height / 2)
    await page.mouse.down()
    await expect(input).toBeFocused()
    expect(await box(page).evaluate((el) => el.scrollLeft)).toBe(40)
    await page.mouse.up()
    await input.blur()
    await heading(page, 'Week 10').getByRole('button').focus()
    await box(page).evaluate((el) => {
      el.scrollLeft = 40
    })
    await input.focus() // as the keyboard does
    await settle(page)
    expect(await box(page).evaluate((el) => el.scrollLeft)).toBeLessThan(40)
  })

  test('not on a stage, and not on paper', async ({ page }) => {
    const look = () =>
      page
        .locator('tbody th')
        .first()
        .evaluate((el) => [getComputedStyle(el).position, getComputedStyle(el, '::after').content])
    await wide(page)
    await scrollTo(page, 0.5)
    expect(await look()).toEqual(['sticky', '""'])
    await page.emulateMedia({ media: 'print' })
    expect(await look()).toEqual(['static', 'none'])
    await page.emulateMedia({ media: 'screen' })
    await visit(page, stage, 390)
    await write(page, quizzes(['Ada']), { wide: '' })
    expect((await look())[0]).toBe('static')
  })
})

test.describe('what a screen reader gets', () => {
  for (const [width, name] of [
    [1440, 'with columns'],
    [390, 'as blocks'],
  ] as const)
    test(`the table, its name, its rows and its cells, ${name}`, async ({ page }) => {
      await visit(page, bare, width)
      await write(
        page,
        table(
          ['Student', 'Grade'],
          [
            ['Ada', '86'],
            ['Bo', '70'],
          ],
          '<caption>Report</caption>',
        ),
        { sortable: '', filter: '' },
      )
      const found = page.getByRole('table', { name: 'Report' })
      await expect(found).toHaveCount(1)
      const cell = width === 390 ? '/Grade\\s?86/' : '"86"'
      await expect(found.getByRole('rowgroup').last()).toMatchAriaSnapshot(`
        - rowgroup:
          - row:
            - rowheader ${width === 390 ? '/^Student\\s?Ada$/' : '"Ada"'}
            - cell ${cell}
          - row:
            - rowheader ${width === 390 ? '/^Student\\s?Bo$/' : '"Bo"'}
            - cell
      `)
      const headings = found.getByRole('columnheader')
      await expect(headings).toHaveCount(width === 390 ? 0 : 2) // as blocks, each cell says the name of its column
      await search(page).fill('ada')
      await expect(found.getByRole('row')).toHaveCount(width === 390 ? 1 : 2)
    })

  test('each part says its role itself, because a browser can forget it when the part is a block', async ({ page }) => {
    await visit(page, bare, 390)
    await write(page, table(['Student', 'Grade'], [['Ada', '86']]))
    const roles = await page
      .locator('table, table *')
      .evaluateAll((all) => all.map((part) => `${part.localName} ${part.getAttribute('role')}`))
    expect(roles).toEqual([
      'table table',
      'thead rowgroup',
      'tr row',
      'th columnheader',
      'th columnheader',
      'tbody rowgroup',
      'tr row',
      'th rowheader',
      'td cell',
    ])
  })

  test('a role that the page gave stays', async ({ page }) => {
    await visit(page, bare)
    await write(page, '<table role="grid"><tr><td role="gridcell">a</td></tr></table>')
    await expect(page.getByRole('grid').getByRole('gridcell')).toHaveCount(1)
  })
})

test.describe('the link to a file', () => {
  test('it is an ordinary link that says what it is', async ({ page }) => {
    await visit(page, bare)
    await write(page, column(['1']), { download: '/results.csv' })
    const link = page.getByRole('link', { name: 'Download all rows (CSV)' })
    await expect(link).toHaveAttribute('href', '/results.csv')
    await host(page).evaluate((el) => el.setAttribute('download', '/export?format=1'))
    await expect(page.getByRole('link', { name: 'Download all rows', exact: true })).toBeVisible()
    expect(said).toEqual([])
  })

  test('an address that runs a script is not a link', async ({ page }) => {
    await visit(page, bare)
    for (const address of ['javascript:alert(1)', 'data:text/html,hi', '']) {
      await write(page, column(['1']), { download: address })
      await expect(page.locator('ubc-table a'), address).toBeHidden()
      expect(await page.locator('ubc-table a').getAttribute('href')).toBeNull()
    }
    expect(said).toEqual([expect.stringContaining('has a download that is not an address')])
  })
})

test.describe('on a stage', () => {
  test('it fills the page like a plain table, with no controls', async ({ page }) => {
    for (const [width, height] of windows) {
      await visit(page, stage, width, height)
      await host(page).evaluate((el) => {
        for (const name of ['sortable', 'filter']) el.setAttribute(name, '')
        el.setAttribute('download', '/a.csv')
      })
      await settle(page)
      await expect(page.locator('ubc-table button:visible, ubc-table input:visible, ubc-table a:visible')).toHaveCount(
        0,
      )
      await expectFitted(page, `${width} x ${height}`)
      const look = () =>
        page.locator('table').evaluate((el) => {
          const { fontSize } = getComputedStyle(el)
          const { width, height } = el.getBoundingClientRect()
          return [parseFloat(fontSize), Math.round(width), Math.round(height)]
        })
      const inside = await look()
      await page.evaluate(() => {
        const el = document.querySelector('ubc-table')!
        el.replaceWith(el.querySelector('table')!)
      })
      await settle(page)
      expect(await look(), `${width}`).toEqual(inside)
    }
  })

  test('it asks the stage to fit again when its rows change, and the stage says how many are left', async ({
    page,
  }) => {
    await visit(page, stage)
    await page.evaluate(() => {
      let count = 0
      document.addEventListener('ubc-refit', () => {
        document.title = String(++count)
      })
    })
    const more = Array.from({ length: 40 }, (_, i) => ({ s: `${i}`, r: 'Room' }))
    await give(
      page,
      [
        { key: 's', label: 'Section', name: true },
        { key: 'r', label: 'Room' },
      ],
      more,
    )
    await expect(page).toHaveTitle('1')
    await expect(page.locator('ubc-stage .more:visible').first()).toHaveText(/^\d+ more below\. Scroll to see them\.$/)
    await give(page, null, more)
    await expect(page).toHaveTitle('1') // nothing is new
    expect((await pageScroll(page))[1]).toBe(0)
  })
})

test.describe('the example pages', () => {
  for (const path of pages)
    for (const colorScheme of ['light', 'dark'] as const)
      test(`${path}, ${colorScheme}: axe finds nothing, and it fits, wide and on a phone`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await visit(page, path)
        if (path === stage)
          await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), colorScheme)
        for (const width of [1440, 390, 320]) {
          await page.setViewportSize({ width, height: 900 })
          await settle(page)
          expect((await pageScroll(page))[0], `${width}`).toBe(0)
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, `${width}`).toEqual([])
        }
        if (path !== grades) return
        await search(page).fill('nobody')
        for (const width of [320, 1440]) {
          await page.setViewportSize({ width, height: 900 })
          await settle(page)
          expect(
            (await new AxeBuilder({ page }).withTags(wcag).analyze()).violations,
            `nothing found, ${width}`,
          ).toEqual([])
        }
      })

  for (const path of pages)
    test(`${path} is a page to copy, and its table is there without the script`, async ({ page }) => {
      await visit(page, path)
      const html = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
      expect(html).toContain('<link rel="stylesheet" href="/ui/theme.css">')
      expect(html).toContain('<script type="module" src="/ui/ubc.js"></script>')
      expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
      expect(said).toEqual([])
      const rows = (await seen(page)).length
      expect(rows).toBeGreaterThan(4)
      if (path === data) return // a script has the rows
      await visit(page, path, 320, 800, false)
      expect(await seen(page)).toHaveLength(rows)
      expect((await pageScroll(page))[0]).toBe(0)
    })

  test('with the text spacing of WCAG 1.4.12 nothing is cut off, wide and at 320 px', async ({ page }) => {
    for (const path of [grades, compare, bookings, data])
      for (const width of [1440, 320]) {
        await visit(page, path, width)
        await adjust(page, spacing)
        await page.locator('ubc-table').evaluate((el, css) => {
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(css)
          el.shadowRoot!.adoptedStyleSheets.push(sheet)
        }, spacing)
        await settle(page)
        expect((await pageScroll(page))[0], `${path} ${width}`).toBe(0)
        const cut = await page
          .locator('ubc-table')
          .locator('th:visible, td:visible, button:visible, label:visible, .count:visible, a:visible')
          .evaluateAll((all) =>
            all
              .filter(
                (el) =>
                  el.clientWidth > 0 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1),
              )
              .map((el) => el.outerHTML),
          )
        expect(cut, `${path} ${width}`).toEqual([])
      }
  })

  test('each thing to press is at least 44 px high, and its focus ring is whole and visible', async ({ page }) => {
    for (const path of [grades, compare, bookings])
      for (const width of [1440, 320]) {
        await visit(page, path, width)
        await page.keyboard.press('Tab')
        const found = await page
          .locator('ubc-table')
          .locator('button:visible, input:visible, select:visible, .tools a:visible')
          .evaluateAll((all) =>
            all.map((el) => {
              el.focus()
              const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(el)
              const box = (el.closest('ubc-table') ?? (el.getRootNode() as ShadowRoot).host).shadowRoot!.querySelector(
                '.box',
              )!
              if (el.classList.contains('ubc-sort'))
                el.closest('th')!.scrollIntoView({ inline: 'center', block: 'center' })
              const [inner, outer] = [el.getBoundingClientRect(), box.getBoundingClientRect()]
              const room = parseFloat(outlineOffset) + 3
              const isCut =
                getComputedStyle(box).overflowX === 'auto' &&
                (inner.top - room < outer.top - 0.1 || inner.left - room < outer.left - 0.1)
              return {
                height: Math.round(inner.height * 10) / 10,
                ring: `${outlineStyle} ${outlineWidth}`,
                isCut,
                what: el.textContent,
              }
            }),
          )
        expect(found.length).toBeGreaterThan(0)
        for (const each of found) expect(each, `${path} ${width}`).toMatchObject({ ring: 'solid 3px', isCut: false })
        expect(
          found.filter(({ height }) => height < 44),
          `${path} ${width}`,
        ).toEqual([])
      }
  })

  test('text of 200% still fits', async ({ page }) => {
    for (const path of [grades, compare, data]) {
      await visit(page, path, 1280)
      await adjust(page, ':root { font-size: 200% }')
      await settle(page)
      expect((await pageScroll(page))[0], path).toBe(0)
    }
  })
})

test('rows with no columns warn also when the table moved in the meantime', async ({ page }) => {
  await visit(page, bare)
  await host(page).evaluate((el) => {
    ;(el as Table).rows = [{ a: 1 }]
  })
  await page.waitForTimeout(100)
  await host(page).evaluate((el) => {
    el.parentElement!.append(el)
  })
  await page.waitForTimeout(1300)
  expect(said).toHaveLength(1)
  expect(said[0]).toContain('has rows and no columns')
})

test.describe('two columns with one label', () => {
  test('from data, each sorts by itself, and the sort stays with its column', async ({ page }) => {
    await visit(page, bare)
    const two: Column[] = [
      { key: 'who', label: 'Student', name: true },
      { key: 'first', label: 'Quiz', number: true },
      { key: 'second', label: 'Quiz', number: true },
    ]
    const rows = [
      { who: 'Ada', first: 1, second: 9 },
      { who: 'Bo', first: 3, second: 7 },
      { who: 'Cy', first: 2, second: 8 },
    ]
    await give(page, two, rows, { sortable: '' })
    const quiz = (at: number) => page.getByRole('columnheader', { name: 'Quiz', exact: true }).nth(at)
    await quiz(0).getByRole('button').click()
    await settle(page)
    expect(await firsts(page)).toEqual(['Ada', 'Cy', 'Bo'])
    await expect(quiz(0)).toHaveAttribute('aria-sort', 'ascending')
    await quiz(1).getByRole('button').click()
    await settle(page)
    expect(await firsts(page)).toEqual(['Bo', 'Cy', 'Ada'])
    await expect(quiz(0)).not.toHaveAttribute('aria-sort')
    await give(page, [two[0], two[2], two[1]], null) // the columns change places
    expect(await firsts(page)).toEqual(['Bo', 'Cy', 'Ada'])
    await expect(quiz(0)).toHaveAttribute('aria-sort', 'ascending')
    expect(said).toEqual([])
  })

  test('in the HTML, neither has a sort button, and the console names them', async ({ page }) => {
    await visit(page, bare)
    await write(
      page,
      table(
        ['Student', 'Quiz', 'Quiz'],
        [
          ['Ada', '1', '9'],
          ['Bo', '3', '7'],
        ],
      ),
      { sortable: '' },
    )
    await expect(heading(page, 'Student').getByRole('button')).toHaveCount(1)
    await expect(page.locator('ubc-table .ubc-sort')).toHaveCount(1)
    expect(said).toHaveLength(1)
    expect(said[0]).toContain(
      'has more than one column with the heading “Quiz”, so none of them sorts. Give each its own words.',
    )
  })
})

test('new columns that the old rows have no value for show no row, until their rows come', async ({ page }) => {
  await visit(page, bare)
  await give(page, columns, people, { filter: '' })
  await give(page, [{ key: 'room', label: 'Room' }], null)
  await expect(heading(page, 'Room')).toBeVisible()
  expect(await seen(page)).toEqual([])
  await expect(page.locator('ubc-table .none')).toBeHidden() // the rows can still come
  await give(page, null, [{ room: 'Room 2' }])
  expect(await seen(page)).toEqual(['Room 2'])
})

test('a sort and a search in one table leave the other table of the page as it is', async ({ page }) => {
  await visit(page, bare)
  await page.evaluate(() => document.querySelector('main')!.append(document.createElement('ubc-table')))
  const [one, two] = [host(page).nth(0), host(page).nth(1)]
  for (const each of [one, two])
    await each.evaluate(
      (el, [columns, rows]) => {
        el.setAttribute('sortable', '')
        el.setAttribute('filter', '')
        Object.assign(el, { columns, rows })
      },
      [columns, people] as const,
    )
  await settle(page)
  const names = (each: typeof one) => each.locator('tbody tr:visible th').allTextContents()
  await one.getByRole('button', { name: 'Grade' }).click()
  await one.getByRole('searchbox').fill('room')
  expect(await names(one)).toEqual(['Ada', 'Cy'])
  await two.getByRole('button', { name: 'Student' }).click()
  await two.getByRole('button', { name: 'Student' }).click()
  expect(await names(two)).toEqual(['Cy', 'Bo', 'Ada'])
  await expect(two.getByRole('searchbox')).toHaveValue('')
  await expect(two.locator('.count')).toHaveText('3 rows')
  await expect(one.locator('.count')).toHaveText('2 of 3 rows')
  await expect(one.locator('[aria-sort]')).toHaveText('Grade')
  expect(await names(one)).toEqual(['Ada', 'Cy'])
})

test('words that the page changes while a person searches are found', async ({ page }) => {
  await visit(page, bare)
  await write(page, column(['one', 'two']), { filter: '' })
  await search(page).fill('three')
  expect(await seen(page)).toEqual([])
  await page.evaluate(() => {
    document.querySelector('tbody td')!.textContent = 'three'
  })
  await settle(page)
  expect(await seen(page)).toEqual(['r0|three'])
})

test('words that the page changes just before a sort are found', async ({ page }) => {
  await visit(page, bare)
  await write(page, column(['one', 'two']), { sortable: '', filter: '' })
  await search(page).fill('one')
  await page.evaluate(() => {
    document.querySelector('tbody td')!.textContent = 'three'
    document.querySelector<HTMLElement>('.ubc-sort')!.click()
  })
  expect(await seen(page)).toEqual([])
  await expect(count(page)).toHaveText('0 of 2 rows')
})

test('a search that ends after its table left the page is not said', async ({ page }) => {
  await visit(page, bare)
  await give(page, columns, people, { filter: '' })
  await search(page).fill('ada')
  const words = await host(page).evaluate(async (el) => {
    el.remove()
    await new Promise((done) => setTimeout(done, 1200)) // it says the result after 1,000 ms
    return el.shadowRoot!.querySelector('.voice')!.textContent
  })
  expect(words).toBe('')
})

test('it draws nothing more for its own changes, also after it left the page and came back', async ({ page }) => {
  await visit(page, bare)
  await write(page, column(['b', 'c', 'a']), { sortable: '', filter: '' }) // each press moves rows
  /** Each drawing asks for one frame, so this counts them. */
  const framesAfter = (work: 'sort' | 'search') => () =>
    host(page).evaluate(async (el, work) => {
      const real = window.requestAnimationFrame
      let frames = 0
      window.requestAnimationFrame = (run) => {
        frames++
        return real(run)
      }
      if (work === 'sort') el.querySelectorAll<HTMLElement>('.ubc-sort')[1]!.click()
      else {
        const input = el.shadowRoot!.querySelector('input')!
        input.value = 'r' // it is in each row, so the table keeps its height
        input.dispatchEvent(new Event('input'))
      }
      await new Promise((done) => setTimeout(done, 200))
      window.requestAnimationFrame = real
      return frames
    }, work)
  // A poll, because WebKit can report the size of the table once more, and that asks for a frame too.
  await expect.poll(framesAfter('sort')).toBe(0)
  await host(page).evaluate((el) => {
    const parent = el.parentElement!
    for (let i = 0; i < 3; i++) {
      el.remove()
      parent.append(el)
    }
  })
  await settle(page)
  await expect.poll(framesAfter('sort')).toBe(0)
  await expect.poll(framesAfter('search')).toBe(0)
  await sortBy(page, 'Name')
  await expect(heading(page, 'Name')).toHaveAttribute('aria-sort', 'ascending') // one press is one step
})

test('when the app takes the search away, each row is there again', async ({ page }) => {
  await visit(page, bare)
  await give(page, columns, people, { filter: '' })
  await search(page).fill('ada')
  expect(await firsts(page)).toEqual(['Ada'])
  await host(page).evaluate((el) => el.removeAttribute('filter'))
  await settle(page)
  await expect(search(page)).toBeHidden()
  expect(await firsts(page)).toEqual(['Ada', 'Bo', 'Cy'])
})

test('a person who types slowly hears the result once, and not in the middle', async ({ page }) => {
  await visit(page, bare)
  await give(page, columns, people, { filter: '' })
  await page.evaluate(() => {
    const status = document.querySelector('ubc-table')!.shadowRoot.querySelector('.voice')!
    const log = ((window as unknown as { log: string[] }).log = [] as string[])
    new MutationObserver(() => status.textContent && log.push(status.textContent)).observe(status, { childList: true })
  })
  await search(page).pressSequentially('room', { delay: 400 }) // longer than the 1,000 ms that a result waits
  await expect(status(page)).toHaveText('2 of 3 rows')
  expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual(['2 of 3 rows'])
})

test('blocks become columns again when new rows need less space', async ({ page }) => {
  await visit(page, bare, 700, 800)
  const long = Array.from({ length: 7 }, (_, i) => `Heading${i}isLong`)
  await write(page, table(long, [long]))
  await expect(page.locator('table')).toHaveAttribute('data-ubc-stacked')
  await page.locator('table').evaluate((el) => {
    for (const row of (el as HTMLTableElement).rows) while (row.cells.length > 2) row.deleteCell(-1)
  })
  await settle(page)
  await expect(page.locator('table')).not.toHaveAttribute('data-ubc-stacked')
})

for (const [what, spoil] of [
  ['writes over', 'words'],
  ['empties', 'nothing'],
] as const)
  test(`a page that ${what} a cell from the data: the words of the data come back, and new rows show`, async ({
    page,
  }) => {
    await visit(page, bare)
    await give(page, columns, people)
    const before = await seen(page)
    await page
      .locator('ubc-table tbody td')
      .first()
      .evaluate((cell, spoil) => {
        if (spoil === 'words') cell.textContent = 'mine'
        else cell.replaceChildren()
      }, spoil)
    await settle(page)
    expect(await seen(page)).toEqual(before)
    await give(page, columns, [people[1]!, people[0]!])
    expect(await seen(page)).toEqual([before[1], before[0]])
    expect(said).toEqual([])
  })

test('a link that the page puts in a cell from the data stays, and gets the new words', async ({ page }) => {
  await visit(page, bare)
  await give(page, columns, people)
  const cell = page.locator('ubc-table tbody td').first()
  await cell.evaluate((el) => {
    const link = Object.assign(document.createElement('a'), { href: '#there', textContent: el.textContent })
    el.replaceChildren(link)
  })
  await settle(page)
  await give(page, columns, [{ ...people[0]!, place: 'Room 9' }, ...people.slice(1)])
  await expect(cell.locator('a[href="#there"]')).toHaveText('Room 9')
})

test('a press on a heading of a table in a cell sorts that table, and leaves the one around it', async ({ page }) => {
  await visit(page, bare)
  await page.evaluate(() => {
    const inner = `<ubc-table sortable id="inner"><table><thead><tr><th>Day</th></tr></thead><tbody><tr><td>Tue</td></tr><tr><td>Mon</td></tr></tbody></table></ubc-table>`
    document.querySelector('ubc-table')!.outerHTML =
      `<ubc-table sortable id="outer"><table><thead><tr><th>Name</th><th>Days</th></tr></thead><tbody><tr><td>Bo</td><td>${inner}</td></tr><tr><td>Ada</td><td>none</td></tr></tbody></table></ubc-table>`
  })
  await settle(page)
  const words = (rows: string) =>
    page.locator(rows).evaluateAll((all) => all.map((row) => (row as HTMLTableRowElement).cells[0]!.textContent.trim()))
  await page.locator('#inner th button').click()
  await settle(page)
  expect(said).toEqual([])
  expect(await words('#inner tbody tr')).toEqual(['Mon', 'Tue'])
  expect(await words('#outer > table > tbody > tr')).toEqual(['Bo', 'Ada'])
  await page.locator('#outer > table > thead th button').first().click()
  await settle(page)
  expect(await words('#outer > table > tbody > tr')).toEqual(['Ada', 'Bo'])
  expect(said).toEqual([])
})

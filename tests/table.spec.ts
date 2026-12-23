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
const sortBy = async (page: Page, name: string) => { await heading(page, name).getByRole('button').click(); await settle(page) }
const status = (page: Page) => page.locator('ubc-table .status')
const count = (page: Page) => page.locator('ubc-table .count')

/** The words of the rows that a person sees, one string for each row. */
const seen = (page: Page) => page.locator('ubc-table tbody tr:visible').evaluateAll((rows) =>
  rows.map((row) => [...(row as HTMLTableRowElement).cells].map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim()).join('|')))
/** The first words of each row that a person sees. */
const firsts = async (page: Page) => (await seen(page)).map((row) => row.split('|')[0])

/** Puts HTML inside the element, as a server does. */
const write = async (page: Page, html: string, attributes: Record<string, string> = {}) => {
  await host(page).evaluate((el, [html, attributes]) => {
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
    el.innerHTML = html
  }, [html, attributes] as const)
  await settle(page)
}
/** Gives the element its data, as an app does. */
const give = async (page: Page, columns: unknown, rows: unknown, attributes: Record<string, string> = {}) => {
  await host(page).evaluate((el, [columns, rows, attributes]) => {
    for (const [name, value] of Object.entries(attributes as Record<string, string>)) el.setAttribute(name, value)
    if (columns !== null) (el as Table).columns = columns as Column[]
    if (rows !== null) (el as Table).rows = rows as Row[]
  }, [columns, rows, attributes] as const)
  await settle(page)
}

const table = (head: string[], rows: string[][], extra = '') => `<table>${extra}<thead><tr>${head.map((words) => `<th scope="col">${words}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(([first, ...others]) => `<tr><th scope="row">${first}</th>${others.map((words) => (words.startsWith('<td') ? words : `<td>${words}</td>`)).join('')}</tr>`).join('')}</tbody></table>`
const column = (values: string[]) => table(['Name', 'Value'], values.map((value, i) => [`r${i}`, value]))
const columns: Column[] = [{ key: 'who', label: 'Student', name: true }, { key: 'place', label: 'Place' }, { key: 'grade', label: 'Grade', number: true }]
const people: Row[] = [{ id: 'a', who: 'Ada', place: 'Room 2', grade: 9 }, { id: 'b', who: 'Bo', place: 'Online', grade: 100 }, { id: 'c', who: 'Cy', place: 'Room 10', grade: 75 }]

test.describe('its data', () => {
  test('a table in the page and a table from data end as the same table', async ({ page }) => {
    const look = () => page.locator('table').evaluate((el) => {
      const read = (part: Element): unknown => [part.localName, ...['scope', 'role', 'data-number', 'data-ubc-label'].map((name) => part.getAttribute(name)), part.children.length && !part.matches('th, td') ? [...part.children].map(read) : part.textContent]
      return read(el)
    })
    await visit(page, bare)
    await give(page, columns, people, { sortable: '' })
    const fromData = await look()
    expect(await seen(page)).toEqual(['Ada|Room 2|9', 'Bo|Online|100', 'Cy|Room 10|75'])
    await expect(heading(page, 'Grade')).toHaveAttribute('scope', 'col')
    await expect(page.getByRole('rowheader', { name: 'Ada' })).toHaveAttribute('scope', 'row')

    await visit(page, bare)
    await write(page, table(['Student', 'Place', 'Grade'], people.map(({ who, place, grade }) => [who, place, grade].map(String))).replace('<th scope="col">Grade', '<th scope="col" data-number>Grade'), { sortable: '' })
    expect(await look()).toEqual(fromData)
    expect(said).toEqual([])
  })

  test('data keeps the caption and the foot of the table in the page, and replaces its rows', async ({ page }) => {
    await visit(page, bare)
    await write(page, `${table(['Old'], [['old']], '<caption>Grades</caption>').replace('</table>', '<tfoot><tr><th>All</th><td>3</td></tr></tfoot></table>')}`)
    await give(page, columns, people)
    await expect(page.getByRole('table', { name: 'Grades' })).toHaveCount(1)
    expect(await seen(page)).toHaveLength(3)
    expect(await page.locator('table').evaluate((el) => [...el.children].map((part) => part.localName))).toEqual(['caption', 'thead', 'tbody', 'tfoot'])
    await expect(page.getByText('Old', { exact: true })).toHaveCount(0)
  })

  test('data that was set before the script loaded is kept', async ({ page }) => {
    await page.addInitScript(([columns, people]) => {
      addEventListener('DOMContentLoaded', () => Object.assign(document.querySelector('ubc-table')!, { columns, rows: people }), { capture: true })
    }, [columns, people] as const)
    await visit(page, bare)
    expect(await seen(page)).toHaveLength(3)
  })

  test('a table with no thead and no scope gets both, so its headings are headings', async ({ page }) => {
    await visit(page, bare)
    await write(page, '<table><tr><th>Gas</th><th>Share</th></tr><tr><th>Ozone</th><td>1</td></tr></table>', { sortable: '' })
    await expect(heading(page, 'Gas').getByRole('button')).toHaveCount(1)
    expect(await page.locator('thead tr').count()).toBe(1)
    await expect(page.getByRole('rowheader', { name: 'Ozone' })).toHaveAttribute('scope', 'row')
  })

  test('the app cannot change the data without giving it again', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, people)
    expect(await host(page).evaluate((el) => {
      const { rows, columns } = el as Table
      rows[0]!.who = 'Changed'
      columns.pop()
      return [(el as Table).rows[0]!.who, (el as Table).columns.length]
    })).toEqual(['Ada', 3])
  })

  test('data of the wrong shape warns once and keeps the last good table', async ({ page }) => {
    for (const [name, value, warning] of [
      ['columns', 'who', 'columns must be a list'],
      ['columns', [{ key: 'who' }], 'columns must be a list'],
      ['columns', [columns[0], columns[0]], 'each with its own key'],
      ['columns', [{ key: 'who', label: 'Student', number: 'yes' }], 'columns must be a list'],
      ['rows', { who: 'Ada' }, 'rows must be a list of objects'],
      ['rows', [['Ada', 5]], 'rows must be a list of objects'],
      ['rows', [{ who: { first: 'Ada' } }], 'not a string or a number'],
    ] as const) {
      said = []
      await visit(page, bare)
      await give(page, columns, people)
      for (let i = 0; i < 2; i++) await give(page, name === 'columns' ? value : null, name === 'rows' ? value : null)
      expect(said, JSON.stringify(value)).toHaveLength(1)
      expect(said[0]).toContain(warning)
      expect(await seen(page)).toEqual(['Ada|Room 2|9', 'Bo|Online|100', 'Cy|Room 10|75'])
      expect(await host(page).evaluate((el) => [(el as Table).rows.length, (el as Table).columns.length])).toEqual([3, 3])
    }
    said = []
    await visit(page, bare)
    await give(page, null, people)
    expect(said).toEqual([expect.stringContaining('has rows and no columns')])
  })

  test('a value that is missing is an empty cell, and other values of a row do not matter', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, [{ who: 'Ada', place: null, tags: ['x'] }])
    expect(await seen(page)).toEqual(['Ada||'])
    expect(said).toEqual([])
  })

  test('people’s words are words: HTML, Arabic, emoji, nothing, and 2,000 characters with no space', async ({ page }) => {
    const words = ['<img src=x onerror=alert(1)>', 'مرحبا (5)', '👩🏽‍🔬 🇨🇦', '', 'w'.repeat(2000)]
    await visit(page, bare, 320, 640)
    await give(page, columns, words.map((place, i) => ({ who: `r${i}`, place, grade: i })), { sortable: '', filter: '' })
    expect(await page.locator('tbody td:first-of-type').evaluateAll((all) => all.map((cell) => cell.textContent))).toEqual(words)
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
  test('one press sorts, the next reverses, the third gives the first order; the state is in aria-sort and said', async ({ page }) => {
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
    const [shape, ground] = await button.evaluate((el) => [getComputedStyle(el, '::after').backgroundColor, getComputedStyle(document.body).backgroundColor])
    expect(contrast(shape!, ground!)).toBeGreaterThan(3)
  })

  test('numbers sort as numbers, words by language, and an empty cell is last both ways', async ({ page }) => {
    await visit(page, bare)
    for (const [values, up, down] of [
      [['10', '9', '', '1,000', '-2', '9.5'], ['-2', '9', '9.5', '10', '1,000', ''], ['1,000', '10', '9.5', '9', '-2', '']],
      [['Week 10', 'week 2', '–', 'Étude', 'Zoo', 'eel'], ['eel', 'Étude', 'week 2', 'Week 10', 'Zoo', '–'], ['Zoo', 'Week 10', 'week 2', 'Étude', 'eel', '–']],
      [['78%', '100%', '9%'], ['9%', '78%', '100%'], ['100%', '78%', '9%']],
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
    for (const [lang, order] of [['en', ['Åsa', 'Zoë']], ['sv', ['Zoë', 'Åsa']], ['not a language', ['Åsa', 'Zoë']]] as const) {
      await page.evaluate((lang) => { document.documentElement.lang = lang }, lang)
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
    await write(page, column(['<td data-sort="2026-01-09">January 9</td>', '<td data-sort="">Not sent</td>', '<td data-sort="2025-12-30">December 30</td>']), { sortable: '' })
    await sortBy(page, 'Value')
    expect(await page.locator('tbody td').allTextContents()).toEqual(['December 30', 'January 9', 'Not sent'])

    await visit(page, bare)
    await give(page, [{ key: 'day', label: 'Day', sort: 'date' }], [{ day: 'January 9', date: '2026-01-09' }, { day: 'December 30', date: '2025-12-30' }], { sortable: '' })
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

  test('the page can change its own table while it is sorted, and the first order still comes back', async ({ page }) => {
    await visit(page, bare)
    await write(page, table(['Name', 'Value'], [['c', '3'], ['a', '1'], ['b', '2']]), { sortable: '' })
    await sortBy(page, 'Name')
    await page.evaluate(() => {
      const body = document.querySelector('tbody')!
      body.insertRow().innerHTML = '<th scope="row">aa</th><td>9</td>'
      body.rows[1]!.remove() // b
    })
    await settle(page)
    expect(await firsts(page)).toEqual(['a', 'aa', 'c'])
    await page.locator('tbody td').first().evaluate((cell) => { cell.previousElementSibling!.textContent = 'z' })
    await settle(page)
    expect(await firsts(page)).toEqual(['aa', 'c', 'z'])
    await sortBy(page, 'Name')
    await sortBy(page, 'Name')
    expect(await firsts(page)).toEqual(['c', 'z', 'aa'])
  })

  test('each group of rows sorts alone, and a row that is not data keeps its place', async ({ page }) => {
    await visit(page, bare)
    await write(page, `<table><thead><tr><th>Name</th></tr></thead>
      <tbody><tr><th scope="rowgroup">Tuesday</th></tr><tr><td>b</td></tr><tr hidden><td>secret</td></tr><tr><td>a</td></tr></tbody>
      <tbody><tr><td>d</td></tr><tr><td>c</td></tr></tbody></table>`, { sortable: '' })
    for (const order of [['Tuesday', 'a', 'b', 'c', 'd'], ['Tuesday', 'b', 'a', 'd', 'c'], ['Tuesday', 'b', 'a', 'd', 'c']]) {
      await sortBy(page, 'Name')
      expect(await seen(page)).toEqual(order)
    }
    await expect(page.getByText('secret')).toBeHidden()
  })

  test('grouped headings sort by the lowest one, and a heading with a link or no words has no button', async ({ page }) => {
    await visit(page, bare)
    await write(page, `<table><thead><tr><th rowspan="2">Name</th><th colspan="2">Grades</th><th rowspan="2"><a href="#">Help</a></th><td rowspan="2"></td></tr><tr><th>One</th><th>Two</th></tr></thead>
      <tbody><tr><td>a</td><td>1</td><td>4</td><td></td><td></td></tr><tr><td>b</td><td>2</td><td>3</td><td></td><td></td></tr></tbody></table>`, { sortable: '' })
    expect(await page.locator('.ubc-sort').allTextContents()).toEqual(['Name', 'One', 'Two'])
    await sortBy(page, 'Two')
    expect(await firsts(page)).toEqual(['b', 'a'])
    expect(said).toEqual([])
  })

  test('what it cannot sort, it leaves as it is and says why', async ({ page }) => {
    await visit(page, bare)
    await write(page, '<table><thead><tr><th>Day</th><th>Time</th></tr></thead><tr><td rowspan="2">Tuesday</td><td>9</td></tr><tr><td>8</td></tr></table>', { sortable: '', filter: '' })
    await expect(page.locator('.ubc-sort')).toHaveCount(0)
    await expect(search(page)).toBeHidden()
    expect(said).toEqual([expect.stringContaining('has a cell with rowspan')])
    said = []
    await visit(page, bare)
    await write(page, '<table><tr><td>a</td></tr></table>', { sortable: '' })
    expect(said).toEqual([expect.stringContaining('has no headings')])
  })

  test('without the attribute again, the table is the first table', async ({ page }) => {
    await visit(page, bare)
    const html = table(['Name', 'Value'], [['b', '1'], ['a', '2']])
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
  const rows = [['José García', 'Room 214'], ['Ada Lee', 'Online'], ['Zoë Chan', 'Room 118'], ['Jose Ruiz', 'online']]
  const start = async (page: Page) => { await visit(page, bare); await write(page, table(['Name', 'Place'], rows), { filter: '' }) }

  test('it finds words in any cell, with no regard to capitals, accents or spaces around them', async ({ page }) => {
    await start(page)
    await expect(count(page)).toHaveText('4 rows')
    for (const [query, found] of [['jose', ['José García', 'Jose Ruiz']], ['ONLINE', ['Ada Lee', 'Jose Ruiz']], ['  room   2 ', ['José García']], ['Zoé', ['Zoë Chan']], ['', rows.map(([name]) => name)]] as const) {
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
    const stripes = () => page.locator('tbody tr:visible').evaluateAll((all) => all.map((row) => (getComputedStyle(row).backgroundColor === 'rgba(0, 0, 0, 0)' ? '-' : '#')).join(''))
    expect(await stripes()).toBe('-#')
    await sortBy(page, 'Place')
    expect(await firsts(page)).toEqual(['Zoë Chan', 'José García'])
    expect(await stripes()).toBe('-#')
  })

  test('it says the result once, after the person stops typing', async ({ page }) => {
    await start(page)
    await page.evaluate(() => {
      const status = document.querySelector('ubc-table')!.shadowRoot!.querySelector('.status')!
      const log = ((window as unknown as { log: string[] }).log = [] as string[])
      new MutationObserver(() => log.push(status.textContent!)).observe(status, { childList: true, characterData: true, subtree: true })
    })
    await expect(status(page)).toHaveRole('status')
    await search(page).pressSequentially('jose', { delay: 80 })
    await expect(count(page)).toHaveText('2 of 4 rows') // the words on the screen do not wait
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual([])
    await expect(status(page)).toHaveText('2 of 4 rows')
    await search(page).pressSequentially('x')
    await expect(status(page)).toHaveText('No row has “josex”.')
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toHaveLength(2)
    await expect(page.locator('ubc-table .count[role], ubc-table .count[aria-live]')).toHaveCount(0)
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
    await page.locator('tbody tr').first().evaluate((row: HTMLElement) => { row.hidden = true })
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
    await give(page, null, people.map((row) => ({ ...row, place: row.who === 'Cy' ? 'Online' : 'Room 1' })))
    expect(await firsts(page)).toEqual(['Cy'])
    await expect(count(page)).toHaveText('1 of 3 rows')
    // The page can change its table and the filter can run before the next drawing.
    await write(page, table(['Name'], [['Ada'], ['Bo']]))
  })
})

test.describe('a person keeps their place', () => {
  const many = (count: number): Row[] => Array.from({ length: count }, (_, i) => ({ id: `s${i}`, who: `Student ${i}`, place: i % 3 ? 'Online' : 'Room 2', grade: (i * 37) % 101 }))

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
      await give(page, null, many(60).map((row, i) => ({ ...row, place: `New ${i}` })))
      expect(await page.evaluate(() => [document.activeElement!.querySelector('th')!.textContent, String(getSelection())])).toEqual(['Student 30', 'Student 30'])
      expect(Math.abs((await line.evaluate((row) => row.getBoundingClientRect().top)) - where)).toBeLessThan(2)
    }
  })

  test('a row without an id is known by its name', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, [{ who: 'Ada', grade: 1 }, { who: 'Bo', grade: 2 }])
    await page.locator('tbody tr').nth(1).evaluate((row) => { (window as unknown as { bo: Element }).bo = row })
    await give(page, null, [{ who: 'New', grade: 0 }, { who: 'Ada', grade: 1 }, { who: 'Bo', grade: 3 }])
    expect(await page.evaluate(() => (window as unknown as { bo: HTMLElement }).bo.textContent)).toBe('Bo3')
  })

  test('500 rows sort and filter quickly', async ({ page }) => {
    await visit(page, bare)
    await give(page, columns, many(500), { sortable: '', filter: '' })
    const times = await page.evaluate(async () => {
      const el = document.querySelector('ubc-table')!
      const time = (work: () => void) => { const start = performance.now(); work(); el.getBoundingClientRect(); return performance.now() - start }
      const input = el.shadowRoot!.querySelector('input')!
      return [
        time(() => el.querySelectorAll<HTMLElement>('.ubc-sort')[2]!.click()),
        time(() => el.querySelectorAll<HTMLElement>('.ubc-sort')[2]!.click()),
        time(() => { input.value = 'student 4'; input.dispatchEvent(new Event('input')) }),
      ]
    })
    expect(await seen(page)).toHaveLength(111)
    expect(Math.max(...times), times.join()).toBeLessThan(400) // two builders share this computer; a person waits for less than this
  })
})

test.describe('in a small space', () => {
  const isStacked = (page: Page) => page.locator('table').evaluate((el) => getComputedStyle(el).display === 'block')

  test('each row is a block: its name first, then each cell beside the name of its column', async ({ page }) => {
    await visit(page, bare, 390, 844)
    // The name is not the first cell here.
    await write(page, '<table><thead><tr><th>Grade</th><th>Student</th><th>Notes from the teaching assistant</th></tr></thead><tbody><tr><td>86</td><th scope="row">Ada</th><td>Good</td></tr><tr><td>7</td><th scope="row">Bo</th><td></td></tr></tbody></table>')
    expect(await isStacked(page)).toBe(true)
    const row = await page.locator('tbody tr').first().evaluate((row) => [...row.children].map((cell) => {
      const { top, bottom } = cell.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(cell)
      const label = getComputedStyle(cell, '::before')
      return { words: cell.textContent, top, bottom, left: range.getBoundingClientRect().left, label: label.content, start: cell.getBoundingClientRect().left }
    }))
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

  test('a table that does not fit its space becomes blocks too, and columns again when there is room', async ({ page }) => {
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
    expect(await orders(page).locator('option').allTextContents()).toEqual(['First order', 'Student, ascending', 'Student, descending', 'Place, ascending', 'Place, descending', 'Grade, ascending', 'Grade, descending'])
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
    const grounds = () => page.locator('tbody tr').evaluateAll((all) => all.map((row) => getComputedStyle(row).backgroundColor))
    const [first, second, third] = await grounds()
    expect(second).not.toBe(first)
    expect(third).toBe(first)
    await adjust(page, ':root { --ubc-table-stripe: transparent; --ubc-table-line: rgb(1, 2, 3) }')
    expect(await page.locator('tbody tr').evaluateAll((all) => all.map((row) => getComputedStyle(row).borderBottomColor))).toEqual(Array(3).fill('rgb(1, 2, 3)'))
  })

  test('`scroll` keeps the columns, in a box that scrolls by keyboard and has a name', async ({ page, browserName }) => {
    await visit(page, bare, 390, 844)
    const head = Array.from({ length: 10 }, (_, i) => `Column${i}`)
    await write(page, table(head, [head], '<caption>Every quiz</caption>'), { scroll: '', sortable: '' })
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

test.describe('what a screen reader gets', () => {
  for (const [width, name] of [[1440, 'with columns'], [390, 'as blocks']] as const)
    test(`the table, its name, its rows and its cells, ${name}`, async ({ page }) => {
      await visit(page, bare, width)
      await write(page, table(['Student', 'Grade'], [['Ada', '86'], ['Bo', '70']], '<caption>Report</caption>'), { sortable: '', filter: '' })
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
    const roles = await page.locator('table, table *').evaluateAll((all) => all.map((part) => `${part.localName} ${part.getAttribute('role')}`))
    expect(roles).toEqual(['table table', 'thead rowgroup', 'tr row', 'th columnheader', 'th columnheader', 'tbody rowgroup', 'tr row', 'th rowheader', 'td cell'])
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
      await host(page).evaluate((el) => { for (const name of ['sortable', 'filter']) el.setAttribute(name, ''); el.setAttribute('download', '/a.csv') })
      await settle(page)
      await expect(page.locator('ubc-table button:visible, ubc-table input:visible, ubc-table a:visible')).toHaveCount(0)
      await expectFitted(page, `${width} x ${height}`)
      const look = () => page.locator('table').evaluate((el) => {
        const { fontSize } = getComputedStyle(el)
        const { width, height } = el.getBoundingClientRect()
        return [parseFloat(fontSize), Math.round(width), Math.round(height)]
      })
      const inside = await look()
      await page.evaluate(() => { const el = document.querySelector('ubc-table')!; el.replaceWith(el.querySelector('table')!) })
      await settle(page)
      expect(await look(), `${width}`).toEqual(inside)
    }
  })

  test('it asks the stage to fit again when its rows change, and the stage says how many are left', async ({ page }) => {
    await visit(page, stage)
    await page.evaluate(() => { let count = 0; document.addEventListener('ubc-refit', () => { document.title = String(++count) }) })
    const more = Array.from({ length: 40 }, (_, i) => ({ s: `${i}`, r: 'Room' }))
    await give(page, [{ key: 's', label: 'Section', name: true }, { key: 'r', label: 'Room' }], more)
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
        if (path === stage) await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), colorScheme)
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
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, `nothing found, ${width}`).toEqual([])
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
        await page.locator('ubc-table').evaluate((el, css) => { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); el.shadowRoot!.adoptedStyleSheets.push(sheet) }, spacing)
        await settle(page)
        expect((await pageScroll(page))[0], `${path} ${width}`).toBe(0)
        const cut = await page.locator('ubc-table').locator('th:visible, td:visible, button:visible, label:visible, .count:visible, a:visible').evaluateAll((all) =>
          all.filter((el) => el.clientWidth > 0 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)).map((el) => el.outerHTML))
        expect(cut, `${path} ${width}`).toEqual([])
      }
  })

  test('each thing to press is at least 44 px high, and its focus ring is whole and visible', async ({ page }) => {
    for (const path of [grades, compare, bookings])
      for (const width of [1440, 320]) {
        await visit(page, path, width)
        await page.keyboard.press('Tab')
        const found = await page.locator('ubc-table').locator('button:visible, input:visible, select:visible, .tools a:visible').evaluateAll((all) => all.map((el) => {
          el.focus()
          const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(el)
          const box = (el.closest('ubc-table') ?? (el.getRootNode() as ShadowRoot).host).shadowRoot!.querySelector('.box')!
          if (el.classList.contains('ubc-sort')) el.closest('th')!.scrollIntoView({ inline: 'center', block: 'center' })
          const [inner, outer] = [el.getBoundingClientRect(), box.getBoundingClientRect()]
          const room = parseFloat(outlineOffset) + 3
          const isCut = getComputedStyle(box).overflowX === 'auto' && (inner.top - room < outer.top - 0.1 || inner.left - room < outer.left - 0.1)
          return { height: Math.round(inner.height * 10) / 10, ring: `${outlineStyle} ${outlineWidth}`, isCut, what: el.textContent }
        }))
        expect(found.length).toBeGreaterThan(0)
        for (const each of found) expect(each, `${path} ${width}`).toMatchObject({ ring: 'solid 3px', isCut: false })
        expect(found.filter(({ height }) => height < 44), `${path} ${width}`).toEqual([])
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

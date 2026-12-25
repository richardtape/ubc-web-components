// A menu in a cell is not a part of its words. ubc-menu is not defined here: its closed <details> is enough to show what a table reads.
import { expect, test, type Page } from '@playwright/test'
import { settle, visit } from './look.ts'

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
})

const menu = (about: string) => `<form method="post" action="/students"><ubc-menu about="${about}"><details><summary>Actions</summary><ul>
  <li><button name="action" value="rename">Rename</button></li>
  <li><button name="action" value="copy">Copy</button></li>
  <li><button name="action" value="delete" data-asks="Delete ${about}?">Delete</button></li>
</ul></details></ubc-menu></form>`
const open = (about: string) => `<a href="/students/${about}">Open</a> ${menu(about)}`
const people = [['Cy', '75'], ['Ada', '9'], ['Bo', '100']] as const

/** A table of students. `cell` writes the last column, and `grade` the Grade column. */
const table = (cell: (name: string) => string, { grade = (words: string, _name: string) => words, headings = ['Student', 'Grade', 'Manage'] } = {}) =>
  `<table><thead><tr>${headings.map((words) => `<th scope="col">${words}</th>`).join('')}</tr></thead>
  <tbody>${people.map(([name, mark]) => `<tr><th scope="row">${name}</th><td>${grade(mark, name)}</td><td>${cell(name)}</td></tr>`).join('')}</tbody></table>`

const show = async (page: Page, html: string, width = 1440, attributes = ['sortable', 'filter']) => {
  await visit(page, 'tests/table/index.html', width)
  await page.locator('ubc-table').evaluate((el, [html, attributes]) => {
    for (const name of attributes) el.setAttribute(name.split('=')[0]!, name.split('=')[1] ?? '')
    el.innerHTML = html as string
  }, [html, attributes] as const)
  await settle(page)
}

const search = (page: Page) => page.getByRole('searchbox', { name: 'Find in this table' })
const heading = (page: Page, name: string) => page.getByRole('columnheader', { name, exact: true })
const rows = (page: Page) => page.locator('ubc-table tbody tr:visible')
const names = (page: Page) => page.locator('ubc-table tbody tr:visible th').allTextContents()
/** The name of the column that each cell of the first row shows as a block. */
const labels = (page: Page) => page.locator('tbody tr').first().locator('th, td').evaluateAll((all) => all.map((cell) => cell.getAttribute('data-ubc-label')))

test('a search for "delete" finds no row, and one for "open" finds each', async ({ page }) => {
  await show(page, table(open))
  // A menu that is open is not read either.
  await page.locator('summary').first().click()
  for (const word of ['delete', 'rename', 'copy', 'actions']) {
    await search(page).fill(word)
    await expect(rows(page), word).toHaveCount(0)
  }
  await search(page).fill('open')
  await expect(rows(page)).toHaveCount(3)
  expect(said).toEqual([])
})

test('a column sorts by its own words when each cell has a menu too', async ({ page }) => {
  await show(page, table(open, { grade: (words, name) => `${words} ${menu(`the grade of ${name}`)}` }))
  await heading(page, 'Grade').getByRole('button').click()
  await expect(heading(page, 'Grade')).toHaveAttribute('aria-sort', 'ascending')
  expect(await names(page)).toEqual(['Ada', 'Cy', 'Bo'])
  expect(said).toEqual([])
})

test('a column of only menus has no sort button, and its heading is right', async ({ page }) => {
  await show(page, table(menu))
  await expect(heading(page, 'Manage')).toHaveText('Manage')
  await expect(heading(page, 'Manage').getByRole('button')).toHaveCount(0)
  await expect(heading(page, 'Grade').getByRole('button')).toHaveCount(1)
  // The buttons of a menu are controls with no words, so the table says why, as for any such cell.
  expect(said).toEqual([expect.stringContaining('does not sort the column “Manage”')])
})

test('on a phone the blocks have the right headings beside a menu', async ({ page }) => {
  await show(page, table(menu, { headings: ['Student', `Grade ${menu('the grades')}`, 'Manage'] }), 390)
  await expect(page.locator('table')).toHaveAttribute('data-ubc-stacked', '')
  expect(await labels(page)).toEqual(['Student', 'Grade', 'Manage'])
  const orders = await page.getByRole('combobox', { name: 'Sort by' }).locator('option').allTextContents()
  expect(orders).toEqual(['First order', 'Student, ascending', 'Student, descending'])
})

test('a table from rows is as before', async ({ page }) => {
  await visit(page, 'tests/table/index.html')
  await page.locator('ubc-table').evaluate((el) => {
    el.setAttribute('sortable', '')
    el.setAttribute('filter', '')
    Object.assign(el, {
      columns: [{ key: 'who', label: 'Student', name: true }, { key: 'note', label: 'Note' }],
      rows: [{ who: 'Cy', note: '<ubc-menu>Delete</ubc-menu>' }, { who: 'Ada', note: 'Open' }],
    })
  })
  await settle(page)
  // Data is words, also when the words look like a menu.
  await search(page).fill('delete')
  await expect(rows(page)).toHaveCount(1)
  await search(page).fill('')
  await heading(page, 'Student').getByRole('button').click()
  expect(await names(page)).toEqual(['Ada', 'Cy'])
  expect(said).toEqual([])
})

// `download` is the address of a file that the server makes, so the table puts no words of a cell into it.
test('what download gives is as before', async ({ page }) => {
  await show(page, table(open), 1440, ['sortable', 'filter', 'download=/results.csv'])
  const link = page.getByRole('link', { name: 'Download all rows (CSV)', exact: true })
  await expect(link).toHaveAttribute('href', '/results.csv')
  await search(page).fill('ada')
  await expect(link).toHaveAttribute('href', '/results.csv')
  await expect(link).toHaveText('Download all rows (CSV)')
})

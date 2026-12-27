// A menu in a cell is not a part of its words, before its script comes and after.
import { expect, test, type Page } from '@playwright/test'
import { settle, visit } from './look.ts'

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
})

const menu = (
  about: string,
) => `<form method="post" action="/students"><ubc-menu about="${about}"><details><summary>Actions</summary><ul>
  <li><button name="action" value="rename">Rename</button></li>
  <li><button name="action" value="copy">Copy</button></li>
  <li><button name="action" value="delete" data-asks="Delete ${about}?">Delete</button></li>
</ul></details></ubc-menu></form>`
const open = (about: string) => `<a href="/students/${about}">Open</a> ${menu(about)}`
const people = [
  ['Cy', '75'],
  ['Ada', '9'],
  ['Bo', '100'],
] as const

/** A table of students. `cell` writes the last column, and `grade` the Grade column. */
const table = (
  cell: (name: string) => string,
  { grade = (words: string, _name: string) => words, headings = ['Student', 'Grade', 'Manage'] } = {},
) =>
  `<table><thead><tr>${headings.map((words) => `<th scope="col">${words}</th>`).join('')}</tr></thead>
  <tbody>${people.map(([name, mark]) => `<tr><th scope="row">${name}</th><td>${grade(mark, name)}</td><td>${cell(name)}</td></tr>`).join('')}</tbody></table>`

const show = async (page: Page, html: string, width = 1440, attributes = ['sortable', 'filter']) => {
  await visit(page, 'tests/table/index.html', width)
  await page.locator('ubc-table').evaluate(
    (el, [html, attributes]) => {
      for (const name of attributes) el.setAttribute(name.split('=')[0]!, name.split('=')[1] ?? '')
      el.innerHTML = html as string
    },
    [html, attributes] as const,
  )
  await settle(page)
}

/** The script of the menu waits until the function that this gives is called. Call it before the page opens the table. */
async function holdMenu(page: Page) {
  await visit(page, 'tests/table/index.html') // it makes the routes, and the one below comes before them
  let come = () => {}
  const wait = new Promise<void>((done) => {
    come = done
  })
  await page.route('**/ui/menu.js', async (route) => {
    await wait
    await route.fallback()
  })
  return come
}
/** Puts the table in the page that is open. */
const fill = async (page: Page, html: string) => {
  await page.locator('ubc-table').evaluate((el, html) => {
    for (const name of ['sortable', 'filter']) el.setAttribute(name, '')
    el.innerHTML = html
  }, html)
  await settle(page)
}

const search = (page: Page) => page.getByRole('searchbox', { name: 'Find in this table' })
const heading = (page: Page, name: string) => page.getByRole('columnheader', { name, exact: true })
const rows = (page: Page) => page.locator('ubc-table tbody tr:visible')
const names = (page: Page) => page.locator('ubc-table tbody tr:visible th').allTextContents()
/** The name of the column that each cell of the first row shows as a block. */
const labels = (page: Page) =>
  page
    .locator('tbody tr')
    .first()
    .locator('th, td')
    .evaluateAll((all) => all.map((cell) => cell.getAttribute('data-ubc-label')))

test('a search for "delete" finds no row, and one for "open" finds each', async ({ page }) => {
  await holdMenu(page)
  await fill(page, table(open))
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
  expect(said).toEqual([])
})

/** A menu with no button, as when each action leads to a page. */
const links = (about: string) => `<ubc-menu about="${about}"><details><summary>Actions</summary><ul>
  <li><a href="/students/${about}/rename">Rename</a></li>
  <li><a href="/students/${about}/copy">Copy</a></li>
</ul></details></ubc-menu>`
const manage = (page: Page) => heading(page, 'Manage').getByRole('button')

test('a column of menus with links only has no sort button, also when some cells are empty', async ({ page }) => {
  for (const cell of [links, (name: string) => (name === 'Ada' ? links(name) : '')]) {
    await show(page, table(cell))
    await expect(heading(page, 'Grade').getByRole('button')).toHaveCount(1)
    await expect(manage(page)).toHaveCount(0)
    expect(said).toEqual([])
  }
})

test('an empty column with no menu has its sort button, as before', async ({ page }) => {
  await show(
    page,
    table(() => ''),
  )
  await expect(manage(page)).toHaveCount(1)
  expect(said).toEqual([])
})

test('a cell with a menu and no words sorts by its data-sort', async ({ page }) => {
  const order: Record<string, number> = { Cy: 1, Ada: 3, Bo: 2 }
  await show(
    page,
    table(menu).replace(/<td><form/g, () => '<td data-sort><form'),
  )
  await page.locator('td[data-sort]').evaluateAll((cells, order) => {
    for (const cell of cells)
      (cell as HTMLElement).dataset.sort = String(order[cell.closest('tr')!.querySelector('th')!.textContent!])
  }, order)
  await settle(page)
  await manage(page).click()
  expect(await names(page)).toEqual(['Cy', 'Bo', 'Ada'])
  expect(said).toEqual([])
})

test('a cell with only a menu is an empty cell in a column of words', async ({ page }) => {
  await show(
    page,
    table((name) => (name === 'Cy' ? menu(name) : `${name === 'Ada' ? 'Late' : 'Early'} ${menu(name)}`)),
  )
  await manage(page).click()
  expect(await names(page)).toEqual(['Bo', 'Ada', 'Cy'])
  expect(said).toEqual([])
})

test('a control beside a menu is still a control of its cell', async ({ page }) => {
  for (const [control, name] of [
    ['<input type="checkbox">', 'input'],
    ['<button type="button"></button>', 'button'],
  ] as const) {
    said = []
    await show(
      page,
      table((about) => `${control} ${menu(about)}`),
    )
    await expect(manage(page)).toHaveCount(0)
    expect(said).toEqual([expect.stringContaining(`“<${name}>”`)])
  }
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
      columns: [
        { key: 'who', label: 'Student', name: true },
        { key: 'note', label: 'Note' },
      ],
      rows: [
        { who: 'Cy', note: '<ubc-menu>Delete</ubc-menu>' },
        { who: 'Ada', note: 'Open' },
      ],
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

test('a name with a menu behind it sorts by the name', async ({ page }) => {
  await show(
    page,
    `<table><thead><tr><th scope="col">Student</th></tr></thead>
    <tbody>${people.map(([name]) => `<tr><td>${name} ${menu(name)}</td></tr>`).join('')}</tbody></table>`,
  )
  await heading(page, 'Student').getByRole('button').click()
  const order = await page.locator('tbody ubc-menu').evaluateAll((all) => all.map((each) => each.getAttribute('about')))
  expect(order).toEqual(['Ada', 'Bo', 'Cy'])
  expect(said).toEqual([])
})

test('a column of only menus and an empty cell has no sort button and no warning', async ({ page }) => {
  await show(
    page,
    table((name) => (name === 'Ada' ? '' : menu(name))),
  )
  await expect(manage(page)).toHaveCount(0)
  expect(said).toEqual([])
})

test('the sort button and the warning follow menus that a script adds or takes away', async ({ page }) => {
  await show(
    page,
    table(() => ''),
  )
  await expect(manage(page)).toHaveCount(1)
  const change = async (run: (cells: Element[], html: string) => void) => {
    await page.locator('tbody td:last-child').evaluateAll(run, menu('a student'))
    await settle(page)
  }
  await change((cells, html) => {
    for (const cell of cells) cell.innerHTML = html
  })
  await expect(manage(page)).toHaveCount(0)
  expect(said).toEqual([])
  await change((cells) => {
    for (const cell of cells) cell.prepend(Object.assign(document.createElement('input'), { type: 'checkbox' }))
  })
  await expect.poll(() => said).toEqual([expect.stringContaining('“<input>”')])
  await change((cells) => {
    for (const cell of cells) cell.replaceChildren()
  })
  await expect(manage(page)).toHaveCount(1)
  expect(said).toHaveLength(1)
})

// The table knows a menu by its tag. So it does not matter whether the script of the menu has run.
test('a search does not find "delete" before the script of the menu runs, or after', async ({ page }) => {
  const come = await holdMenu(page)
  await fill(page, table(open))
  expect(await page.locator('ubc-menu:not(:defined)').count()).toBe(3)
  await search(page).fill('delete')
  await expect(rows(page)).toHaveCount(0)
  come()
  await expect(page.locator('ubc-menu > .ubc-menu-button')).toHaveCount(3)
  await settle(page)
  await search(page).fill('')
  await search(page).fill('delete')
  await expect(rows(page)).toHaveCount(0)
  expect(said).toEqual([])
})

test('on a phone a column of menus says its heading, or none when the heading is empty', async ({ page }) => {
  for (const words of ['', 'Actions']) {
    await show(page, table(menu, { headings: ['Student', 'Grade', words] }), 390)
    await expect(page.locator('table')).toHaveAttribute('data-ubc-stacked', '')
    expect(await labels(page)).toEqual(['Student', 'Grade', words || null])
    const shown = await page
      .locator('tbody td:last-child')
      .first()
      .evaluate((cell) => getComputedStyle(cell, '::before').content)
    expect(shown).toBe(words ? '"Actions"' : 'none')
    const options = await page.getByRole('combobox', { name: 'Sort by' }).locator('option').allTextContents()
    expect(options.filter((each) => !/^(First order|Student|Grade)/.test(each))).toEqual([])
    expect(said).toEqual([])
  }
})

// A form or a group around a menu can have a name of its own. It is not a control of its cell.
const wrappers = [
  (about: string, more = '') => `<form aria-label="Actions for ${about}">${more}${links(about)}</form>`,
  (about: string, more = '') => `<div role="group">${more}${links(about)}</div>`,
]

test('a named part around a menu is not a control, and a checkbox beside the menu in it is', async ({ page }) => {
  for (const wrap of wrappers) {
    said = []
    await show(
      page,
      table((name) => wrap(name)),
    )
    await expect(manage(page)).toHaveCount(0)
    expect(said).toEqual([])
    await show(
      page,
      table((name) => `${name} ${wrap(name)}`),
    )
    await expect(manage(page)).toHaveCount(1)
    expect(said).toEqual([])
    await show(
      page,
      table((name) => wrap(name, '<input type="checkbox">')),
    )
    await expect(manage(page)).toHaveCount(0)
    expect(said).toEqual([expect.stringContaining('“<input>”')])
  }
})

// No space and no block here, so only the menu is between the words.
test('the words on the two sides of a menu do not join', async ({ page }) => {
  await show(
    page,
    table((name) => `${name}${links(name)}Late`, {
      grade: (words, name) => (name === 'Ada' ? `8${links(name)}500` : words),
    }),
  )
  await expect(heading(page, 'Grade').getByRole('button')).toHaveCount(0)
  expect(said).toEqual([expect.stringContaining('“8 500”')])
  await search(page).fill('8500')
  await expect(rows(page)).toHaveCount(0)
  await search(page).fill('AdaLate')
  await expect(rows(page)).toHaveCount(0)
  await search(page).fill('Ada Late')
  await expect(rows(page)).toHaveCount(1)
})

test('a hidden menu joins the words on its two sides, as any hidden part does', async ({ page }) => {
  const grade = (tag: string) => (words: string, name: string) =>
    name === 'Ada' ? `8<${tag} about="Ada" hidden>Delete</${tag}>500` : words
  for (const tag of ['span', 'ubc-menu']) {
    await show(page, table(open, { grade: grade(tag) }))
    await search(page).fill('8500')
    await expect(rows(page), tag).toHaveCount(1)
  }
})

test('a number with a menu right after it, or before it, is still that number', async ({ page }) => {
  for (const grade of [
    (words: string, name: string) => `${words}${links(name)}`,
    (words: string, name: string) => `${links(name)}${words}`,
  ]) {
    await show(page, table(menu, { grade }))
    await heading(page, 'Grade').getByRole('button').click()
    expect(await names(page)).toEqual(['Ada', 'Cy', 'Bo'])
    expect(said).toEqual([])
  }
})

test('a caption with a menu names the table by its words', async ({ page }) => {
  const long = table(menu, { headings: ['Student', 'Grade'.repeat(12), 'Manage'] }) // too wide for the box, so the box has a name
  await show(page, long.replace('<table>', `<table><caption>Grades${links('the table')}</caption>`), 320, ['wide'])
  await expect(page.getByRole('region', { name: 'Grades', exact: true })).toBeVisible()
  expect(said).toEqual([])
})

test('a first cell with only a menu leaves its row a row', async ({ page }) => {
  await show(
    page,
    `<table><thead><tr><th scope="col">Manage</th><th scope="col">Student</th></tr></thead>
    <tbody>${people.map(([name]) => `<tr><td>${menu(name)}</td><td>${name}</td></tr>`).join('')}</tbody></table>`,
  )
  await expect(manage(page)).toHaveCount(0)
  await heading(page, 'Student').getByRole('button').click()
  await expect(page.locator('tbody tr td:last-child')).toHaveText(['Ada', 'Bo', 'Cy'])
  await search(page).fill('bo')
  await expect(rows(page)).toHaveCount(1)
  expect(said).toEqual([])
})

test('a chart reads the count beside a menu', async ({ page }) => {
  await visit(page, 'tests/chart/index.html')
  await page.locator('ubc-chart').evaluate(
    (el, html) => {
      el.innerHTML = html
    },
    `<table><caption>Answers${links('the question')}</caption>
    <tr><th scope="row">Ozone</th><td>75${links('Ozone')}</td></tr>
    <tr><th scope="row">Methane</th><td>${menu('Methane')} 25</td></tr></table>`,
  )
  await settle(page)
  await expect(page.locator('ubc-chart [part="count"]')).toHaveText(['75', '25'])
  await expect(page.getByRole('list', { name: 'Answers', exact: true })).toBeVisible()
  expect(said).toEqual([])
})

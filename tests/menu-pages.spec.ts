// The pages of examples/menu/. Most tests here have no script: that is what a person has when it does not load.
import { readFileSync } from 'node:fs'
import { expect, test, type Page, type Route } from '@playwright/test'
import { extrasReady } from './open.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const names = ['smallest', 'table', 'post', 'booking', 'card', 'strip', 'dots', 'dialog', 'french', 'list'] as const
const at = (name: string) => `examples/menu/${name}.html`
const tables = ['table', 'card', 'strip', 'dots'] as const

checkExamples([...names, 'ask'].map(at))

/** Opens a page while the script of the menu is on its way, with the word or the dots. It gives a function that lets the script come. */
async function hold(page: Page, name: string, width: number, button?: 'word' | 'dots') {
  await visit(page, 'examples/app/smallest.html', width) // it makes the routes, and the one below comes before them
  let come = () => {}
  const wait = new Promise<void>((done) => {
    come = done
  })
  await page.route('**/ui/menu.js', async (route) => {
    await wait
    await route.fallback()
  })
  await page.goto(`http://ubc.test/${at(name)}`, { waitUntil: 'domcontentloaded' }) // in Firefox, the script that waits holds `load` back
  await page.evaluate(async (button) => {
    if (button)
      for (const menu of document.querySelectorAll('ubc-menu'))
        if (menu.toggleAttribute('button', button === 'dots')) menu.setAttribute('button', 'dots')
    await Promise.all(
      ['ubc-app', 'ubc-table']
        .filter((tag) => document.querySelector(tag))
        .map((tag) => customElements.whenDefined(tag)),
    )
  }, button)
  await settle(page)
  await settle(page)
  return async () => {
    come()
    await extrasReady(page)
    await settle(page)
  }
}

const openAll = async (page: Page) => {
  for (const summary of await page.locator('ubc-menu summary').all()) await summary.click()
  await settle(page)
}

test('with no script the actions open, and each one posts or leads somewhere', async ({ page }) => {
  for (const name of names) {
    await visit(page, at(name), 1280, 900, false)
    const menus = await page.locator('ubc-menu').all()
    expect(menus.length, name).toBeGreaterThan(0)
    for (const menu of menus) {
      await expect(menu.locator('ul'), name).toBeHidden()
      await menu.locator('summary').focus()
      await page.keyboard.press('Enter')
      await expect(menu.locator('ul'), name).toBeVisible()
      const wrong = await menu.evaluate((element) => {
        const form = element.closest('form')
        const faults =
          form?.method === 'post' && form.getAttribute('action') && element.getAttribute('about')
            ? []
            : ['the form or `about`']
        for (const each of element.querySelectorAll<HTMLAnchorElement | HTMLButtonElement>('li > :first-child')) {
          const isRight =
            each instanceof HTMLAnchorElement
              ? each.getAttribute('href')
              : each.type === 'submit' &&
                each.name === 'action' &&
                each.value &&
                (!each.disabled || each.parentElement!.querySelector('small')?.textContent)
          if (!isRight) faults.push(each.outerHTML)
        }
        const asks = [...element.querySelectorAll('[data-asks]')]
        if (
          asks.some(
            (each) => !each.closest('li')!.matches(':last-child') || !/\?$/.test(each.getAttribute('data-asks')!),
          )
        )
          faults.push('the question')
        return faults
      })
      expect(wrong, name).toEqual([])
    }
    expect(await tooSmall(page), name).toEqual([])
    expect(
      await page
        .locator('ubc-menu a:visible')
        .evaluateAll((all) => all.filter((each) => each.getBoundingClientRect().height < 44).length),
      name,
    ).toBe(0)
  }
})

test('with no script, the look is right in light, dark and forced colours, with the lists open', async ({ page }) => {
  for (const name of ['table', 'dots', 'french'])
    for (const media of [{ colorScheme: 'light' }, { colorScheme: 'dark' }, { forcedColors: 'active' }] as const) {
      await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', ...media })
      await visit(page, at(name), 390, 844, false)
      await openAll(page)
      expect(await axe(page), `${name} ${JSON.stringify(media)}`).toEqual([])
    }
})

test('with no script nothing is cut at 320 px, and with 200% text, in a table too', async ({ page }) => {
  for (const name of [...names, 'ask']) {
    for (const size of ['100%', '200%']) {
      await visit(page, at(name), 320, 640, false)
      await adjust(page, `:root { font-size: ${size} }`)
      await openAll(page)
      const where = `${name}, ${size}`
      expect(await sideways(page), where).toBe(0)
      // A table can be wider than the window, but then a person can scroll to each word of it.
      const lost = await page.evaluate(() => {
        const found: string[] = []
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          const parent = walker.currentNode.parentElement!
          if (!walker.currentNode.textContent!.trim() || !parent.checkVisibility()) continue
          const range = document.createRange()
          range.selectNodeContents(walker.currentNode)
          const { left, right } = range.getBoundingClientRect()
          const box = parent.closest('ubc-table')
          const from = box ? box.getBoundingClientRect().left - box.scrollLeft : 0
          if (left < from - 1 || right > (box ? from + box.scrollWidth : innerWidth) + 1)
            found.push(walker.currentNode.textContent!.trim())
          // The dots are in place of the word, so that word alone is out of sight.
          for (
            let each: Element | null = parent;
            each && each !== box && !each.matches('[button="dots"] summary');
            each = each.parentElement
          )
            if (getComputedStyle(each).overflowX !== 'visible' && right > each.getBoundingClientRect().right + 1)
              found.push(`${each.localName} cuts ${walker.currentNode.textContent!.trim()}`)
        }
        return found
      })
      expect(lost, where).toEqual([])
    }
  }
})

test('a list that opens moves what is below it, and covers nothing', async ({ page }) => {
  await visit(page, at('table'), 390, 844, false)
  const second = page.locator('tbody tr').nth(1)
  const before = (await second.boundingBox())!.y
  await page.locator('ubc-menu summary').first().click()
  const list = (await page.locator('ubc-menu ul').first().boundingBox())!
  const after = (await second.boundingBox())!.y
  expect(after).toBeGreaterThan(before)
  expect(list.y + list.height).toBeLessThanOrEqual(after)
})

test('in a table, Open is beside the button, and each has a name of its own with no script too', async ({ page }) => {
  for (const name of tables) {
    await visit(page, at(name), 1280, 900, false)
    for (const row of await page.locator('tbody tr').all()) {
      const file = await row.getByRole('rowheader').innerText()
      const open = row.getByRole('link', { name: `Open ${file}`, exact: true })
      const summary = row.locator('summary')
      await expect(open).toHaveText('Open')
      await expect(summary).toHaveAttribute('aria-label', `Actions for ${file}`)
      const [left, right] = [(await open.boundingBox())!, (await summary.boundingBox())!]
      expect(left.height).toBeGreaterThanOrEqual(43.9)
      expect(left.x + left.width).toBeLessThanOrEqual(right.x + 1)
      expect(Math.abs(left.y + left.height / 2 - right.y - right.height / 2), name).toBeLessThan(2)
      await expect(row.locator('ubc-menu').getByText('Open', { exact: true })).toHaveCount(0)
    }
    // An open list does not move Open.
    const open = page.locator('tbody a').first()
    const before = (await open.boundingBox())!.y
    await page.locator('summary').first().click()
    expect((await open.boundingBox())!.y, name).toBeCloseTo(before, 0)
  }
})

test('Open and the button do not cover each other, also when they are on two lines', async ({ page }) => {
  for (const name of tables)
    for (const width of [320, 390, 700, 1280])
      for (const script of [false, true]) {
        await visit(page, at(name), width, 900, script)
        const covered = await page.locator('tbody tr').evaluateAll(
          (rows) =>
            rows.filter((row) => {
              const [a, b] = [row.querySelector('a')!, row.querySelector('summary, .ubc-menu-button')!].map((each) =>
                each.getBoundingClientRect(),
              )
              return (
                a!.right > b!.left + 1 && b!.right > a!.left + 1 && a!.bottom > b!.top + 1 && b!.bottom > a!.top + 1
              )
            }).length,
        )
        expect(covered, `${name}, ${width}, ${script}`).toBe(0)
      }
})

test('with no script, a list that opens moves no button, and stays in its cell', async ({ page }) => {
  for (const name of tables)
    for (const width of [320, 390, 640, 700, 800, 1280]) {
      await visit(page, at(name), width, 900, false)
      const where = `${name}, ${width}`
      const look = () =>
        page.locator('tbody tr').evaluateAll((rows) =>
          rows.map((row) => {
            const [open, button] = [row.querySelector('td a')!, row.querySelector('summary')!].map((each) =>
              each.getBoundingClientRect(),
            )
            const top = row.getBoundingClientRect().top
            const range = document.createRange()
            range.selectNodeContents(row.querySelector('th')!)
            const first = range.getClientRects()[0]!
            // For each row, from its own top. Rows below an open list go down, and nothing else moves.
            return [
              open!.left,
              open!.top - top,
              button!.left,
              button!.top - top,
              open!.top + open!.height / 2 - first.top - first.height / 2,
            ].map((each) => Math.round(each) + 0) // Firefox can give -0
          }),
        )
      const closed = await look()
      for (const row of closed) {
        expect(row.slice(1, 4), `${where}: all rows are the same`).toEqual(closed[0]!.slice(1, 4))
        expect(Math.abs(row[4]!), `${where}: Open is on the first line of its row`).toBeLessThanOrEqual(1)
      }
      const table = page.locator('ubc-table')
      const extra = () => table.evaluate((box) => box.scrollWidth - box.clientWidth)
      const before = await extra()
      const [first, last] = [page.locator('summary').first(), page.locator('summary').last()]
      const place = (await first.boundingBox())!
      await first.click()
      expect(await first.boundingBox(), where).toEqual(place)
      expect(await look(), where).toEqual(closed)
      const out = await page
        .locator('ubc-menu ul')
        .first()
        .evaluate((list) => {
          const cell = list.closest('td')!.getBoundingClientRect()
          return [list, ...list.querySelectorAll('a, button, small')]
            .filter((each) => {
              const { left, right } = each.getBoundingClientRect()
              return (
                left < cell.left - 0.5 ||
                right > cell.right + 0.5 ||
                (each.scrollWidth > each.clientWidth + 1 &&
                  each !== list &&
                  getComputedStyle(each).display !== 'inline')
              )
            })
            .map((each) => each.outerHTML)
        })
      expect(out, where).toEqual([])
      const broken = await page
        .locator('ubc-menu ul')
        .first()
        .evaluate((list) => {
          const found: string[] = []
          const walker = document.createTreeWalker(list, NodeFilter.SHOW_TEXT)
          while (walker.nextNode())
            for (const { 0: word, index } of walker.currentNode.textContent!.matchAll(/\S+/g)) {
              const range = document.createRange()
              range.setStart(walker.currentNode, index)
              range.setEnd(walker.currentNode, index + word.length)
              if (new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1) found.push(word)
            }
          return found
        })
      expect(broken, `${where}: no word is on two lines`).toEqual([])
      expect(await extra(), where).toBe(before)
      expect(before, where).toBe(0)
      await last.click()
      expect(await look(), `${where}, two open`).toEqual(closed)
    }
})

test('the post shows the replies that its question names', async ({ page }) => {
  await visit(page, at('post'), 390, 844, false)
  await expect(page.locator('[data-asks]')).toHaveAttribute('data-note', 'Its 2 replies stay.')
  await expect(page.getByRole('heading', { name: '2 replies' })).toBeVisible()
  await expect(page.locator('li:not(ubc-menu li)')).toHaveCount(2)
})

test('in a table, the word of the button is on the line of the other words', async ({ page }) => {
  await visit(page, at('table'), 1280, 900, false)
  const middles = await page
    .locator('tbody tr')
    .nth(1)
    .evaluate((row) =>
      [row.querySelector('a')!, row.querySelector('summary')!].map((each) => {
        const range = document.createRange()
        range.selectNodeContents(each)
        const { top, bottom } = range.getBoundingClientRect()
        return (top + bottom) / 2
      }),
    )
  expect(Math.abs(middles[0]! - middles[1]!)).toBeLessThan(2)
})

test('an empty summary says Actions, and dots keep their word for a screen reader', async ({ page }) => {
  await visit(page, at('smallest'), 390, 844, false)
  const summary = page.locator('ubc-menu summary')
  await summary.evaluate((each) => each.replaceChildren())
  expect(await summary.evaluate((each) => getComputedStyle(each, '::before').content)).toContain('Actions')
  await visit(page, at('dots'), 390, 844, false)
  const { width, height } = (await page.locator('ubc-menu summary').first().boundingBox())!
  expect([width, height].map(Math.round)).toEqual([44, 44])
  await expect(page.locator('ubc-menu summary').first()).toHaveText('Actions')
})

test('a menu is not on paper', async ({ page }) => {
  await visit(page, at('table'), 1280, 900, false)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('ubc-menu').first()).toBeHidden()
})

test('in a band, a menu has the colours of the page', async ({ page }) => {
  await visit(page, at('smallest'), 1280, 900, false)
  await adjust(page, ':root { --ubc-band-background: #002145; --ubc-band-text: #fff }')
  const colour = () =>
    page
      .locator('ubc-menu')
      .evaluate((menu) =>
        [menu, menu.querySelector('summary')!, menu.querySelector('a')!].map((each) => getComputedStyle(each).color),
      )
  const before = await colour()
  await page.locator('form').evaluate((form) => {
    const band = document.createElement('section')
    band.dataset.ubcBand = ''
    form.replaceWith(band)
    band.append(form)
  })
  expect(await colour()).toEqual(before)
  expect(await page.locator('ubc-menu').evaluate((menu) => getComputedStyle(menu).backgroundColor)).not.toBe(
    'rgba(0, 0, 0, 0)',
  )
})

test('the French page has no English word in its menu', async ({ page }) => {
  await visit(page, at('french'), 390, 844, false)
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  const menu = page.locator('ubc-menu')
  await expect(menu).toHaveAttribute('close', 'Fermer')
  expect(await menu.locator('summary').getAttribute('aria-label')).toContain(await menu.getAttribute('about'))
  for (const name of ['data-asks', 'data-note', 'data-yes', 'data-no'])
    expect(await menu.locator('[data-asks]').getAttribute(name), name).toBeTruthy()
  expect(await menu.evaluate((each) => each.outerHTML)).not.toMatch(/\b(Actions for|Delete|Keep|Rename|Copy|Close)\b/)
})

// delete.js is a script of an app. These tests stand in for the element: they send what it sends after a yes.
const answers = async (page: Page, answer: (route: Route) => Promise<void>) => {
  const sent: string[] = []
  await page.route(/\/(files|messages)\/\w+$/, (route) => {
    sent.push(`${route.request().method()} ${new URL(route.request().url()).pathname} ${route.request().postData()}`)
    return answer(route)
  })
  return sent
}
const sayYes = (page: Page, row: number) =>
  page
    .locator('tbody tr')
    .nth(row)
    .locator('form')
    .evaluate((form: HTMLFormElement) => {
      form.append(Object.assign(document.createElement('input'), { type: 'hidden', name: 'asked', value: 'yes' }))
      form.requestSubmit(form.querySelector<HTMLButtonElement>('[value="delete"]'))
    })

for (const name of tables)
  test(`${name}: after a yes, the row goes, the page says so, and the focus is on the next row`, async ({ page }) => {
    const said = listen(page)
    await visit(page, at(name), 1280)
    const sent = await answers(page, (route) => route.fulfill({ status: 204 }))
    const rows = page.locator('tbody tr')
    const count = await rows.count()
    const second = await rows.nth(1).getByRole('rowheader').innerText()
    await rows.nth(0).locator('.ubc-menu-button').focus()
    await sayYes(page, 0)
    await expect(rows).toHaveCount(count - 1)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatch(/^POST \/files\/f1 /)
    expect(sent[0]).toContain('action=delete')
    expect(sent[0]).toContain('asked=yes')
    await expect(page.locator('ubc-message')).toContainText('is deleted')
    await expect(rows.nth(0).getByRole('link', { name: `Open ${second}` })).toBeFocused()
    expect(said).toEqual([])
  })

test('after the last row, the focus goes to the one before. With no row left, the page says so in place of the table', async ({
  page,
}) => {
  await visit(page, at('table'), 1280)
  await answers(page, (route) => route.fulfill({ status: 204 }))
  const rows = page.locator('tbody tr')
  for (let left = await rows.count(); left; left--) {
    await rows
      .nth(left - 1)
      .locator('.ubc-menu-button')
      .focus()
    await sayYes(page, left - 1)
    await expect(rows).toHaveCount(left - 1)
    if (left > 1) await expect(rows.nth(left - 2).getByRole('link', { name: /^Open / })).toBeFocused()
  }
  await expect(page.getByText('You have no files.')).toBeFocused()
  await expect(page.locator('ubc-table')).toHaveCount(0)
  await expect(page.locator('ubc-message')).toContainText('is deleted')
})

test('delete.js works in a table with no ubc-table too', async ({ page }) => {
  await visit(page, at('table'), 1280)
  await answers(page, (route) => route.fulfill({ status: 204 }))
  await page.evaluate(() => {
    const table = document.querySelector('table')!
    table.closest('ubc-table')!.replaceWith(table)
    for (const row of [...table.tBodies[0]!.rows].slice(1)) row.remove()
  })
  await page.locator('.ubc-menu-button').focus()
  await sayYes(page, 0)
  await expect(page.getByText('You have no files.')).toBeFocused()
  await expect(page.locator('table')).toHaveCount(0)
})

test('when the search hides all other rows, the table stays, and the focus goes to the heading', async ({ page }) => {
  await visit(page, at('table'), 1280)
  await answers(page, (route) => route.fulfill({ status: 204 }))
  const rows = page.locator('tbody tr')
  const count = await rows.count()
  await rows.evaluateAll((all) => {
    for (const row of all.slice(1)) (row as HTMLElement).hidden = true
  })
  await rows.nth(0).locator('.ubc-menu-button').focus()
  await sayYes(page, 0)
  await expect(rows).toHaveCount(count - 1)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('when the server does not delete, the row stays and the page says so', async ({ page }) => {
  await visit(page, at('table'), 1280)
  // A sign-in page, a page that asks, a fault, and no network. Only 204 is a yes.
  const bad: ((route: Route) => Promise<void>)[] = [
    (route) => route.fulfill({ status: 200, body: 'Sign in' }),
    (route) => route.fulfill({ status: 500 }),
    (route) => route.abort(),
  ]
  const rows = page.locator('tbody tr')
  const count = await rows.count()
  for (const answer of bad) {
    await page.unroute(/\/(files|messages)\/\w+$/)
    await answers(page, answer)
    await page.locator('ubc-message').evaluate((message: HTMLElement) => {
      message.hidden = true
    })
    await sayYes(page, 0)
    await expect(page.locator('ubc-message')).toBeVisible()
    await expect(page.locator('ubc-message')).toContainText('could not delete')
    await expect(rows).toHaveCount(count)
  }
})

test('a second yes while the first is on its way sends nothing, and a person who went away stays there', async ({
  page,
}) => {
  await visit(page, at('table'), 1280)
  let end = () => {}
  const wait = new Promise<void>((done) => {
    end = done
  })
  const sent = await answers(page, async (route) => {
    await wait
    await route.fulfill({ status: 204 })
  })
  const rows = page.locator('tbody tr')
  const count = await rows.count()
  await sayYes(page, 0)
  await sayYes(page, 0)
  const other = rows.nth(3).getByRole('link', { name: /^Open / })
  const words = (await other.getAttribute('aria-label'))!
  await other.focus()
  end()
  await expect(rows).toHaveCount(count - 1)
  expect(sent).toHaveLength(1)
  await expect(page.getByRole('link', { name: words })).toBeFocused()
})

test('delete.js leaves an action that nobody said yes to, so the server asks', async ({ page }) => {
  await hold(page, 'table', 1280) // the script of the menu does not come
  const sent = await answers(page, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Ask</title><h1>It asks</h1>' }),
  )
  await page.locator('ubc-menu summary').first().click()
  await page.getByRole('button', { name: 'Delete' }).first().click()
  await expect(page.getByRole('heading', { name: 'It asks' })).toBeVisible()
  expect(sent).toEqual(['POST /files/f1 action=delete'])
})

/** Sends the event of the element, with a `go` that counts. */
const ask = (page: Page, action = 'delete') =>
  page
    .locator('ubc-menu')
    .first()
    .evaluate((menu, action) => {
      const counts = window as unknown as { gone: number }
      counts.gone ??= 0
      return menu.dispatchEvent(
        new CustomEvent('ubc-menu-ask', {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            action,
            about: '<img src=x onerror=alert(1)>',
            go: () => {
              counts.gone++
            },
          },
        }),
      )
    }, action)
const gone = (page: Page) => page.evaluate(() => (window as unknown as { gone: number }).gone)

test('dialog.js: the dialog of the app asks, and only its yes calls go()', async ({ page }) => {
  const said = listen(page)
  await visit(page, at('dialog'), 390, 844)
  const dialog = page.getByRole('dialog')
  expect(await ask(page), 'the app prevents our question').toBe(false)
  await expect(dialog).toContainText('<img src=x onerror=alert(1)>')
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused()
  expect(await axe(page)).toEqual([])
  expect(await tooSmall(page)).toEqual([])
  await dialog.getByRole('button', { name: 'Keep it' }).click()
  await expect(dialog).toBeHidden()
  expect(await gone(page)).toBe(0)
  await ask(page)
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect.poll(() => gone(page)).toBe(1)
  // After a yes, Escape in the next question must not count as a yes too.
  await ask(page)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await settle(page)
  expect(await gone(page)).toBe(1)
  expect(said).toEqual([])
})

test.describe('with the element', () => {
  test('table: Delete, then its yes, removes the row and moves the focus', async ({ page }) => {
    await visit(page, at('table'), 1280)
    const sent = await answers(page, (route) => route.fulfill({ status: 204 }))
    await page.getByRole('button', { name: 'Actions for Climate feedbacks, chapter 7' }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused()
    expect(sent).toEqual([])
    await expect(page.locator('.ubc-menu-ask [data-waits]')).toHaveCount(0) // so soon, a press can be the second one of a double press
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Open Ice core data' })).toBeFocused()
    expect(sent).toHaveLength(1)
  })

  test('dialog: the element asks nothing, and sends asked=yes after the yes of the app', async ({ page }) => {
    await visit(page, at('dialog'), 1280)
    const sent = await answers(page, (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Gone</title><h1>Gone</h1>' }),
    )
    await page.getByRole('button', { name: 'Actions for Ice core data' }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await page
      .getByRole('dialog', { name: /Delete/ })
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(page.getByRole('heading', { name: 'Gone' })).toBeVisible()
    expect(sent).toHaveLength(1)
    expect(sent[0]).toContain('asked=yes')
  })

  test('French: the button has its own name, and the menu closes with Fermer on a phone', async ({ page }) => {
    await visit(page, at('french'), 390, 844)
    const name = (await page.locator('ubc-menu > button').getAttribute('aria-label'))!
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByRole('button', { name: 'Fermer' })).toBeVisible()
  })
})

for (const layout of ['sheet', 'card', 'strip'])
  for (const width of [390, 1280])
    test(`list, ${layout}, ${width}: a menu in each item opens, asks, and sends after a yes`, async ({ page }) => {
      await visit(page, at('list'), width, 844)
      await page.locator('ubc-menu').evaluateAll((all, layout) => {
        for (const menu of all) menu.setAttribute('layout', layout)
      }, layout)
      await settle(page)
      const sent = await answers(page, (route) =>
        route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<!doctype html><title>Gone</title><h1>Gone</h1>',
        }),
      )
      const items = page.locator('ubc-app > ul > li')
      await expect(items).toHaveCount(3)
      await expect(page.locator('ubc-menu > .ubc-menu-button')).toHaveCount(3)
      const about = (await items.nth(1).locator('ubc-menu').getAttribute('about'))!
      await page.getByRole('button', { name: `Actions for ${about}`, exact: true }).click()
      await expect(page.getByRole('link', { name: 'Reply', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused()
      await expect(page.locator('.ubc-menu-ask [data-waits]')).toHaveCount(0)
      expect(sent).toEqual([])
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Gone' })).toBeVisible()
      expect(sent).toHaveLength(1)
      expect(sent[0]).toContain('action=delete')
      expect(sent[0]).toContain('asked=yes')
    })

for (const name of names)
  test(`${name}: nothing moves when the script of the menu comes`, async ({ page }) => {
    test.slow()
    for (const button of ['word', 'dots'] as const)
      for (const width of [390, 1280]) {
        const come = await hold(page, name, width, button)
        const look = () =>
          page.evaluate(() => ({
            page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
            parts: [
              ...document.querySelectorAll(
                'ubc-menu summary, ubc-menu > .ubc-menu-button, h1, h2, main p, th, td, tr, li, article',
              ),
            ]
              .filter((each) => !each.closest('ubc-menu') || each.matches('summary, .ubc-menu-button'))
              .map((each) => {
                const { left, top, width, height } = each.getBoundingClientRect()
                return [left, top, width, height].map((side) => Math.round(side * 2) / 2 + 0)
              }),
          }))
        await expect(page.locator('ubc-menu:not(:defined)').first()).toBeAttached()
        const before = await look()
        await come()
        await expect(page.locator('ubc-menu summary')).toHaveCount(0)
        const after = await look()
        const where = `${button}, ${width}`
        // A person does not see 4 px.
        after.page.forEach((size, i) =>
          expect(Math.abs(size - before.page[i]!), `${where}, the page`).toBeLessThanOrEqual(4),
        )
        expect(after.parts.length, where).toBe(before.parts.length)
        const moved = after.parts
          .map((part, i) => [part, before.parts[i]!])
          .filter(([a, b]) => a!.some((side, i) => Math.abs(side - b![i]!) > 4))
        expect(moved, where).toEqual([])
      }
  })

test('on a phone, in a table of blocks, Open and the button stand on the line of the other words, inside their cell', async ({
  page,
}) => {
  for (const name of tables)
    for (const width of [320, 390]) {
      await visit(page, at(name), width, 844)
      await expect(page.locator('table')).toHaveAttribute('data-ubc-stacked', '')
      const faults = await page.locator('tbody tr').evaluateAll((rows) =>
        rows.flatMap((row) => {
          const cell = row.querySelector('td:last-child')!
          const box = cell.getBoundingClientRect()
          const [open, button] = [cell.querySelector('a')!, cell.querySelector('.ubc-menu-button')!].map((each) =>
            each.getBoundingClientRect(),
          )
          const middle = (rect: DOMRect) => (rect.top + rect.bottom) / 2
          const style = getComputedStyle(cell, '::before')
          const label =
            box.top +
            parseFloat(getComputedStyle(cell).paddingTop) +
            parseFloat(style.paddingTop) +
            parseFloat(style.lineHeight) / 2
          return [
            Math.abs(middle(open!) - middle(button!)) > 1 && 'Open and the button',
            Math.abs(middle(button!) - label) > 1.5 &&
              `the button and the name of the column: ${middle(button!) - label}`,
            (button!.top < box.top || button!.bottom > box.bottom) && 'the button is out of its cell',
          ].filter(Boolean)
        }),
      )
      expect(faults, `${name}, ${width}`).toEqual([])
    }
})

test('at 320 px with 200% text the word on the button stays whole, and nothing is cut', async ({ page }) => {
  for (const name of names) {
    await visit(page, at(name), 320, 640)
    await page.evaluate(() => {
      // `adjust` would take the sheet of the menu away
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(':root { font-size: 200% }')
      document.adoptedStyleSheets.push(sheet)
    })
    await settle(page)
    const found = await page.locator('.ubc-menu-word').evaluateAll((all) =>
      all.flatMap((word) => {
        const range = document.createRange()
        range.selectNodeContents(word)
        const box = word.closest('button')!.getBoundingClientRect()
        const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size
        const other = word.closest('form')!.previousElementSibling
        const rect = other?.matches('a') ? other.getBoundingClientRect() : undefined
        const isCovered =
          rect &&
          rect.right > box.left + 1 &&
          box.right > rect.left + 1 &&
          rect.bottom > box.top + 1 &&
          box.bottom > rect.top + 1
        return lines > 1 || box.right > innerWidth || box.left < 0 || isCovered
          ? [`${word.textContent}: ${lines} lines, ${box.left} to ${box.right}, ${isCovered}`]
          : []
      }),
    )
    expect(found, name).toEqual([])
    expect(await sideways(page), name).toBe(0)
  }
})

test('in a band, a menu in a table has no shadow over its lines', async ({ page }) => {
  for (const script of [false, true]) {
    await visit(page, at('table'), 1280, 900, script)
    await page.locator('ubc-table').evaluate((table) => {
      const band = document.createElement('section')
      band.dataset.ubcBand = ''
      table.replaceWith(band)
      band.append(table)
    })
    await settle(page)
    const look = await page
      .locator('ubc-menu')
      .nth(1)
      .evaluate((menu) => [getComputedStyle(menu).boxShadow, getComputedStyle(menu).backgroundColor])
    expect(look).toEqual(['none', 'rgba(0, 0, 0, 0)'])
  }
})

test('the words are short: at most 20 in a sentence', () => {
  for (const name of [...names, 'ask']) {
    const html = readFileSync(new URL(`../${at(name)}`, import.meta.url), 'utf8').split('<body>')[1]!
    const texts = [
      ...html.replace(/<!--[\s\S]*?-->/g, '').split(/<[^>]*>/),
      ...[...html.matchAll(/data-(?:asks|note)="([^"]*)"/g)].map((match) => match[1]!),
    ]
    for (const text of texts)
      for (const sentence of text.split(/(?<=[.?!])\s/))
        expect(sentence.trim().split(/\s+/).length, sentence).toBeLessThanOrEqual(20)
  }
})

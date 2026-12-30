import { expect, test, type Page } from '@playwright/test'
import { startClass } from './class-server.ts'
import { hideMessage } from './look.ts'
import { extrasReady, open } from './open.ts'
import { checkExamples, listen, settle, tooSmall, visit } from './pages.ts'

// The boxes of ubc-pick and its rules, with any layout. `list` always shows the real boxes, so a test can press them.

checkExamples(['examples/pick/smallest.html'])

const names = ['Water', 'Ice', 'Oceans', 'Carbon', 'Cities']
const boxes = (type = 'checkbox') =>
  names
    .map((name) => `<label><input type="${type}" name="topic" value="${name.toLowerCase()}"> ${name}</label>`)
    .join('')
const pick = (
  attributes = '',
  inside = `<fieldset><legend>Topics of this week</legend><fieldset><legend>Climate</legend>${boxes()}</fieldset></fieldset>`,
) =>
  `<form method="post" action="/choose"><ubc-pick name="topic" layout="list" unit="topics" ${attributes}>${inside}</ubc-pick><button>Save</button> <button type="reset">Start again</button></form>`

/** A page with one form, and what the form sent. */
async function start(page: Page, html: string, script = true) {
  const sent: string[] = []
  const server = await startClass({
    routes: {
      'GET /choose': ({ send }) =>
        send(
          200,
          `<!doctype html><html lang="en"><title>Choose</title><link rel="stylesheet" href="/ui/theme.css">${script ? '<script type="module" src="/ui/ubc.js"></script>' : ''}<main><h1>Choose</h1>${html}</main>`,
        ),
      'POST /choose': async ({ form, send }) => {
        sent.push(String(await form()))
        send(200, '<!doctype html><html lang="en"><title>Sent</title><h1>Sent</h1>')
      },
    },
  })
  await page.goto(`${server.url}/choose`)
  if (script) await extrasReady(page)
  await settle(page)
  return { ...server, sent }
}
const box = (page: Page, name: string) => page.locator('ubc-pick').getByRole('checkbox', { name })
const chosen = (page: Page) => page.getByRole('list', { name: 'Chosen' }).getByRole('listitem')
const remove = (page: Page, name: string) => page.getByRole('button', { name: `Remove ${name}` })
const save = (page: Page) => page.getByRole('button', { name: 'Save' }).click()
const error = (page: Page) => page.locator('.ubc-error')
/** What shows as chosen is what the form will post. */
const same = async (page: Page, now: string[]) => {
  await expect(chosen(page).locator('.name')).toHaveText(now)
  expect(
    await page.evaluate(() => new FormData(document.querySelector('form')!).getAll('topic')).then((all) => all.sort()),
  ).toEqual(now.map((name) => name.toLowerCase()).sort())
}

test('the form posts the same with the script and without it', async ({ page }) => {
  const posts: string[] = []
  for (const script of [true, false]) {
    const server = await start(page, pick(), script)
    for (const name of ['Water', 'Cities', 'Ice']) await box(page, name).check()
    await box(page, 'Water').uncheck()
    await save(page)
    await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
    posts.push(...server.sent)
    await server.close()
  }
  expect(posts).toEqual(['topic=ice&topic=cities', 'topic=ice&topic=cities'])
})

test('at the most, a press on another box does nothing and says why, and Remove opens them again', async ({ page }) => {
  const server = await start(page, pick('max="2"'))
  const pickPart = page.locator('ubc-pick')
  await expect(pickPart).toContainText('At most 2.')
  await box(page, 'Water').check()
  await box(page, 'Ice').check()
  await expect(pickPart).toContainText('You have 2, the most. Remove one to choose another.')
  await expect(box(page, 'Carbon')).toHaveAttribute('aria-disabled', 'true')
  // The app must not hear a choice that did not happen.
  await page.evaluate(() => {
    for (const name of ['input', 'change'])
      document.addEventListener(name, () => {
        document.title = 'heard'
      })
  })
  await page.locator('label', { hasText: 'Carbon' }).click({ force: true }) // Playwright waits for a box that is not closed
  await box(page, 'Carbon').focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toContainText('You have 2, the most.')
  await settle(page)
  await same(page, ['Water', 'Ice'])
  await expect(error(page)).toHaveCount(0)
  await expect(page).toHaveTitle('Choose')
  // The browser can keep `disabled` over a reload, and then the box would stay closed.
  await expect(page.locator('input[disabled]')).toHaveCount(0)

  await remove(page, 'Water').click()
  await expect(box(page, 'Carbon')).not.toHaveAttribute('aria-disabled')
  await box(page, 'Carbon').check()
  await same(page, ['Ice', 'Carbon'])
  await server.close()
})

test('more than the most, from a script, stops the form in words', async ({ page }) => {
  const server = await start(page, pick('max="3"'))
  await page.evaluate(() => {
    for (const each of document.querySelectorAll('input')) each.checked = true
  })
  await save(page)
  await expect(error(page)).toHaveText('Choose at most 3.')
  expect(server.sent).toEqual([])
  await remove(page, 'Water').click()
  await remove(page, 'Ice').click()
  await expect(error(page)).toHaveCount(0)
  await save(page)
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  expect(server.sent).toEqual(['topic=oceans&topic=carbon&topic=cities'])
  await server.close()
})

test('required: with nothing chosen the form stops, says why in the page, and moves the focus there', async ({
  page,
}) => {
  const server = await start(page, pick('required'))
  await save(page)
  await expect(error(page)).toHaveText('Choose at least one.')
  await expect(error(page)).toBeVisible()
  await expect(box(page, 'Water')).toBeFocused()
  await expect(box(page, 'Water')).toHaveAccessibleDescription('Choose at least one.')
  expect(server.sent).toEqual([])
  await page.keyboard.press('Space')
  await expect(error(page)).toHaveCount(0)
  await save(page)
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  await server.close()
})

test('radio buttons mean one', async ({ page }) => {
  const server = await start(
    page,
    pick('required', `<fieldset><legend>The topic of this week</legend>${boxes('radio')}</fieldset>`),
  )
  await save(page)
  await expect(error(page)).toHaveText('Choose one.')
  await hideMessage(page)
  for (const name of ['Ice', 'Carbon']) await page.getByRole('radio', { name }).check()
  await same(page, ['Carbon'])
  await save(page)
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  expect(server.sent).toEqual(['topic=carbon'])
  await server.close()
})

test('a box that the app adds, ticks, closes or removes later shows', async ({ page }) => {
  const said = listen(page)
  const server = await start(page, pick('max="3"'))
  await page.evaluate(() => {
    const group = document.querySelector('ubc-pick fieldset fieldset')!
    group.insertAdjacentHTML('beforeend', '<label><input type="checkbox" name="topic" value="wind"> Wind</label>')
    group.querySelector<HTMLInputElement>('[value="wind"]')!.checked = true
  })
  await same(page, ['Wind'])
  // No event says it when a script ticks a box.
  await page.evaluate(() => {
    document.querySelector<HTMLInputElement>('[value="ice"]')!.checked = true
  })
  await same(page, ['Wind', 'Ice'])
  await page.evaluate(() => {
    document.querySelector('[value="wind"]')!.closest('label')!.remove()
  })
  await same(page, ['Ice'])
  // A chosen box that the app closes still shows, but it does not post. So there is no Remove, and words say it.
  await page.evaluate(() => {
    document.querySelector<HTMLInputElement>('[value="ice"]')!.disabled = true
  })
  await expect(remove(page, 'Ice')).toHaveCount(0)
  await expect(chosen(page)).toContainText('You cannot change this one.')
  await page.evaluate(() => {
    document.querySelector<HTMLInputElement>('[value="ice"]')!.disabled = false
  })
  await expect(remove(page, 'Ice')).toBeVisible()
  expect(said).toEqual([])
  await server.close()
})

test('the element comes to rest, also at the most and with an error', async ({ page }) => {
  const server = await start(page, pick('max="1" required'))
  await save(page)
  await hideMessage(page)
  await box(page, 'Ice').check()
  await expect(page.getByRole('status')).toContainText('the most')
  await settle(page)
  const changes = await page.evaluate(async () => {
    let count = 0
    const element = document.querySelector('ubc-pick')!
    const watcher = new MutationObserver((records) => {
      count += records.length
    })
    for (const root of [element, element.shadowRoot])
      watcher.observe(root, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      })
    await new Promise((done) => setTimeout(done, 300))
    return count
  })
  expect(changes).toBe(0)
  await server.close()
})

test('Back, a reload and a reset: what shows is what will post', async ({ page }) => {
  const inside = `<fieldset><legend>Topics of this week</legend>${boxes().replace('value="water"', 'value="water" checked')}</fieldset>`
  const server = await start(page, pick('max="2"', inside))
  await same(page, ['Water'])
  await box(page, 'Water').uncheck()
  await box(page, 'Oceans').check()
  await box(page, 'Cities').check()
  await save(page)
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  await page.goBack()
  await extrasReady(page)
  await same(page, ['Oceans', 'Cities'])
  await expect(box(page, 'Ice')).toHaveAttribute('aria-disabled', 'true')
  await page.reload()
  await extrasReady(page)
  await settle(page)
  const now = await page.evaluate(() =>
    [...document.querySelectorAll('input:checked')].map((each) =>
      (each as HTMLInputElement).labels![0]!.textContent.trim(),
    ),
  )
  await same(page, now) // a browser can fill the form again, or not
  await page.getByRole('button', { name: 'Start again' }).click()
  await same(page, ['Water'])
  await expect(box(page, 'Ice')).not.toHaveAttribute('aria-disabled')
  await server.close()
})

test('Remove by keyboard keeps the place: the next one, then the last, then the element', async ({ page }) => {
  const server = await start(page, pick())
  for (const name of ['Water', 'Ice', 'Oceans']) await box(page, name).check()
  expect(await tooSmall(page)).toEqual([])
  await remove(page, 'Ice').focus()
  await page.keyboard.press('Enter')
  await expect(remove(page, 'Oceans')).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Ice, removed. 2 chosen.')
  await page.keyboard.press('Enter')
  await expect(remove(page, 'Water')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('ubc-pick')).toContainText('No topics chosen yet.')
  expect(await page.evaluate(() => document.querySelector('ubc-pick')!.contains(document.activeElement))).toBe(true)
  await server.close()
})

test('Remove is a click on the box, so a framework that listens for clicks hears it', async ({ page }) => {
  const server = await start(page, pick('max="1"'))
  await page.evaluate(() => {
    document.addEventListener('click', ({ target }) => {
      if (target instanceof HTMLInputElement) document.title += ` ${target.value} ${target.checked}`
    })
  })
  await box(page, 'Ice').check()
  await remove(page, 'Ice').click()
  await expect(page).toHaveTitle('Choose ice true ice false')
  await same(page, [])
  // `set` says what happened, also before the next drawing: at the most, and right after a script made room.
  expect(
    await page.evaluate(() => {
      const element = document.querySelector('ubc-pick')!,
        [water, ice] = element.querySelectorAll('input')
      const all = [element.set(water!, true), element.set(ice!, true)]
      water!.checked = false
      return [...all, element.set(ice!, true)]
    }),
  ).toEqual([true, false, true])
  await same(page, ['Ice'])
  await server.close()
})

test('words with HTML in them are only words', async ({ page }) => {
  const said = listen(page)
  await visit(page, 'examples/pick/smallest.html')
  const bad = '<img src=x onerror=console.log("ran")>'
  await page.evaluate((bad) => {
    const label = document.querySelector('ubc-pick label')!
    label.lastChild!.textContent = bad
    label.querySelector('input')!.checked = true
    document.querySelector('ubc-pick')!.unit = bad
    document.querySelector('ubc-pick legend')!.textContent = bad
  }, bad)
  await expect(page.locator('ubc-pick').getByRole('button', { name: `Remove ${bad}` })).toBeAttached()
  await expect(page.locator('ubc-pick img')).toHaveCount(0)
  expect(said).toEqual([])
})

test('an unknown layout warns and gives the default, and a wrong name is put right', async ({ page }) => {
  const said = listen(page)
  await open(page, 'examples/app/smallest.html')
  await page.evaluate(
    (html) => {
      document.querySelector('ubc-app')!.insertAdjacentHTML('beforeend', html)
    },
    pick(
      '',
      `<fieldset><legend>Topics</legend>${boxes().replace('name="topic" value="ice"', 'name="other" value="ice"')}</fieldset>`,
    ).replace('layout="list"', 'layout="grid" max="none"'),
  )
  await extrasReady(page)
  await settle(page)
  expect(said.join('\n')).toMatch(/has no layout "grid"\. It has: sheet, list, field\./)
  expect(said.join('\n')).toMatch(/has max="none"/)
  expect(said.join('\n')).toMatch(/name="topic"/)
  expect(said).toHaveLength(3)
  await expect(page.locator('[value="ice"]')).toHaveAttribute('name', 'topic')
})

/** Keeps each sentence that a screen reader gets from the element, in order. */
const hear = async (page: Page) => {
  await page.evaluate(() => {
    const heard: string[] = []
    const region = document.querySelector('ubc-pick')!.shadowRoot.querySelector('[role="status"]')!
    Object.assign(window, { heard })
    new MutationObserver(() => {
      if (region.textContent) heard.push(region.textContent)
    }).observe(region, { childList: true })
  })
  return () => page.evaluate(() => (window as unknown as { heard: string[] }).heard)
}

test('a screen reader hears the limit once, and no old count after it', async ({ page }) => {
  const server = await start(page, pick('max="2"'))
  await box(page, 'Water').check()
  const heard = await hear(page)
  // The person stops typing, and chooses before the count is said.
  await page.getByRole('searchbox').fill('i')
  await box(page, 'Ice').check()
  await expect(page.getByRole('status')).toHaveText(/^You have 2, the most/)
  await page.waitForTimeout(700)
  await page.evaluate(() => document.querySelector('ubc-pick')!.setAttribute('unit', 'things')) // it draws again
  await page.waitForTimeout(300)
  expect(await heard()).toEqual(['You have 2, the most. Remove one to choose another.'])
  await server.close()
})

test('a new search takes the place of the old count, and each count is said once', async ({ page }) => {
  const server = await start(page, pick())
  const heard = await hear(page)
  const search = page.getByRole('searchbox')
  await search.fill('i')
  await search.fill('ic')
  await expect(page.getByRole('status')).toHaveText('1 found')
  await search.fill('ice')
  await page.waitForTimeout(800)
  expect(await heard(), 'the same words are said again for a new search').toEqual(['1 found', '1 found'])
  await search.fill('nobody')
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await page.waitForTimeout(800)
  expect(await heard(), 'a search that the person cleared says nothing').toEqual(['1 found', '1 found'])
  await search.fill('water')
  await page.evaluate(() => {
    const pick = document.querySelector('ubc-pick')!
    const form = pick.parentElement!
    pick.remove()
    setTimeout(() => form.prepend(pick), 800)
  })
  await expect(search).toHaveValue('water')
  await page.waitForTimeout(300)
  expect(await heard(), 'an element that left the page says nothing').toEqual(['1 found', '1 found'])
  await server.close()
})

test('Back with radio buttons: the choice of the person stays, and not the one that the app wrote', async ({
  page,
}) => {
  const radios = boxes('radio').replace('value="cities"', 'value="cities" checked')
  const server = await start(page, pick('', `<fieldset><legend>Topic</legend>${radios}</fieldset>`))
  await page.getByRole('radio', { name: 'Ice' }).check()
  await save(page)
  await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
  // The app writes another default now, below the choice of the person.
  await page.route('**/choose', async (route) => {
    const response = await route.fetch()
    const html = (await response.text()).replace(' checked', '').replace('value="carbon"', 'value="carbon" checked')
    await route.fulfill({ response, body: html })
  })
  await page.goBack()
  await extrasReady(page)
  await settle(page)
  await expect(page.locator('input[value="carbon"]')).toHaveAttribute('checked')
  await same(page, ['Ice'])
  await server.close()
})

test('the limit counts only what will post, and a script has room at once after it took a choice away', async ({
  page,
}) => {
  const closed = boxes().replace('value="water"', 'value="water" checked disabled')
  const server = await start(page, pick('max="1"', `<fieldset><legend>Topics</legend>${closed}</fieldset>`))
  await expect(box(page, 'Ice')).not.toHaveAttribute('aria-disabled')
  await box(page, 'Ice').check()
  await expect(box(page, 'Carbon')).toHaveAttribute('aria-disabled', 'true')
  const taken = await page.evaluate(() => {
    const pick = document.querySelector('ubc-pick')!
    const input = (value: string) => pick.querySelector<HTMLInputElement>(`[value="${value}"]`)!
    const isRefused = pick.set(input('carbon'), true)
    input('ice').checked = false
    return [isRefused, pick.set(input('carbon'), true), pick.set(input('water'), false)]
  })
  expect(taken).toEqual([false, true, false])
  expect(await page.evaluate(() => new FormData(document.querySelector('form')!).getAll('topic'))).toEqual(['carbon'])
  await server.close()
})

test('what is chosen shows in the order in which the person chose', async ({ page }) => {
  const server = await start(page, pick())
  for (const name of ['Oceans', 'Water', 'Cities']) await box(page, name).check()
  await expect(chosen(page).locator('.name')).toHaveText(['Oceans', 'Water', 'Cities'])
  await remove(page, 'Water').click()
  await box(page, 'Ice').check()
  await expect(chosen(page).locator('.name')).toHaveText(['Oceans', 'Cities', 'Ice'])
  await server.close()
})

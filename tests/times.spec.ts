// The script of ubc-choice for times to book: `layout`, `max` and `unavailable`. How they look is in times-look.spec.ts.
import { globSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { open } from './open.ts'
import { checkExamples } from './pages.ts'

checkExamples(globSync('examples/times/*.html', { cwd: new URL('../', import.meta.url).pathname }).sort())

let said: string[]
test.beforeEach(({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
})

const settle = (page: Page) =>
  page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))),
  )

const visit = async (page: Page, path: string) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, path)
  await page.waitForFunction(() => customElements.get('ubc-choice'), undefined, { timeout: 3000 })
  await settle(page)
}

const put = async (page: Page, html: string) => {
  await visit(page, 'examples/choice/one.html')
  await page.evaluate((text) => {
    document.body.innerHTML = text
  }, html)
  await settle(page)
}

const time = (value: string, more = '', type = 'radio') =>
  `<label><input type="${type}" name="slot" value="${value}" ${more}> ${value} am <small>Room 214</small></label>`
const day = (name: string, inside: string) =>
  `<fieldset id="${name}"><legend>${name} <small>some free</small></legend>${inside}</fieldset>`
const week = [
  day('Monday', time('10:15') + time('10:30')),
  day('Tuesday', time('11:00') + time('11:15')),
  day('Friday', ''),
].join('')
const choice = (attributes: string, inside = week) =>
  `<main><form method="post" action="sent.html"><ubc-choice name="slot" ${attributes}><fieldset><legend>Which time?</legend>${inside}</fieldset></ubc-choice><button>Send</button><button type="reset">Reset</button></form></main>`

const line = (page: Page, name: string) => page.locator(`#${name} > .ubc-open`)
const input = (page: Page, value: string) => page.locator(`input[value="${value}"]`)
const opened = (page: Page) =>
  page.locator('.ubc-open[aria-expanded="true"]').evaluateAll((all) => all.map((each) => each.parentElement!.id))
const html = (page: Page) => page.locator('ubc-choice').evaluate((el) => el.outerHTML)

/** Counts what changes in the page while `work` runs. */
const changes = async (page: Page, work: () => Promise<unknown>) => {
  await page.evaluate(() => {
    const all: string[] = []
    const watch = new MutationObserver((records) =>
      all.push(...records.map((each) => `${each.type} ${each.attributeName ?? ''} ${each.target.nodeName}`)),
    )
    watch.observe(document.querySelector('ubc-choice')!, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    })
    Object.assign(window, { all })
  })
  await work()
  await settle(page)
  return page.evaluate(() => (window as unknown as { all: string[] }).all)
}

test.describe('layout', () => {
  test('a wrong value warns with the three right ones', async ({ page }) => {
    await put(page, choice('layout="grid"'))
    expect(said).toEqual([expect.stringMatching(/layout="grid".*tiles, days or sheet/)])
    await expect(page.locator('.ubc-open')).toHaveCount(0)
  })

  test('a rating has no layout: it warns, and no button is made', async ({ page }) => {
    await put(page, choice('layout="days" kind="rating"'))
    expect(said).toEqual([expect.stringMatching(/layout.*rating/)])
    await expect(page.locator('.ubc-open')).toHaveCount(0)
  })

  for (const layout of ['tiles', 'days', 'sheet'])
    test(`${layout} with no groups warns, says what to write, and shows all choices`, async ({ page }) => {
      await put(page, choice(`layout="${layout}"`, time('10:15') + time('10:30')))
      expect(said).toEqual([expect.stringMatching(/<fieldset>.*<legend>.*around each day/)])
      await expect(page.locator('.ubc-open')).toHaveCount(0)
      for (const each of await page.locator('input').all()) await expect(each).toBeVisible()
    })

  test('with no layout, and with tiles and sheet, the page stays as the app wrote it', async ({ page }) => {
    for (const attributes of ['', 'layout="tiles"', 'layout="sheet"']) {
      await put(page, choice(attributes))
      const written = await page.evaluate((text) => {
        const box = document.createElement('div')
        box.innerHTML = text
        return box.querySelector('ubc-choice')!.outerHTML
      }, choice(attributes))
      expect(await html(page)).toBe(written)
      await input(page, '10:30').check()
      await settle(page)
      expect(await html(page)).toBe(written)
    }
    expect(said).toEqual([])
  })

  test('the buttons go when layout is removed or changed, and come back', async ({ page }) => {
    await put(page, choice('layout="days"'))
    const set = async (value: string | null) => {
      await page.evaluate((layout) => {
        ;(document.querySelector('ubc-choice') as unknown as { layout: string | null }).layout = layout
      }, value)
      await settle(page)
    }
    for (const value of [null, 'tiles']) {
      await set(value)
      await expect(page.locator('.ubc-open')).toHaveCount(0)
      await set('days')
      expect(await opened(page)).toEqual(['Monday'])
    }
    expect(said).toEqual([])
  })
})

test.describe('layout="days"', () => {
  test('one day is open: the one with a choice, or the first with a free time', async ({ page }) => {
    await put(page, choice('layout="days"', day('Sunday', time('9:00', 'disabled')) + week))
    expect(await opened(page)).toEqual(['Monday'])
    await expect(page.locator('.ubc-open')).toHaveCount(2) // Sunday and Friday have no free time
    await expect(page.locator('legend + .ubc-open')).toHaveCount(2)
    await expect(input(page, '9:00')).toBeVisible()
    await expect(input(page, '11:00')).toBeHidden()
    await put(page, choice('layout="days"', week.replace('value="11:15"', 'value="11:15" checked')))
    expect(await opened(page)).toEqual(['Tuesday'])
    expect(said).toEqual([])
  })

  test('a press opens a day and closes the other, and a press on the open one closes it', async ({ page }) => {
    await put(page, choice('layout="days"'))
    await line(page, 'Tuesday').click()
    expect(await opened(page)).toEqual(['Tuesday'])
    await line(page, 'Tuesday').click()
    expect(await opened(page)).toEqual([])
    await settle(page)
    expect(await opened(page)).toEqual([])
    await line(page, 'Monday').focus()
    await page.keyboard.press('Enter')
    expect(await opened(page)).toEqual(['Monday'])
    await page.keyboard.press('Space')
    expect(await opened(page)).toEqual([])
    await expect(line(page, 'Monday')).toBeFocused()
  })

  test('the button has the name of the day and what is chosen, and the group has its name once', async ({ page }) => {
    await put(page, choice('layout="days"'))
    const button = line(page, 'Monday')
    await expect(button).toHaveText('')
    await expect(button).toHaveAccessibleName('Monday some free')
    await expect(page.locator('#Monday')).toHaveAccessibleName('Monday some free')
    await input(page, '10:15').check()
    await expect(button).toHaveText('Chosen: 10:15 am')
    await expect(button).toHaveAccessibleName('Monday some free Chosen: 10:15 am')
    await expect(page.locator('#Monday')).toHaveAccessibleName('Monday some free')
    await line(page, 'Tuesday').click()
    await input(page, '11:00').check()
    await expect(button).toHaveText('')
    await expect(line(page, 'Tuesday')).toHaveText('Chosen: 11:00 am')
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(line(page, 'Tuesday')).toHaveText('')
  })

  test('our word is in English, and the words of the page keep their language', async ({ page }) => {
    await put(
      page,
      `<div lang="fr">${choice('layout="days"', week.replace('value="10:15"', 'value="10:15" checked'))}</div>`,
    )
    const languages = await line(page, 'Monday').evaluate((el) =>
      [...el.childNodes].map((each) => [
        each.textContent!.trim(),
        (each instanceof Element ? each : el).closest('[lang]')!.getAttribute('lang'),
      ]),
    )
    expect(languages).toEqual([
      ['Chosen:', 'en'],
      ['10:15 am', 'fr'],
    ])
  })

  test('checkboxes: every chosen one is in the line of its day', async ({ page }) => {
    await put(page, choice('layout="days" kind="many"', week.replaceAll('radio', 'checkbox')))
    await input(page, '10:15').check()
    await input(page, '10:30').check()
    await expect(line(page, 'Monday')).toHaveText('Chosen: 10:15 am, 10:30 am')
  })

  test('the pressed line stays under the finger when a day above it closes', async ({ page }) => {
    const long = Array.from({ length: 14 }, (_, i) => time(`8:${10 + i}`)).join('')
    await put(
      page,
      `<div>${'<p>Words</p>'.repeat(20)}</div>${choice('layout="days"', day('Monday', long) + day('Tuesday', long.replaceAll('8:', '9:')) + day('Thursday', time('10:00')))}<div>${'<p>Words</p>'.repeat(40)}</div>`,
    )
    for (const name of ['Tuesday', 'Monday', 'Tuesday', 'Tuesday']) {
      await line(page, name).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await settle(page)
      const top = () => line(page, name).evaluate((el) => el.getBoundingClientRect().top)
      const before = await top()
      await line(page, name).evaluate((el: HTMLElement) => el.click())
      expect(Math.abs((await top()) - before), name).toBeLessThan(2)
      await settle(page)
      expect(Math.abs((await top()) - before), `${name}, later`).toBeLessThan(2)
    }
  })

  for (const [what, attributes, words] of [
    ['radios', 'required', /./],
    ['checkboxes', 'required kind="many"', /^Choose at least one answer\.$/],
  ] as const)
    test(`${what}: a required question with every day closed: Send opens a day, shows the error and moves the focus`, async ({
      page,
    }) => {
      await put(
        page,
        choice(`layout="days" ${attributes}`, what === 'radios' ? week : week.replaceAll('radio', 'checkbox')),
      )
      await line(page, 'Monday').click()
      expect(await opened(page)).toEqual([])
      await page.getByRole('button', { name: 'Send' }).click()
      await expect(input(page, '10:15')).toBeFocused()
      expect(await opened(page)).toEqual(['Monday'])
      await expect(page.locator('.ubc-error')).toHaveText(words)
      await expect(page.locator('.ubc-error')).toBeVisible()
      // The person can close it again, and the error does not open it.
      await line(page, 'Monday').click()
      await settle(page)
      expect(await opened(page)).toEqual([])
      await page.getByRole('button', { name: 'Send' }).click()
      await expect(input(page, '10:15')).toBeFocused()
    })

  test('Send opens a day when only choices that nobody can make are in sight', async ({ page }) => {
    const right = async (value: string, name: string) => {
      await page.getByRole('button', { name: 'Send' }).click()
      await expect(input(page, value)).toBeFocused()
      await expect(page.locator('.ubc-error')).toBeVisible()
      await expect(line(page, name)).toHaveAttribute('aria-expanded', 'true')
    }
    // All times of the open day go.
    await put(page, choice('layout="days" required'))
    await page.evaluate(() => {
      Object.assign(document.querySelector('ubc-choice')!, {
        unavailable: ['10:15', '10:30'].map((value) => ({ value, why: 'Taken.' })),
      })
    })
    await settle(page)
    await expect(input(page, '10:15')).toBeDisabled()
    await right('11:00', 'Tuesday')
    // A day has only disabled times from the start, so it is always open. The person closes the other one.
    await put(page, choice('layout="days" required', day('Sunday', time('9:00', 'disabled')) + week))
    await line(page, 'Monday').click()
    expect(await opened(page)).toEqual([])
    await right('10:15', 'Monday')
  })

  test('Send opens the day of the wrong choice, also when it is in a group inside that day', async ({ page }) => {
    const inner = `<fieldset><legend>Morning</legend>${time('11:00', '', 'checkbox')}</fieldset>`
    await put(
      page,
      choice('layout="days" kind="many" max="1"', day('Monday', time('10:15', '', 'checkbox')) + day('Tuesday', inner)),
    )
    await expect(page.locator('.ubc-open')).toHaveCount(2)
    await input(page, '10:15').check()
    await line(page, 'Tuesday').click()
    await input(page, '11:00').check()
    await line(page, 'Monday').click()
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(input(page, '11:00')).toBeFocused()
    expect(await opened(page)).toEqual(['Tuesday'])
    expect(said).toEqual([])
  })

  test('an app that puts something after the legend: the button keeps the focus, and still covers its line', async ({
    page,
  }) => {
    await put(page, choice('layout="days"'))
    await line(page, 'Tuesday').focus()
    const box = () =>
      line(page, 'Tuesday').evaluate((el) => {
        const [a, b] = [el, el.parentElement!.querySelector('legend')!].map((each) => each.getBoundingClientRect())
        return [a!.top - b!.top, a!.left - b!.left, a!.width - b!.width, a!.height - b!.height].map(Math.round)
      })
    const before = await box()
    await page
      .locator('#Tuesday > legend')
      .evaluate((el) => el.insertAdjacentHTML('afterend', '<p>Bring your notes.</p>'))
    await settle(page)
    await expect(line(page, 'Tuesday')).toBeFocused()
    await expect(page.getByText('Bring your notes.')).toBeHidden()
    expect(await box()).toEqual(before)
    await page.keyboard.press('Enter')
    expect(await opened(page)).toEqual(['Tuesday'])
    await expect(page.getByText('Bring your notes.')).toBeVisible()
    expect(await box()).toEqual(before)
  })

  test('a required question with a later day open: that day stays, and gets the focus', async ({ page }) => {
    await put(
      page,
      `<div>${'<p>Words</p>'.repeat(40)}</div>${choice('layout="days" required')}<div>${'<p>Words</p>'.repeat(40)}</div>`,
    )
    await line(page, 'Tuesday').click()
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(input(page, '11:00')).toBeFocused()
    expect(await opened(page)).toEqual(['Tuesday'])
    await expect(page.locator('.ubc-error')).toBeInViewport()
  })

  test('an app that writes the open day again: it stays open, and the choice and the focus stay', async ({ page }) => {
    await put(page, choice('layout="days"'))
    await line(page, 'Tuesday').click()
    await input(page, '11:00').check()
    await input(page, '11:00').focus() // Safari does not do it for a press
    await page.evaluate(() => {
      const group = document.querySelector('#Tuesday')!
      const legend = document.createElement('legend')
      legend.textContent = 'Tuesday, 1 free'
      group.querySelector('legend')!.replaceWith(legend)
      group.querySelector('label:has([value="11:15"])')!.remove()
      group.insertAdjacentHTML('beforeend', '<label><input type="radio" name="slot" value="11:45"> 11:45 am</label>')
    })
    await settle(page)
    expect(await opened(page)).toEqual(['Tuesday'])
    await expect(line(page, 'Tuesday')).toHaveAccessibleName('Tuesday, 1 free Chosen: 11:00 am')
    await expect(input(page, '11:00')).toBeFocused()
    await expect(input(page, '11:00')).toBeChecked()

    // A new element for each day, with the same times. The choice is in another day.
    await line(page, 'Monday').click()
    await page.evaluate(() => {
      const question = document.querySelector('ubc-choice > fieldset')!
      const copy = document.createElement('div')
      copy.innerHTML = question.innerHTML
      copy.querySelectorAll('.ubc-open').forEach((each) => each.remove())
      copy.querySelector('[value="11:00"]')!.setAttribute('checked', '')
      question.replaceChildren(...copy.childNodes)
    })
    await settle(page)
    expect(await opened(page)).toEqual(['Monday'])
    await expect(line(page, 'Tuesday')).toHaveText('Chosen: 11:00 am')

    // Another week.
    await page.evaluate(
      (text) => {
        for (const group of document.querySelectorAll('fieldset fieldset')) group.remove()
        document.querySelector('ubc-choice > fieldset')!.insertAdjacentHTML('beforeend', text)
      },
      day('Wednesday', time('1:00')) + day('Thursday', time('2:00')),
    )
    await settle(page)
    expect(await opened(page)).toEqual(['Wednesday'])
    expect(said).toEqual([])
  })

  test('the arrow keys never leave the focus on a choice that nobody sees', async ({ page }) => {
    await put(page, choice('layout="days"'))
    await input(page, '10:15').focus()
    await page.keyboard.press('Space')
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp']) {
      await page.keyboard.press(key)
      await settle(page)
      await expect(page.locator('input:focus')).toBeVisible()
      await expect(page.locator('input:checked')).toBeVisible()
      expect(await opened(page)).toHaveLength(1)
    }
  })

  test('with a choice in a closed day, the keyboard still reaches the times of the open day', async ({ page }) => {
    await put(page, choice('layout="days"'))
    await input(page, '10:15').check()
    await line(page, 'Tuesday').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await expect(input(page, '11:00')).toBeFocused()
    await expect(input(page, '10:15')).toBeChecked()
    await page.keyboard.press('Space')
    await expect(input(page, '11:00')).toBeChecked()
    await expect(line(page, 'Monday')).toHaveText('')
  })

  test('a script that chooses a time in a closed day opens it', async ({ page }) => {
    await put(page, choice('layout="days"'))
    await input(page, '11:15').evaluate((el: HTMLInputElement) => {
      el.checked = true
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(await opened(page)).toEqual(['Tuesday'])
  })

  test('back in the history, the day of a choice that the browser restores is open', async ({ page }) => {
    const days = 'examples/times/days.html'
    await visit(page, days)
    // An app can leave out autocomplete="off". Then the browser restores the choice.
    const body = readFileSync(new URL(`../${days}`, import.meta.url), 'utf8').replaceAll(' autocomplete="off"', '')
    await page.route(`**/${days}`, (route) => route.fulfill({ body, contentType: 'text/html' }))
    await page.reload()
    await page.locator('fieldset fieldset').nth(2).locator('.ubc-open').click()
    await input(page, '14-1045').check()
    await page.goto('http://ubc.test/examples/times/none.html')
    await page.goBack()
    await expect(input(page, '14-1045')).toBeChecked()
    await expect(input(page, '14-1045')).toBeVisible()
    await expect(page.locator('.ubc-open[aria-expanded="true"]')).toHaveCount(1)
    await expect(page.locator('.ubc-open[aria-expanded="true"]')).toHaveText('Chosen: 10:45 am')
  })

  test('a drawing with nothing new changes nothing, and a copy works by itself', async ({ page }) => {
    await put(page, choice('layout="days"', week.replace('value="10:15"', 'value="10:15" checked')))
    expect(
      await changes(page, () =>
        page.evaluate(() => {
          document.querySelector('ubc-choice')!.dispatchEvent(new Event('change'))
        }),
      ),
    ).toEqual([])
    await page.evaluate(() => {
      const copy = document.querySelector('form')!.cloneNode(true) as HTMLElement
      copy.id = 'copy'
      copy.querySelectorAll('legend')[1]!.textContent = 'Another Monday'
      document.querySelector('main')!.append(copy)
    })
    await settle(page)
    const copied = page.locator('#copy .ubc-open')
    await expect(copied).toHaveCount(2)
    await expect(copied.first()).toHaveAccessibleName('Another Monday Chosen: 10:15 am')
    await copied.nth(1).click()
    await expect(copied.nth(1)).toHaveAttribute('aria-expanded', 'true')
    await expect(line(page, 'Monday').first()).toHaveAttribute('aria-expanded', 'true')
  })

  test('a question that is closed or marked has every day open', async ({ page }) => {
    await put(page, choice('layout="days"').replace('<fieldset>', '<fieldset disabled>'))
    await expect(page.locator('.ubc-open')).toHaveCount(0)
    for (const each of await page.locator('input').all()) await expect(each).toBeVisible()
  })
})

/** Everything that the status of the element said, in order, from now on. */
const listen = (page: Page) =>
  page.evaluate(() => {
    const status = document.querySelector('ubc-choice')!.shadowRoot!.querySelector('[role="status"]')!
    const heard: string[] = []
    new MutationObserver(() => {
      if (status.textContent) heard.push(status.textContent.trim())
    }).observe(status, { childList: true, characterData: true, subtree: true })
    Object.assign(window, { heard })
  })
/** An announcement waits a moment, so this waits longer. */
const heard = async (page: Page) => {
  await page.waitForTimeout(250)
  return page.evaluate(() => (window as unknown as { heard: string[] }).heard)
}

test.describe('max', () => {
  const topics = (attributes: string, more = '') =>
    choice(attributes, ['a', 'b', 'c', 'd'].map((each) => time(each, more, 'checkbox')).join(''))
  const error = (page: Page) => page.locator('.ubc-error')

  test('one too many shows the error at once, says it once, and disables nothing', async ({ page }) => {
    await put(page, topics('kind="many" max="2" required'))
    await listen(page)
    await input(page, 'c').check()
    await input(page, 'b').check()
    await expect(error(page)).toHaveCount(0)
    await input(page, 'a').check()
    await expect(error(page)).toHaveText('Choose at most 2.')
    await expect(error(page)).toHaveAttribute('lang', 'en')
    await expect(input(page, 'a')).toHaveAccessibleDescription('Choose at most 2.')
    await expect(input(page, 'c')).toHaveAccessibleDescription('')
    expect(await heard(page)).toEqual(['Choose at most 2.'])
    await input(page, 'd').check()
    await expect(page.locator('input:disabled')).toHaveCount(0)
    expect(await heard(page)).toEqual(['Choose at most 2.'])

    const posted = page
      .waitForRequest((request) => request.method() === 'POST', { timeout: 1000 })
      .catch(() => undefined)
    await page.getByRole('button', { name: 'Send' }).click()
    expect(await posted).toBeUndefined()
    await expect(input(page, 'a')).toBeFocused()

    await input(page, 'c').uncheck()
    await expect(error(page)).toHaveText('Choose at most 2.')
    await input(page, 'b').uncheck()
    await expect(error(page)).toHaveCount(0)
    await expect(input(page, 'a')).toHaveAccessibleDescription('')
    await expect(page.locator('ubc-choice').getByRole('status')).toHaveText('')
    expect(await page.evaluate(() => document.forms[0]!.checkValidity())).toBe(true)

    await input(page, 'b').check()
    expect(await heard(page)).toEqual(['Choose at most 2.', 'Choose at most 2.'])
  })

  test('after Send, the error is in sight, also when the first choice that a person can make is far down', async ({
    page,
  }) => {
    const all = Array.from({ length: 20 }, (_, i) => time(`t${i}`, i < 12 ? 'disabled' : '')).join('')
    await put(page, choice('required', all))
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(input(page, 't12')).toBeFocused()
    await settle(page)
    await expect(error(page)).toBeInViewport()
  })

  test('with none chosen, a required question still asks for one', async ({ page }) => {
    await put(page, topics('kind="many" max="2" required'))
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(error(page)).toHaveText('Choose at least one answer.')
    await input(page, 'a').check()
    await expect(error(page)).toHaveCount(0)
  })

  test('a page that opens with too many shows the error, and a reset takes it away', async ({ page }) => {
    await put(page, topics('kind="many" max="1"', 'checked'))
    await expect(error(page)).toHaveText('Choose at most 1.')
    await page.evaluate(() => {
      for (const each of document.querySelectorAll('input')) each.defaultChecked = false
    })
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(error(page)).toHaveCount(0)
  })

  for (const [attributes, type] of [
    ['max="2"', 'radio'],
    ['max="2" kind="rating"', 'radio'],
    ...['0', '1.5', '-1', 'two', ''].map((max) => [`kind="many" max="${max}"`, 'checkbox']),
  ] as [string, string][])
    test(`${attributes} warns and does nothing`, async ({ page }) => {
      await put(page, choice(attributes, ['a', 'b', 'c'].map((each) => time(each, 'checked', type)).join('')))
      expect(said).toEqual([expect.stringMatching(/max=.*kind="many".*whole number/)])
      await expect(error(page)).toHaveCount(0)
      expect(await page.evaluate(() => document.forms[0]!.checkValidity())).toBe(true)
    })
})

test.describe('unavailable', () => {
  type Gone = { value: string; why: string }
  const set = async (page: Page, value: unknown) => {
    await page.evaluate((list) => {
      ;(document.querySelector('ubc-choice') as unknown as { unavailable: unknown }).unavailable = list
    }, value)
    await settle(page)
  }
  const get = (page: Page) =>
    page.evaluate(() => (document.querySelector('ubc-choice') as unknown as { unavailable: Gone[] }).unavailable)
  const why = (page: Page, value: string) => page.locator(`label:has([value="${value}"]) > .ubc-why`)
  const taken = 'Just taken. Choose another.'

  test('a choice that nobody chose is disabled and says why, and comes back', async ({ page }) => {
    await put(page, choice('', time('9:00', 'disabled') + week))
    await listen(page)
    const before = await html(page)
    await set(page, [
      { value: '10:15', why: 'Just taken' },
      { value: '9:00', why: 'Past' },
      { value: 'nobody has this', why: 'x' },
    ])
    await expect(input(page, '10:15')).toBeDisabled()
    await expect(why(page, '10:15')).toHaveText('Just taken')
    await expect(page.locator('label:has([value="10:15"]) > :last-child')).toHaveClass('ubc-why')
    await expect(input(page, '10:15')).toHaveAccessibleName('10:15 am Room 214 Just taken')
    await expect(input(page, '10:30')).toBeEnabled()
    expect(await get(page)).toHaveLength(3)
    await set(page, [])
    await expect(input(page, '10:15')).toBeEnabled()
    await expect(input(page, '9:00')).toBeDisabled() // the app did that
    await expect(page.locator('.ubc-why')).toHaveCount(0)
    expect((await html(page)).replace(/\s+/g, '')).toBe(before.replace(/\s+/g, ''))
    expect(await heard(page)).toEqual([])
    expect(said).toEqual([])
  })

  test('the chosen one stays chosen, says why once, and is disabled when the person chooses another', async ({
    page,
  }) => {
    await put(page, `<div lang="fr">${choice('required')}</div>`)
    await listen(page)
    await input(page, '10:15').check()
    await input(page, '10:15').focus()
    await input(page, '10:15').evaluate((el) => Object.assign(window, { el }))
    for (let times = 0; times < 2; times++) await set(page, [{ value: '10:15', why: taken }])
    await expect(input(page, '10:15')).toBeChecked()
    await expect(input(page, '10:15')).toBeEnabled()
    await expect(input(page, '10:15')).toBeFocused()
    await expect(why(page, '10:15')).toHaveText(taken)
    expect(await heard(page)).toEqual([`10:15 am. ${taken}`])
    await expect(page.locator('ubc-choice').getByRole('status').locator('span')).toHaveAttribute('lang', 'fr')
    expect(await changes(page, () => set(page, [{ value: '10:15', why: taken }]))).toEqual([])
    await input(page, '11:00').check()
    await expect(input(page, '10:15')).toBeDisabled()
    await expect(input(page, '11:00')).toBeChecked()
    expect(await input(page, '10:15').evaluate((el) => el === (window as unknown as { el: unknown }).el)).toBe(true)
    expect(await heard(page)).toEqual([`10:15 am. ${taken}`])
    await set(page, [])
    await expect(input(page, '10:15')).toBeEnabled()
  })

  test('two chosen ones are said together, and each only once', async ({ page }) => {
    await put(page, choice('kind="many"', week.replaceAll('radio', 'checkbox')))
    for (const value of ['10:15', '10:30', '11:00']) await input(page, value).check()
    await listen(page)
    await set(page, [
      { value: '10:15', why: 'Taken.' },
      { value: '10:30', why: 'Taken.' },
    ])
    expect(await heard(page)).toEqual(['10:15 am. Taken. 10:30 am. Taken.'])
    await set(
      page,
      ['10:15', '10:30', '11:00'].map((value) => ({ value, why: 'Taken.' })),
    )
    expect(await heard(page)).toEqual(['10:15 am. Taken. 10:30 am. Taken.', '11:00 am. Taken.'])
  })

  test('two days with the same words: both are said, and both days open', async ({ page }) => {
    await put(page, choice('kind="many" layout="days"', day('Monday', same('m')) + day('Tuesday', same('t'))))
    await listen(page)
    await line(page, 'Monday').click()
    await set(page, [
      { value: 'm', why: 'Taken.' },
      { value: 't', why: 'Taken.' },
    ])
    expect(await heard(page)).toEqual(['10:15 am. Taken. 10:15 am. Taken.'])
    expect(await opened(page)).toEqual(['Monday', 'Tuesday'])
  })

  const same = (value: string) => `<label><input type="checkbox" name="slot" value="${value}" checked> 10:15 am</label>`
  const gone = (...values: string[]) => values.map((value) => ({ value, why: 'Taken.' }))

  test('the same words in two days, one after the other: each is said, and each day opens', async ({ page }) => {
    await put(page, choice('kind="many" layout="days"', day('Monday', same('m')) + day('Tuesday', same('t'))))
    await listen(page)
    await set(page, gone('m'))
    expect(await heard(page)).toEqual(['10:15 am. Taken.'])
    expect(await opened(page)).toEqual(['Monday'])
    await set(page, gone('m', 't'))
    expect(await opened(page)).toEqual(['Monday', 'Tuesday'])
    expect(await heard(page)).toEqual(['10:15 am. Taken.', '10:15 am. Taken.'])
  })

  test('two lists before the first is spoken: both are said', async ({ page }) => {
    await put(page, choice('kind="many"', week.replaceAll('radio', 'checkbox')))
    for (const value of ['10:15', '10:30']) await input(page, value).check()
    await listen(page)
    await page.evaluate(
      async (lists) => {
        for (const unavailable of lists) {
          Object.assign(document.querySelector('ubc-choice')!, { unavailable })
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        }
      },
      [gone('10:15'), gone('10:15', '10:30')],
    )
    expect(await heard(page)).toEqual(['10:15 am. Taken. 10:30 am. Taken.'])
  })

  test('a tab in the background: on the way back, a person hears each choice that is still gone', async ({ page }) => {
    await put(page, choice('kind="many"', week.replaceAll('radio', 'checkbox')))
    for (const value of ['10:15', '10:30', '11:00']) await input(page, value).check()
    await listen(page)
    const hide = (hidden: boolean) =>
      page.evaluate((hidden) => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
        document.dispatchEvent(new Event('visibilitychange'))
      }, hidden)
    await hide(true)
    for (const list of [gone('10:15'), gone('10:15', '10:30'), gone('10:30', '11:00')]) {
      await set(page, list)
      await page.waitForTimeout(150)
    }
    expect(await heard(page)).toEqual([])
    await hide(false)
    expect(await heard(page)).toEqual(['10:30 am. Taken. 11:00 am. Taken.'])
  })

  test('the result of a question is said, also when a chosen choice was gone', async ({ page }) => {
    await put(page, choice(''))
    await input(page, '10:15').check()
    await page.getByRole('button', { name: 'Send' }).focus()
    await set(page, gone('10:15'))
    await listen(page)
    await heard(page)
    await page.evaluate(() => {
      const group = document.querySelector('fieldset')!
      group.disabled = true
      group.querySelector('legend')!.insertAdjacentHTML('afterend', '<p data-mark="wrong">Someone else has it.</p>')
    })
    await settle(page)
    expect((await heard(page)).at(-1)).toBe('Someone else has it.')
  })

  test('days: all times of the open day go, and one press opens the day that the person presses', async ({ page }) => {
    await put(page, choice('layout="days"', week + day('Wednesday', time('1:00'))))
    await line(page, 'Monday').focus()
    await set(page, gone('10:15', '10:30'))
    await line(page, 'Wednesday').click()
    expect(await opened(page)).toEqual(['Wednesday'])
    await expect(line(page, 'Monday')).toHaveCount(0)

    // The same for a press outside the question, while a choice that is gone has the focus.
    await put(page, choice('layout="days"', week))
    await page.evaluate(() => {
      document.forms[0]!.addEventListener('submit', (event) => {
        event.preventDefault()
        document.title = 'sent'
      })
    })
    await input(page, '10:30').focus()
    await set(page, gone('10:15', '10:30'))
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page).toHaveTitle('sent')
    await expect(input(page, '10:30')).toBeDisabled()
  })

  test('the focus on a choice that nobody chose stays, and the choice is disabled when the person leaves it', async ({
    page,
  }) => {
    await put(page, choice(''))
    await input(page, '10:15').focus()
    await set(page, [{ value: '10:15', why: taken }])
    await expect(input(page, '10:15')).toBeFocused()
    await expect(why(page, '10:15')).toHaveText(taken)
    await page.keyboard.press('Tab')
    await expect(input(page, '10:15')).not.toBeFocused()
    await expect(input(page, '10:15')).toBeDisabled()
  })

  test('days: the day of a chosen one that is gone opens, and the focus stays', async ({ page }) => {
    await put(page, choice('layout="days"'))
    await input(page, '10:15').check()
    await line(page, 'Tuesday').click()
    await line(page, 'Tuesday').focus()
    await set(page, [{ value: '10:15', why: taken }])
    await expect(input(page, '10:15')).toBeVisible()
    await expect(why(page, '10:15')).toBeVisible()
    await expect(line(page, 'Tuesday')).toBeFocused()
    await line(page, 'Monday').click()
    await set(page, [{ value: '10:15', why: taken }])
    expect(await opened(page)).toEqual([]) // the person closed it
  })

  test('days: the line of a day says that its chosen time is gone, also when another day is open', async ({ page }) => {
    await put(page, `<div lang="fr">${choice('layout="days"')}</div>`)
    await input(page, '10:15').check()
    await set(page, [{ value: '10:15', why: taken }])
    await line(page, 'Tuesday').click()
    expect(await opened(page)).toEqual(['Tuesday'])
    const button = line(page, 'Monday')
    await expect(button).toHaveText(`Chosen: 10:15 am. ${taken}`)
    await expect(button).toHaveAccessibleName(`Monday some free Chosen: 10:15 am. ${taken}`)
    await expect(button.locator('[lang="en"]')).toHaveText('Chosen:')
    expect(await changes(page, () => set(page, [{ value: '10:15', why: taken }]))).toEqual([])
    await set(page, [])
    await expect(button).toHaveText('Chosen: 10:15 am')
  })

  test('days: a line with more than one chosen time says which one is gone', async ({ page }) => {
    const times = ['1:00', '2:00', '3:00'].map((each) => time(each, 'checked', 'checkbox')).join('')
    await put(page, choice('layout="days" kind="many"', day('Monday', times)))
    await expect(line(page, 'Monday')).toHaveText('Chosen: 1:00 am, 2:00 am, 3:00 am')
    await set(page, gone('2:00'))
    await expect(line(page, 'Monday')).toHaveText('Chosen: 1:00 am, 2:00 am. Taken. 3:00 am')
    await set(page, gone('1:00', '3:00'))
    await expect(line(page, 'Monday')).toHaveText('Chosen: 1:00 am. Taken. 2:00 am, 3:00 am. Taken.')
  })

  test('days: the last free time of a day goes while its button has the focus', async ({ page }) => {
    await put(page, choice('layout="days"'))
    await line(page, 'Tuesday').focus()
    await set(page, [
      { value: '11:00', why: taken },
      { value: '11:15', why: taken },
    ])
    await expect(line(page, 'Tuesday')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(line(page, 'Tuesday')).toHaveCount(0)
    await expect(input(page, '11:00')).toBeVisible()
  })

  test('the wrong shape warns and changes nothing', async ({ page }) => {
    await put(page, choice(''))
    await set(page, [{ value: '10:15', why: taken }])
    for (const wrong of [
      '10:15',
      null,
      ['10:15'],
      [{ value: 10, why: 'x' }],
      [{ value: '10:15' }],
      [null],
      { value: '10:15', why: 'x' },
    ]) {
      await set(page, wrong)
      expect(await get(page)).toEqual([{ value: '10:15', why: taken }])
    }
    expect(said).toEqual([expect.stringMatching(/unavailable.*value: string, why: string/)]) // one warning is said once
    await expect(input(page, '10:15')).toBeDisabled()
  })

  test('a list that is set before the element is defined, or with new choices, still counts', async ({ page }) => {
    await put(page, '<main></main>')
    await page.evaluate(
      ({ text, why }) => {
        const page = document.implementation.createHTMLDocument()
        page.body.innerHTML = text
        const el = page.querySelector('ubc-choice')!
        Object.assign(el, { unavailable: [{ value: '10:15', why }] })
        document.querySelector('main')!.append(el)
      },
      { text: choice(''), why: taken },
    )
    await settle(page)
    await expect(input(page, '10:15')).toBeDisabled()
    await page.evaluate(
      (text) => {
        document.querySelector('#Monday')!.innerHTML = text
      },
      `<legend>Monday</legend>${time('10:15') + time('10:45')}`,
    )
    await settle(page)
    await expect(input(page, '10:15')).toBeDisabled()
    await expect(why(page, '10:15')).toHaveText(taken)
    await expect(input(page, '10:45')).toBeEnabled()
    expect(said).toEqual([])
  })
})

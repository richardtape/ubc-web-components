import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import { makeSheet } from '../examples/times/bookings.js'
import { startClass, type Route } from './class-server.ts'

const monday = new Date('2027-01-11T15:00:00Z') // 8 am in Vancouver, before each time below

const slot = (id: string, starts: string, day: string, time: string, places = 1, place = 'Room 214') => ({
  id,
  starts: `${starts}-07:00`,
  day,
  time,
  place,
  places,
})
const times = () => [
  slot('thu-1030', '2027-01-14T10:30', 'Thursday 14 January', '10:30 am'),
  slot('thu-1045', '2027-01-14T10:45', 'Thursday 14 January', '10:45 am'),
  slot('fri-1300', '2027-01-15T13:00', 'Friday 15 January', '1:00 pm', 2, 'Online'),
]

/** The example's rules on the test server, as server.js puts them on Express. */
async function start(list = times(), now = monday) {
  const sheet = makeSheet(list)
  type Answer = { status: number; html?: string }
  const route =
    (answer: (person: string, fields: Record<string, string>, now: Date) => Answer): Route =>
    async ({ person, form, now, send }) => {
      const { status, html = '' } = answer(person!, Object.fromEntries(await form()), now)
      // `no-store`: going back loads the page again, as in a browser that did not keep it.
      send(status, html, { 'cache-control': 'no-store', ...(status === 303 ? { location: '/times' } : {}) })
    }
  const server = await startClass({
    now,
    routes: {
      'GET /times': route((person, _, at) => sheet.show(person, at)),
      'POST /bookings': route(sheet.book),
      'POST /bookings/cancel': route(sheet.cancel),
    },
  })
  const cookie = (person: string) => ({ cookie: `person=${encodeURIComponent(person)}` })
  const get = async (person: string) => (await fetch(`${server.url}/times`, { headers: cookie(person) })).text()
  const post = async (person: string, fields: Record<string, string>, path = '/bookings') => {
    const answer = await fetch(server.url + path, {
      method: 'POST',
      redirect: 'manual',
      headers: cookie(person),
      body: new URLSearchParams(fields),
    })
    return { status: answer.status, location: answer.headers.get('location'), html: await answer.text() }
  }
  return { ...server, sheet, get, post }
}

const choices = (html: string) =>
  [...html.matchAll(/<input [^>]*value="([^"]*)"(?![^>]*disabled)[^>]*>/g)].map((match) => match[1])

test('30 people post for one place at once: one 303, 29 answers of 409, one booking', async () => {
  const server = await start()
  try {
    const people = Array.from({ length: 30 }, (_, n) => `Student ${n}`)
    const answers = await Promise.all(people.map((person) => server.post(person, { slot: 'thu-1030' })))
    expect(answers.map(({ status }) => status).sort()).toEqual([303, ...Array(29).fill(409)])
    expect(people.filter((person) => server.sheet.held(person))).toHaveLength(1)
    for (const { status, html } of answers) {
      if (status !== 409) continue
      expect(html).toMatch(/<ubc-app [^>]*>\s*<ubc-message kind="failed">/) // the first thing on the page
      expect(choices(html)).toEqual(['thu-1045', 'fri-1300']) // a fresh list
      expect(html).not.toContain('checked')
    }
  } finally {
    await server.close()
  }
})

test('a time with two places goes to two people', async () => {
  const server = await start()
  try {
    const answers = await Promise.all(['A', 'B', 'C'].map((person) => server.post(person, { slot: 'fri-1300' })))
    expect(answers.map(({ status }) => status).sort()).toEqual([303, 303, 409])
  } finally {
    await server.close()
  }
})

test('the same person posts twice at once: one booking, and both answers show it', async () => {
  const server = await start()
  try {
    const answers = await Promise.all([1, 2].map(() => server.post('Ada', { slot: 'thu-1030' })))
    expect(answers.map(({ status, location }) => [status, location])).toEqual([
      [303, '/times'],
      [303, '/times'],
    ])
    for (const page of await Promise.all(answers.map(() => server.get('Ada'))))
      expect(page).toContain('You have Thursday 14 January, 10:30 am')
    // One booking: after one cancel, the person has none, and the place is free.
    await server.post('Ada', { slot: 'thu-1030' }, '/bookings/cancel')
    expect(server.sheet.held('Ada')).toBeUndefined()
    expect((await server.post('Bo', { slot: 'thu-1030' })).status).toBe(303)
  } finally {
    await server.close()
  }
})

test('a change that fails keeps the old booking, and the page says so', async () => {
  const server = await start()
  try {
    await server.post('Ada', { slot: 'thu-1030' })
    await server.post('Bo', { slot: 'thu-1045' })
    const answer = await server.post('Ada', { slot: 'thu-1045', about: 'The lab' })
    expect(answer.status).toBe(409)
    expect(answer.html).toMatch(/<ubc-message kind="failed">\s*<p>[^<]*You still have Thursday 14 January, 10:30 am\./)
    expect(answer.html).not.toContain('checked')
    expect(answer.html).toContain('>The lab</textarea>') // the words that the person wrote are not lost
    expect(server.sheet.held('Ada').id).toBe('thu-1030')
    expect(server.sheet.held('Bo').id).toBe('thu-1045')
  } finally {
    await server.close()
  }
})

test('a change that works frees the old time, and a late cancel of the old one does nothing', async () => {
  const server = await start()
  try {
    await server.post('Ada', { slot: 'thu-1030' })
    expect((await server.post('Ada', { slot: 'thu-1045' })).status).toBe(303)
    expect((await server.post('Ada', { slot: 'thu-1030' }, '/bookings/cancel')).status).toBe(303) // from an old tab
    expect(server.sheet.held('Ada').id).toBe('thu-1045')
    expect((await server.post('Bo', { slot: 'thu-1030' })).status).toBe(303)
  } finally {
    await server.close()
  }
})

test('a past time, and one that is not offered, are refused', async () => {
  const server = await start(times(), new Date('2027-01-14T17:35:00Z')) // Thursday 10:35 am in Vancouver
  try {
    for (const fields of [{ slot: 'thu-1030' }, { slot: 'thu-0900' }])
      expect((await server.post('Ada', fields)).status, JSON.stringify(fields)).toBe(409)
    expect(server.sheet.held('Ada')).toBeUndefined()
    const page = await server.get('Ada')
    expect(choices(page)).toEqual(['thu-1045', 'fri-1300'])
    expect(page).not.toContain('10:30 am')
    server.setNow(new Date('2027-01-16T17:00:00Z'))
    expect(await server.get('Ada')).toContain('<ubc-message kind="empty">')
  } finally {
    await server.close()
  }
})

const failure = (html: string) =>
  html
    .match(/<ubc-message kind="failed">([\s\S]*?)<\/ubc-message>/)?.[1]
    ?.replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

test('a post with no choice answers 400 and asks for one', async () => {
  const server = await start()
  try {
    for (const fields of [{ about: 'The lab' }, { slot: '', about: 'The lab' }]) {
      const answer = await server.post('Ada', fields as Record<string, string>)
      expect(answer.status).toBe(400)
      expect(failure(answer.html)).toBe('Choose a time.')
      expect(answer.html).toContain('>The lab</textarea>')
    }
    await server.post('Ada', { slot: 'thu-1030' })
    expect(failure((await server.post('Ada', {})).html)).toBe(
      'Choose a time. You still have Thursday 14 January, 10:30 am.',
    )
  } finally {
    await server.close()
  }
})

test('when the last free time goes, the page does not ask for another, and shows the words of the person', async () => {
  const server = await start([slot('a', '2027-01-14T10:30', 'Thursday', '10:30 am')])
  try {
    await server.post('Bo', { slot: 'a' })
    for (const [fields, status, problem] of [
      [{ slot: 'a' }, 409, 'That time is not free now. '],
      [{}, 400, ''],
    ] as const) {
      const answer = await server.post('Ada', { ...fields, about: 'The <lab>' })
      expect(answer.status).toBe(status)
      expect(failure(answer.html)).toBe(`${problem}No time is free now. You wrote: The &#60;lab&#62;`)
    }
    expect(await server.get('Ada')).not.toContain('The &#60;lab&#62;')
  } finally {
    await server.close()
  }
})

test('a person with a booking keeps the new words when no other time is free', async () => {
  const server = await start(times().slice(0, 2))
  try {
    await server.post('Ada', { slot: 'thu-1030' })
    await server.post('Bo', { slot: 'thu-1045' })
    const answer = await server.post('Ada', { slot: 'thu-1045', about: 'New words' })
    expect(failure(answer.html)).toBe(
      'That time is not free now. You still have Thursday 14 January, 10:30 am. You wrote: New words',
    )
  } finally {
    await server.close()
  }
})

test('a booking whose time has started still shows, with nothing to keep or cancel, and another time can be booked', async () => {
  const server = await start()
  try {
    await server.post('Ada', { slot: 'thu-1030', about: 'Old note' })
    server.setNow(new Date('2027-01-14T17:31:00Z')) // one minute after the start
    const page = await server.get('Ada')
    expect(page).toMatch(
      /<ubc-message>\s*<p><strong>You had Thursday 14 January, 10:30 am\.<\/strong> Room 214\. That time has started\.<\/p>/,
    )
    expect(page).not.toMatch(/You have|You keep|Cancel this booking|Move to/)
    expect(page.indexOf('You had')).toBeLessThan(page.indexOf('<ubc-choice'))
    expect(choices(page)).toEqual(['thu-1045', 'fri-1300'])
    expect(page).toContain('rows="2"></textarea>') // the box for the new booking does not have the old note
    expect((await server.post('Ada', { slot: 'thu-1045' })).status).toBe(303)
    expect(server.sheet.held('Ada').id).toBe('thu-1045')
  } finally {
    await server.close()
  }
})

test('a cancel from an old tab, after the start, changes nothing', async () => {
  const server = await start()
  try {
    await server.post('Ada', { slot: 'thu-1030' })
    server.setNow(new Date('2027-01-14T17:31:00Z'))
    expect((await server.post('Ada', { slot: 'thu-1030' }, '/bookings/cancel')).status).toBe(303)
    expect(server.sheet.held('Ada')?.id).toBe('thu-1030')
    expect(await server.get('Ada')).toContain('You had Thursday 14 January, 10:30 am')
  } finally {
    await server.close()
  }
})

test('a cancel with no slot, from a person with no booking, changes nothing', async () => {
  const server = await start()
  try {
    expect((await server.post('Ada', {}, '/bookings/cancel')).status).toBe(303)
  } finally {
    await server.close()
  }
})

test('no page for a student holds the name of another person', async () => {
  const server = await start()
  try {
    const pages = [(await server.post('Ada Lovelace', { slot: 'thu-1030', about: 'My grade' })).html]
    pages.push(await server.get('Grace'))
    pages.push((await server.post('Grace', { slot: 'thu-1030' })).html)
    await server.post('Grace', { slot: 'fri-1300' })
    pages.push(await server.get('Grace'))
    pages.push((await server.post('Grace', { slot: 'thu-1030' })).html)
    pages.push((await server.post('Grace', { slot: 'thu-1030' }, '/bookings/cancel')).html)
    for (const html of pages) expect(html).not.toMatch(/Ada|Lovelace|My grade/)
  } finally {
    await server.close()
  }
})

test('words from a person and from the app are text, not HTML', async () => {
  const server = await start([
    slot('a&"b', '2027-01-14T10:30', '<i>Day</i>', '<b>10</b>', 1, '<img src=x>'),
    slot('c', '2027-01-14T10:45', '<i>Day</i>', '11'),
  ])
  try {
    const free = await server.get('Ada')
    expect(free).not.toMatch(/<i>|<b>|<img/)
    expect(free).toContain('value="a&#38;&#34;b"')
    await server.post('Ada', { slot: 'a&"b', about: '</textarea><script>x</script>' })
    const mine = await server.get('Ada')
    expect(mine).not.toMatch(/<i>|<b>|<img|<script>/)
    expect(mine).toContain('&#60;/textarea&#62;&#60;script&#62;')
  } finally {
    await server.close()
  }
})

test('a taken time is not in the page as a choice', async () => {
  const server = await start()
  try {
    await server.post('Ada', { slot: 'thu-1030' })
    const page = await server.get('Grace')
    expect(page).not.toContain('value="thu-1030"')
    expect(page).toMatch(/<legend>Thursday 14 January <small>1 free<\/small><\/legend>/)
    expect(page).toMatch(/<details><summary>1 taken<\/summary> <p>10:30 am<\/p><\/details>/)
    await server.post('Bo', { slot: 'thu-1045' })
    expect(await server.get('Grace')).toContain('<small>All 2 taken</small>')
  } finally {
    await server.close()
  }
})

/** A browser of one person. It keeps what the page says is wrong. */
async function visit(browser: Browser, url: string, options: BrowserContextOptions = {}) {
  const context = await browser.newContext(options)
  await context.addCookies([{ name: 'person', value: 'Ada', url }])
  const page = await context.newPage()
  const wrong: string[] = []
  page.on('pageerror', (error) => wrong.push(error.message))
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) wrong.push(message.text())
  })
  await page.goto(`${url}/times`)
  return { context, page, wrong }
}
const pick = (page: Page, id: string) => page.locator(`label:has(input[value="${id}"])`).click()
const press = (page: Page, name: string) => page.getByRole('button', { name }).click()

for (const javaScriptEnabled of [true, false]) {
  test(`books, changes and cancels, ${javaScriptEnabled ? 'with' : 'without'} the script`, async ({ browser }) => {
    const server = await start()
    const { context, page, wrong } = await visit(browser, server.url, { javaScriptEnabled })
    try {
      if (javaScriptEnabled) await page.waitForFunction(() => customElements.get('ubc-choice'))
      await pick(page, 'thu-1030')
      await page.getByRole('textbox').fill('The lab')
      await press(page, 'Book this time')
      await expect(page.locator('ubc-message')).toContainText('You have Thursday 14 January, 10:30 am')
      await expect(page.locator('input[value="thu-1030"]')).toBeDisabled()
      await expect(page.getByRole('textbox')).toHaveValue('The lab')

      await pick(page, 'thu-1045')
      await press(page, 'Move to this time')
      await expect(page.locator('ubc-message')).toContainText('You have Thursday 14 January, 10:45 am')
      await expect(page.locator('input[value="thu-1030"]')).toBeEnabled()

      await press(page, 'Cancel this booking')
      await expect(page.getByRole('button', { name: 'Book this time' })).toBeVisible()
      await expect(page.locator('ubc-message')).toHaveCount(0)
      expect(server.sheet.held('Ada')).toBeUndefined()
      expect(wrong).toEqual([])
    } finally {
      await context.close()
      await server.close()
    }
  })
}

test('back after a booking chooses no time that the person did not choose', async ({ browser, browserName }) => {
  const five = ['a', 'b', 'c', 'd', 'e'].map((id, n) =>
    slot(id, `2027-01-14T1${n}:00`, 'Thursday 14 January', `1${n}:00`),
  )
  const server = await start(five)
  const { context, page } = await visit(browser, server.url)
  try {
    await page.waitForFunction(() => customElements.get('ubc-choice'))
    await pick(page, 'c')
    await press(page, 'Book this time')
    await expect(page.locator('ubc-message')).toContainText('You have')
    await server.post('Bo', { slot: 'a' })
    await page.goBack()
    // Chromium and WebKit load the page again, with a shorter list. Firefox shows the page that it kept.
    if (browserName !== 'firefox') await expect(page.locator('input[value="a"]')).toHaveCount(0)
    await page.waitForLoadState()
    await page.waitForTimeout(500) // the browser puts old choices back after the page loads
    expect(
      await page
        .locator('input:checked')
        .evaluateAll((all) => all.map((input) => (input as HTMLInputElement).value).filter((value) => value !== 'c')),
    ).toEqual([])
  } finally {
    await context.close()
    await server.close()
  }
})

test('with no time to choose, the page has no ubc-choice, and says so', async () => {
  const server = await start(times().slice(0, 2))
  try {
    await server.post('Ada', { slot: 'thu-1030' })
    await server.post('Bo', { slot: 'thu-1045' })
    for (const [person, heading] of [
      ['Ada', 'No other time is free'],
      ['Grace', 'No time is free'],
    ] as const) {
      const page = await server.get(person)
      expect(page).not.toContain('<ubc-choice')
      expect(page).toContain(`<h2>${heading}</h2>`)
    }
  } finally {
    await server.close()
  }
})

test('a browser in Asia/Tokyo and one in America/Vancouver show the same words', async ({ browser }) => {
  const server = await start()
  await server.post('Ada', { slot: 'thu-1030' })
  try {
    const [tokyo, vancouver] = await Promise.all(
      ['Asia/Tokyo', 'America/Vancouver'].map(async (timezoneId) => {
        const { context, page } = await visit(browser, server.url, { timezoneId })
        await page.waitForFunction(() => customElements.get('ubc-choice'))
        const words = await page.locator('body').innerText()
        await context.close()
        return words
      }),
    )
    expect(tokyo).toContain('Thursday 14 January, 10:30 am')
    expect(tokyo).toBe(vancouver)
  } finally {
    await server.close()
  }
})

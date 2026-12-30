// The rules of examples/notes/server.js: who sees which note, and what the server stores.
import type { Server as Http } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import * as example from '../examples/notes/server.js'
import { extrasReady } from './open.ts'
import { axe } from './pages.ts'

type Fields = Record<string, string>
const fromHere = { 'sec-fetch-site': 'same-origin' }
const essay = '/essays/7'

/** The whole server of the example, on a free port. `priya` and `leo` are students, `sam` wrote the essay, and `okafor` teaches. */
async function start() {
  const notes = example.makeNotes()
  const server: Http = example.makeServer(notes)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const ask = async (person: string, path: string, options: RequestInit = {}) => {
    const answer = await fetch(url + path, {
      redirect: 'manual',
      ...options,
      headers: { ...(person && { cookie: `person=${person}` }), ...options.headers },
    })
    return {
      status: answer.status,
      location: answer.headers.get('location'),
      html: await answer.text(),
      headers: answer.headers,
    }
  }
  return {
    url,
    all: () => notes.all() as Record<string, unknown>[],
    get: (person: string, path = essay) => ask(person, path),
    post: (person: string, fields: Fields, path = `${essay}/notes`, headers: Fields = fromHere) =>
      ask(person, path, { method: 'POST', body: new URLSearchParams(fields), headers }),
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done())
        server.closeAllConnections()
      }),
  }
}
type Server = Awaited<ReturnType<typeof start>>
const withServer = (run: (server: Server) => Promise<void>) => async () => {
  const server = await start()
  try {
    await run(server)
  } finally {
    await server.close()
  }
}
const good = {
  quote: 'store heat',
  note: 'Is it the mass?',
  before: 'stay warm at night because they ',
  after: '. During the day, roads and roof',
  at: '39',
}

test.describe('the rules', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

  test(
    'two students: neither has the note of the other in the page',
    withServer(async ({ get, post, all }) => {
      expect(await post('priya', { ...good, note: 'Words of Priya' })).toMatchObject({ status: 303, location: essay })
      expect((await post('leo', { ...good, note: 'Words of Leo' })).status).toBe(303)
      expect((await post('okafor', { ...good, note: 'Words of the teacher' })).status).toBe(303)
      const [priya, leo, teacher] = all()
        .slice(-3)
        .map(({ id }) => String(id)) as [string, string, string]

      const seen: [string, string[], string[]][] = [
        ['priya', ['Words of Priya', priya, 'Words of the teacher', teacher], ['Words of Leo', leo, 'from Leo']],
        [
          'leo',
          ['Words of Leo', leo, 'Words of the teacher', teacher],
          ['Words of Priya', priya, 'from Priya', 'albedo'],
        ],
        ['sam', ['Words of Priya', 'Words of Leo', 'Words of the teacher', 'albedo'], []],
        ['okafor', ['Words of Priya', 'Words of Leo', 'Words of the teacher', 'albedo'], []],
      ]
      for (const [person, there, gone] of seen) {
        // A refused form shows the same page, so it has the same rule.
        for (const { html } of [await get(person), await post(person, { quote: 'nowhere', note: 'x' })]) {
          for (const words of there) expect(html, person).toContain(words)
          for (const words of gone) expect(html, person).not.toContain(words)
        }
      }
    }),
  )

  test(
    'a person deletes only their own note',
    withServer(async ({ get, post, all }) => {
      await post('priya', good)
      await post('leo', good)
      const [priya, leo] = all()
        .slice(-2)
        .map(({ id }) => `${essay}/notes/${id}/delete`) as [string, string]
      const count = all().length
      const none = await post('priya', {}, `${essay}/notes/none/delete`)
      expect(none.status).toBe(404)
      for (const person of ['priya', 'sam', 'okafor']) {
        // The answer is the same as for no note. So nobody learns that there is one.
        const { status, html } = await post(person, {}, leo)
        expect({ status, html }, person).toEqual({ status: none.status, html: none.html })
        expect((await get(person, leo)).status, person).toBe(404)
        expect((await get(person)).html, person).not.toContain(leo)
      }
      expect(all()).toHaveLength(count)
      expect((await get('priya')).html).toContain(priya)
      expect((await get('priya', priya)).html).toContain('Is it the mass?')
      expect(all(), 'to look at the question deletes nothing').toHaveLength(count)
      expect(await post('priya', {}, priya)).toMatchObject({ status: 303, location: essay })
      expect(all()).toHaveLength(count - 1)
    }),
  )

  test(
    'a post from another site, or from nobody, stores and deletes nothing',
    withServer(async ({ url, get, post, all }) => {
      await post('priya', good)
      const before = structuredClone(all())
      const mine = `${essay}/notes/${before.at(-1)!.id}/delete`
      for (const headers of [
        { 'sec-fetch-site': 'cross-site' },
        { 'sec-fetch-site': 'same-site' },
        { origin: 'https://other.example' },
        { origin: 'null' },
        {},
      ] as Fields[])
        for (const path of [`${essay}/notes`, mine, '/sign-in'])
          expect(
            (await post('priya', { ...good, person: 'okafor' }, path, headers)).status,
            `${path} ${JSON.stringify(headers)}`,
          ).toBe(403)
      for (const person of ['', 'nobody', '__proto__']) {
        expect((await get(person)).status).toBe(401)
        expect((await get(person)).html).not.toContain('Cities')
        const { status, html } = await post(person, {
          ...good,
          quote: 'store <i>heat</i>',
          note: 'My <b>long</b> words',
        })
        expect(status).toBe(401)
        expect(html, 'the sign-in can end while a person writes').toContain('My &#60;b&#62;long&#60;/b&#62; words')
        expect(html, 'and the words that the note is about').toContain('store &#60;i&#62;heat&#60;/i&#62;')
        expect((await post(person, {}, mine)).status).toBe(401)
      }
      expect(all()).toEqual(before)
      expect((await post('priya', good, undefined, { origin: url })).status, 'an old browser on our page').toBe(303)
    }),
  )

  test(
    'a refused note comes back with each word that the person typed',
    withServer(async ({ post, all }) => {
      const count = all().length
      const long = `${'So long. '.repeat(100)}The end.`
      const cases: [Fields, string][] = [
        [{ quote: 'cities are "cold"', note: 'My words' }, 'These words are not in the essay.'],
        [{ quote: ' ', note: 'My words' }, 'Write the words'],
        [{ quote: 'store heat', note: long }, 'Shorten your note to 500 characters or fewer.'],
        [{ quote: 'store heat', note: ' \u200B' }, 'Write your note.'],
        [{ quote: 'x'.repeat(1001), note: 'My words' }, 'Choose 1,000 characters or fewer.'],
      ]
      for (const [fields, words] of cases) {
        const { status, html } = await post('priya', fields)
        expect(status, words).toBe(422)
        expect(html).toContain(words)
        expect(html).toContain(`value="${fields.quote!.replaceAll('"', '&#34;')}"`)
        expect(html).toContain(`>\n${fields.note}</textarea>`)
      }
      expect(all()).toHaveLength(count)
      // The words were right, so their place comes back too. Else the person must choose them again.
      const { html } = await post('priya', { ...good, note: long })
      for (const name of ['before', 'after', 'at'] as const)
        expect(html).toContain(`<input type="hidden" name="${name}" value="${good[name]}">`)
      // These words are nowhere, so they have no place.
      expect((await post('priya', { ...good, quote: 'nowhere' })).html).not.toContain('type="hidden"')
    }),
  )

  test(
    'the quotation can have other white space, and go from one paragraph into the next',
    withServer(async ({ get, post, all }) => {
      for (const quote of [' store \r\n\t heat ', 'very hot.\r\n\r\nAfter sunset', 'very hot. After\u00A0sunset'])
        expect((await post('priya', { quote, note: 'Good' })).status, quote).toBe(303)
      expect(
        all()
          .slice(-3)
          .map(({ quote }) => quote),
      ).toEqual(['store heat', 'very hot. After sunset', 'very hot. After sunset'])
      // Each new line of a form is two characters. The page counts one.
      expect((await post('priya', { quote: 'store heat', note: `${'a\r\n'.repeat(249)}ab` })).status).toBe(303)
      expect((await get('priya')).html).toContain('<blockquote>very hot. After sunset</blockquote>')
    }),
  )

  test(
    'it takes a place only in its right form, and keeps the note without one',
    withServer(async ({ get, post, all }) => {
      const stored = async (fields: Fields) => {
        expect((await post('priya', { quote: 'store heat', note: 'Good', ...fields })).status).toBe(303)
        const { before, after, at } = all().at(-1)!
        return { before, after, at }
      }
      expect(await stored(good)).toEqual({ before: good.before, after: good.after, at: 39 })
      expect((await get('priya')).html).toContain(
        `data-at="39" data-before="${good.before}" data-after="${good.after}"`,
      )
      expect(await stored({})).toEqual({})
      expect((await get('priya')).html).toContain(`<li data-note="${all().at(-1)!.id}">`)
      // An empty side says that the text starts there, so it is not the same as no side.
      expect(await stored({ before: '', after: ' stay', at: '0' })).toEqual({ before: '', after: ' stay', at: 0 })
      for (const at of ['', '-1', '1.5', '1e3', '0x10', ' 3', '9'.repeat(20), '39" onclick="x'])
        expect((await stored({ at })).at, at).toBe(undefined)
      expect(await stored({ before: 'x'.repeat(33), after: 'x'.repeat(33) })).toEqual({})
    }),
  )

  test(
    'words of people are never tags',
    withServer(async ({ get, post, all }) => {
      const tag = '"><img src=x onerror=alert(1)></textarea><script>alert(1)</script>'
      expect(
        (await post('priya', { quote: 'store heat', note: tag, before: tag.slice(0, 32), after: tag.slice(0, 32) }))
          .status,
      ).toBe(303)
      const pages = [
        await get('priya'),
        await get('okafor'),
        await get('priya', `${essay}/notes/${all().at(-1)!.id}/delete`),
        await post('priya', { quote: tag, note: tag }),
        await post('priya', { ...good, before: tag.slice(0, 32), note: tag.repeat(20) }),
      ]
      for (const { html } of pages) {
        expect(html).toContain('&#60;img')
        expect(html).not.toMatch(/<img|<script>/)
      }
    }),
  )

  test(
    'the server: its policy, its files, a page that no browser keeps, and a form that is too long',
    withServer(async ({ get, post }) => {
      const { headers } = await get('priya')
      expect(headers.get('cache-control')).toBe('no-store')
      expect(headers.get('content-security-policy')).toBe(
        "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'",
      )
      expect((await get('', '/ui/ubc.js')).status).toBe(200)
      for (const path of ['/ui/%2e%2e%2fpackage.json', '/server.js', '/essays/8', '/other'])
        expect((await get('priya', path)).status, path).toBe(404)
      expect(await get('priya', `${essay}/notes`), 'the address of a refused form').toMatchObject({
        status: 303,
        location: essay,
      })
      expect((await post('priya', { ...good, note: 'x'.repeat(200_000) })).status).toBe(413)
      const signIn = await post('', { person: 'priya' }, '/sign-in')
      expect(signIn).toMatchObject({ status: 303, location: essay })
      expect(signIn.headers.get('set-cookie')).toBe('person=priya; HttpOnly; SameSite=Lax; Path=/')
      expect((await post('', { person: 'nobody' }, '/sign-in')).headers.get('set-cookie')).toBe(null)
    }),
  )
})

test.describe('with no script', () => {
  test.use({ javaScriptEnabled: false })

  test('a person signs in, writes a note, mends it, and deletes it', async ({ page }) => {
    const server = await start()
    try {
      await page.goto(server.url)
      await page.getByRole('button', { name: 'Priya' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Why do cities stay warm at night?')
      const quote = page.getByRole('textbox', { name: 'The words that your note is about' })
      const note = page.getByRole('textbox', { name: 'Your note', exact: true })
      await quote.fill('store the heat')
      await note.fill('Is it the mass?\nOr the colour?')
      await page.getByRole('button', { name: 'Save the note' }).click()
      await expect(quote).toHaveAccessibleDescription(/^These words are not in the essay\./)
      await expect(quote).toHaveValue('store the heat')
      await expect(note).toHaveValue('Is it the mass?\nOr the colour?')
      await quote.fill('store heat')
      await page.getByRole('button', { name: 'Save the note' }).click()
      await expect(page).toHaveURL(server.url + essay)
      const mine = page.getByRole('listitem').filter({ hasText: 'Is it the mass?' })
      await expect(mine.locator('p')).toHaveText(['Note from Priya', 'Is it the mass?', 'Or the colour?'])
      await mine.getByRole('link').click()
      await page.getByRole('button', { name: 'Delete' }).click()
      await expect(page).toHaveURL(server.url + essay)
      await expect(mine).toHaveCount(0)
    } finally {
      await server.close()
    }
  })
})

test('with the script, each note that a person may see has its place in the text', async ({ page }) => {
  const server = await start()
  try {
    await server.post('leo', { quote: 'the ground cools faster', note: 'Why?' })
    for (const [person, count] of [
      ['leo', 4],
      ['priya', 4],
      ['sam', 5],
    ] as const) {
      await page.context().addCookies([{ name: 'person', value: person, url: server.url }])
      await page.goto(server.url + essay)
      await extrasReady(page)
      await expect(page.locator('article').getByRole('button', { name: /^Note \d, on: / }), person).toHaveCount(count)
      await expect(page.getByText('Words that are gone')).toHaveCount(0)
    }
    expect(await axe(page)).toEqual([])
  } finally {
    await server.close()
  }
})

test('in the browser, a note on words that stand twice stands on the right ones, and a refused form comes back open with its words', async ({
  page,
}) => {
  const { url, all, close } = await start()
  await page.context().addCookies([{ name: 'person', value: 'priya', url }])
  await page.goto(url + essay)
  await extrasReady(page)
  // The whole name: "The words that your note is about" has these words too, and that field is there until ubc-notes hides it.
  const box = page.getByRole('textbox', { name: 'Your note', exact: true })
  /** Two presses on the second "heat" of the essay. */
  const write = async (words: string) => {
    const [x, y] = await page
      .locator('article > p')
      .nth(1)
      .evaluate((p) => {
        p.scrollIntoView({ block: 'center' })
        const node = p.firstChild as Text
        const range = document.createRange()
        range.setStart(node, node.data.indexOf('heat'))
        range.setEnd(node, node.data.indexOf('heat') + 4)
        const box = range.getBoundingClientRect()
        return [box.left + box.width / 2, box.top + box.height / 2] as const
      })
    await page.mouse.dblclick(x, y)
    await page.getByRole('button', { name: 'Add a note to these words', exact: true }).click()
    await expect(box).toBeFocused()
    await page.keyboard.type(words)
  }
  const save = async () => {
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Save the note' }).click()])
    await extrasReady(page)
  }

  await write('So. '.repeat(130))
  await page.locator('ubc-notes form').evaluate((form: HTMLFormElement) => {
    form.noValidate = true
  }) // as a browser that does not check
  await save()
  await expect(page.getByText('We did not save your note.')).toBeVisible()
  await expect(box).toBeVisible()
  await expect(box).toHaveValue('So. '.repeat(130))
  await expect(page.locator('ubc-notes form blockquote')).toHaveText('heat')
  await box.fill('Which heat?')
  await save()
  expect(all().at(-1)).toMatchObject({
    by: 'priya',
    quote: 'heat',
    text: 'Which heat?',
    before: 'they become very hot. After sunset this '.slice(-32),
    after: ' comes out slowly. Tall buildings make'.slice(0, 32),
  })
  const number = page.getByRole('button', { name: /^Note \d+, on: heat$/ })
  await expect(number).toHaveCount(1)
  expect(await number.evaluate((each) => each.previousSibling!.textContent)).toBe('After sunset this heat')
  await close()
})

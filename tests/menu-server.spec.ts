// The rules of examples/menu/server.js.
import { spawn } from 'node:child_process'
import { request as ask, type IncomingMessage, type Server as Http } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type BrowserContext } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import * as example from '../examples/menu/server.js'
import { startClass, type Route } from './class-server.ts'

const list = () => [
  { id: 'a1', person: 'Ada', name: 'Ice core data', opened: 21 },
  { id: 'a2', person: 'Ada', name: '<img src=x onerror=alert(1)>', opened: 0 },
  { id: 'b1', person: 'Ben', name: 'Notes of Ben', opened: 1 },
]
const fromHere = { 'sec-fetch-site': 'same-origin' }

/** The rules of the example on the test server, with two people. */
async function start() {
  const files = example.makeFiles(list())
  const route: Route = async ({ request, person, url, form, send }) => {
    const fields = request.method === 'POST' ? Object.fromEntries(await form()) : {}
    const {
      status,
      html = '',
      location,
    } = files.answer(person, {
      method: request.method,
      path: url.pathname,
      query: url.searchParams,
      headers: request.headers,
      fields,
    })
    send(status, html, location ? { location } : {})
  }
  const paths = ['/files', ...['a1', 'a2', 'b1', 'none'].flatMap((id) => [`/files/${id}`, `/files/${id}/rename`])]
  const server = await startClass({
    routes: Object.fromEntries(
      paths.flatMap((path) => [
        [`GET ${path}`, route],
        [`POST ${path}`, route],
      ]),
    ),
  })
  const headersOf = (person: string) => (person ? { cookie: `person=${person}` } : {}) as Record<string, string>
  const get = async (person: string, path = '/files') => {
    const answer = await fetch(server.url + path, { headers: headersOf(person) })
    return { status: answer.status, html: await answer.text() }
  }
  const post = async (
    person: string,
    id: string,
    fields: Record<string, string>,
    headers: Record<string, string> = fromHere,
  ) => {
    const answer = await fetch(`${server.url}/files/${id}`, {
      method: 'POST',
      redirect: 'manual',
      headers: { ...headersOf(person), ...headers },
      body: new URLSearchParams(fields),
    })
    return { status: answer.status, location: answer.headers.get('location'), html: await answer.text() }
  }
  return { ...server, files, get, post, names: () => files.all().map(({ name }: { name: string }) => name) as string[] }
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
const all = list().map(({ name }) => name)
const yes = { action: 'delete', asked: 'yes' }

/** The whole server of the example, on a free port. */
async function startReal(files: unknown = example.makeFiles()) {
  const server: Http = example.makeServer(files)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const close = () =>
    new Promise<void>((done) => {
      server.close(() => done())
      server.closeAllConnections()
    })
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close }
}

test.describe('the rules', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

  test(
    'the server deletes nothing without asked=yes',
    withServer(async ({ post, names }) => {
      for (const fields of [
        { action: 'delete' },
        { action: 'delete', asked: '' },
        { action: 'delete', asked: 'no' },
        { action: 'delete', asked: 'YES' },
      ] as Record<string, string>[]) {
        const { status, html } = await post('Ada', 'a1', fields)
        expect(status).toBe(200)
        expect(html).toContain('<h1>Delete “Ice core data”?</h1>')
        expect(html).toContain('21 students have opened it.')
        expect(html).toContain('name="asked" value="yes"')
        expect(names()).toEqual(all)
      }
      expect(await post('Ada', 'a1', yes)).toMatchObject({ status: 303, location: '/files?done=delete' })
      expect(names()).toEqual(all.slice(1))
      expect((await post('Ada', 'a1', yes)).status, 'the same post twice').toBe(404)
    }),
  )

  test(
    'asked=yes with another action deletes nothing',
    withServer(async ({ post, names }) => {
      for (const action of ['copy', 'move', 'rename', 'other', '']) await post('Ada', 'a1', { action, asked: 'yes' })
      expect(names()).toEqual(all)
      expect((await post('Ada', 'a1', { asked: 'yes' })).status).toBe(400)
    }),
  )

  test(
    'the server refuses a post from another site, and an action on a thing of another person',
    withServer(async ({ url, post, get, names }) => {
      const host = new URL(url).host
      for (const headers of [
        { 'sec-fetch-site': 'cross-site' },
        { 'sec-fetch-site': 'same-site' },
        { 'sec-fetch-site': 'none' },
        { origin: 'https://other.example' },
        { origin: 'null' },
        {},
      ] as Record<string, string>[])
        for (const fields of [yes, { action: 'delete' }, { action: 'rename', name: 'Mine' }] as Record<
          string,
          string
        >[])
          expect((await post('Ada', 'a1', fields, headers)).status, JSON.stringify(headers)).toBe(403)
      expect(
        (await post('Ada', 'a1', { action: 'copy' }, { origin: `http://${host}` })).status,
        'an old browser on our page',
      ).toBe(200)

      // The answer is the same as for a file that is not there. So it does not say that Ben has one.
      const none = await post('Ada', 'none', yes)
      expect(none.status).toBe(404)
      for (const fields of [
        yes,
        { action: 'delete' },
        { action: 'copy' },
        { action: 'rename', name: 'Mine' },
      ] as Record<string, string>[])
        expect(await post('Ada', 'b1', fields)).toEqual(none)
      for (const path of ['/files/b1', '/files/b1/rename']) expect((await get('Ada', path)).status).toBe(404)
      expect((await get('Ada')).html).not.toContain('Notes of Ben')
      for (const fields of [yes, { action: 'delete' }])
        expect((await post('', 'a1', fields)).status, 'nobody is signed in').toBe(401)
      expect(names()).toEqual(all)
    }),
  )

  test(
    'an action that is not available is refused by the server too',
    withServer(async ({ post, get }) => {
      expect((await get('Ada')).html).toMatch(/value="move" disabled/)
      const { status, html } = await post('Ada', 'a1', { action: 'move' })
      expect(status).toBe(409)
      expect(html).toContain('Week 4 is closed.')
    }),
  )

  test(
    'rename: a new name is stored, and an empty one is asked for again',
    withServer(async ({ post, names }) => {
      // The last ones are signs that nobody sees: a link with such a name has no words.
      for (const name of [
        '',
        '  ',
        'x'.repeat(201),
        '\u200B',
        ' \u200B\u2060\uFEFF\u202E',
        '\u3164',
        '\u2800',
        '\u0000\u0007',
      ]) {
        const { status, html } = await post('Ada', 'a1', { action: 'rename', name })
        expect(status, JSON.stringify(name)).toBe(422)
        expect(html, 'the field keeps what the person wrote').toContain(` value="${name}"`)
      }
      expect(names()).toEqual(all)
      expect((await post('Ada', 'a1', { action: 'rename', name: ' Ice "2" ' })).status).toBe(303)
      expect(names()[0]).toBe('Ice "2"')
    }),
  )

  test(
    'words of people are never tags',
    withServer(async ({ get, post }) => {
      for (const { html } of [
        await get('Ada'),
        await get('Ada', '/files/a2'),
        await get('Ada', '/files/a2/rename'),
        await post('Ada', 'a2', { action: 'delete' }),
        await post('Ada', 'a2', { action: 'copy' }),
        await get('Ada', '/files?done=<img src=x>'),
      ])
        expect(html).not.toContain('<img')
    }),
  )

  test(
    'a script gets 204 after a yes, and the page that asks without one',
    withServer(async ({ post, names }) => {
      const script = { ...fromHere, accept: 'application/json' }
      expect((await post('Ada', 'a1', { action: 'delete' }, script)).status).toBe(200)
      expect(names()).toEqual(all)
      expect((await post('Ada', 'a1', yes, script)).status).toBe(204)
      expect(names()).toEqual(all.slice(1))
    }),
  )

  test('a fault of the rules is in the log, and the person gets a page with 500', async () => {
    const fault = new Error('a fault of the app')
    const server = await startReal({
      ...example.makeFiles(),
      answer() {
        throw fault
      },
    })
    const real = console.error
    const logged: unknown[] = []
    console.error = (...words: unknown[]) => {
      logged.push(...words)
    }
    try {
      for (const options of [
        {},
        { method: 'POST', headers: { ...fromHere, cookie: 'person=Ada' }, body: new URLSearchParams(yes) },
      ]) {
        const answer = await fetch(`${server.url}/files`, options)
        expect(answer.status).toBe(500)
        expect(answer.headers.get('content-type')).toBe('text/html; charset=utf-8')
        const html = await answer.text()
        expect(html).toContain('<h1>Something went wrong</h1>')
        expect(html, 'the fault is for the log only').not.toContain('a fault of the app')
      }
      expect(logged.filter((each) => each === fault)).toHaveLength(2)
    } finally {
      console.error = real
      await server.close()
    }
  })

  test('a database that fails at the sign-in, or an answer that breaks half way, does not stop the server', async () => {
    // In a process of its own, because a fault that nobody catches ends it.
    const code = `import { makeFiles, makeServer } from './examples/menu/server.js'
      const files = makeFiles()
      let faults = 0
      const server = makeServer({
        ...files,
        add(file) { if (faults++) return files.add(file); throw new Error('the database is away') },
        answer: (person, visit) => visit.path === '/half' ? { status: 200, html: 5 } : files.answer(person, visit),
      })
      server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port))`
    const server = spawn(process.execPath, ['--input-type=module', '--eval', code], {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let log = ''
    server.stderr.on('data', (words) => {
      log += words
    })
    try {
      const url = await new Promise<string>((done, fail) => {
        server.stdout.on('data', (words) => {
          const found = /http:\S+/.exec(String(words))
          if (found) done(found[0])
        })
        server.on('exit', (status) => fail(new Error(`It ended with ${status}`)))
      })
      const headers = { cookie: 'person=Ada' }
      const broken = await fetch(`${url}/files`, { headers })
      expect(broken.status).toBe(500)
      expect(await broken.text()).toContain('<h1>Something went wrong</h1>')
      expect(log).toContain('the database is away')
      const again = await fetch(`${url}/files`, { headers })
      expect(again.status).toBe(200)
      expect(await again.text(), 'the person gets the files the next time').toContain('Ice core data')
      await expect(fetch(`${url}/half`, { headers })).rejects.toThrow()
      expect((await fetch(`${url}/files`, { headers })).status).toBe(200)
      expect(server.exitCode).toBe(null)
    } finally {
      server.kill()
    }
  })

  test('a browser that goes away while it sends does not stop the server', async () => {
    const server = await startReal()
    try {
      await new Promise<void>((done) => {
        const request = ask(`${server.url}/files/x`, {
          method: 'POST',
          headers: { ...fromHere, cookie: 'person=Ada', 'content-length': 100 },
        })
        request.on('error', () => done())
        request.write('action=')
        setTimeout(() => request.destroy(new Error('gone')), 50)
      })
      expect((await fetch(`${server.url}/files`)).status).toBe(200)
    } finally {
      await server.close()
    }
  })

  test('a cookie from before a restart gets the files, once', async () => {
    const server = await startReal()
    const mine = { cookie: 'person=from-before' }
    const list = async () => (await fetch(`${server.url}/files`, { headers: mine })).text()
    const paths = (html: string) => [...html.matchAll(/ action="(\/files\/[\w-]+)"/g)].map((match) => match[1]!)
    try {
      const first = paths(await list())
      expect(first).toHaveLength(3)
      expect(paths(await list())).toEqual(first)
      for (const path of first)
        await fetch(server.url + path, {
          method: 'POST',
          redirect: 'manual',
          headers: { ...fromHere, ...mine },
          body: new URLSearchParams(yes),
        })
      expect(await list(), 'who deletes all has none').toContain('You have no files.')
    } finally {
      await server.close()
    }
  })

  test('a post of 20 MB gets its page with 413', async () => {
    const server = await startReal()
    try {
      // A browser reads the answer after it has sent everything. So the server must take all of it, and answer only then.
      const request = ask(`${server.url}/files/x`, {
        method: 'POST',
        headers: { ...fromHere, cookie: 'person=Ada', 'content-length': 20_000_000 },
      })
      let isEarly = true
      const answer = new Promise<{ status: number; html: string; isEarly: boolean }>((done, fail) => {
        const read = async (response: IncomingMessage) => {
          const early = isEarly
          let html = ''
          for await (const piece of response.setEncoding('utf8')) html += piece
          done({ status: response.statusCode!, html, isEarly: early })
        }
        request.on('error', fail).on('response', (response) => {
          read(response).catch(fail)
        })
      })
      answer.catch(() => {}) // the test looks at it below
      request.write('x'.repeat(10_000_000))
      await new Promise((done) => setTimeout(done, 300))
      isEarly = false
      request.end('x'.repeat(10_000_000))
      expect(await answer).toMatchObject({
        status: 413,
        isEarly: false,
        html: expect.stringContaining('This is too long'),
      })
    } finally {
      await server.close()
    }
  })

  test('no browser keeps a page of a person', async () => {
    const server = await startReal()
    try {
      for (const path of ['/files', '/files/none'])
        expect((await fetch(server.url + path)).headers.get('cache-control'), path).toBe('no-store')
      const post = await fetch(`${server.url}/files/none`, {
        method: 'POST',
        headers: { ...fromHere, cookie: 'person=Ada' },
        body: new URLSearchParams(yes),
      })
      expect(post.headers.get('cache-control')).toBe('no-store')
      expect(await post.text()).toContain('Perhaps it is already deleted.')
    } finally {
      await server.close()
    }
  })

  test('server.js starts by itself, with its policy, its files and a cookie', async () => {
    const server = spawn(process.execPath, ['examples/menu/server.js'], {
      env: { ...process.env, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    try {
      const url = await new Promise<string>((done, fail) => {
        server.stdout.on('data', (words) => {
          const found = /http:\S+/.exec(String(words))
          if (found) done(found[0])
        })
        server.on('exit', (code) => fail(new Error(`It ended with ${code}`)))
      })
      const site = new URL(url).origin
      const page = await fetch(url)
      expect(page.headers.get('content-security-policy')).toBe(
        "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'",
      )
      const html = await page.text()
      expect(html).toContain('<ubc-menu')
      const cookie = page.headers.get('set-cookie')!
      expect(cookie).toMatch(/HttpOnly; SameSite=Lax/)
      for (const [path, kind] of [
        ['/ui/theme.css', 'text/css'],
        ['/ui/ubc.js', 'text/javascript'],
        ['/delete.js', 'text/javascript'],
      ]) {
        const file = await fetch(site + path)
        expect([file.status, file.headers.get('content-type')]).toEqual([200, `${kind}; charset=utf-8`])
      }
      for (const path of ['/ui/%2e%2e%2fpackage.json', '/server.js', '/files/none', '/other'])
        expect((await fetch(site + path)).status, path).toBe(404)
      const path = /<form method="post" action="(\/files\/[\w-]+)"/.exec(html)![1]!
      const send = (body: string, headers: Record<string, string> = {}) =>
        fetch(site + path, {
          method: 'POST',
          redirect: 'manual',
          headers: { ...fromHere, 'content-type': 'application/x-www-form-urlencoded', ...headers },
          body,
        })
      const mine = { cookie: cookie.split(';')[0]! }
      expect((await send('action=delete&asked=yes')).status, 'a post never makes a person').toBe(401)
      expect((await send(`action=rename&name=${'x'.repeat(100_000)}`, mine)).status).toBe(413)
      expect((await send('action=delete', mine)).status).toBe(200)
      expect((await send('action=delete&asked=yes', mine)).status).toBe(303)
      expect((await send('action=delete&asked=yes', mine)).status).toBe(404)
    } finally {
      server.kill()
    }
  })
})

test('delete.js and the real server delete each file with no new page, and Back does not show one', async ({
  page,
}) => {
  const server = await startReal()
  try {
    await page.goto(`${server.url}/files`)
    await page.evaluate(() => {
      Object.assign(window, { isSame: true })
    })
    const rows = page.locator('tbody tr')
    await expect(rows).toHaveCount(3)
    /** What the element sends after a yes. */
    const sayYes = () =>
      rows
        .first()
        .locator('form')
        .evaluate((form: HTMLFormElement) => {
          form.append(Object.assign(document.createElement('input'), { type: 'hidden', name: 'asked', value: 'yes' }))
          form.requestSubmit(form.querySelector<HTMLButtonElement>('[value="delete"]'))
        })
    await sayYes()
    await expect(rows).toHaveCount(2)
    await expect(page.locator('ubc-message')).toHaveText('“Ice core data” is deleted.')
    await expect(page.getByRole('link', { name: 'Open Lecture 5 slides' })).toBeFocused()
    expect(await page.evaluate(() => 'isSame' in window)).toBe(true)
    await page.getByRole('link', { name: 'Open Lecture 5 slides' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lecture 5 slides')
    await page.goBack()
    await expect(rows).toHaveCount(2)
    await expect(page.getByText('Ice core data')).toHaveCount(0)
    await sayYes()
    await expect(rows).toHaveCount(1)
    await sayYes()
    await expect(page.getByText('You have no files.')).toBeFocused()
    await expect(page.locator('table')).toHaveCount(0)
    await page.reload()
    await expect(page.getByText('You have no files.')).toBeVisible()
  } finally {
    await server.close()
  }
})

test('after a refused name, the error is tied to the field, and the field keeps the words', async ({ browser }) => {
  const server = await start()
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    await signIn(context, server)
    const page = await context.newPage()
    await page.goto(`${server.url}/files/a1/rename`)
    const field = page.getByLabel('New name')
    await expect(field).not.toHaveAttribute('aria-invalid')
    await field.fill('\u200B\u200B')
    await page.getByRole('button', { name: 'Save the name' }).click()
    await expect(field).toHaveValue('\u200B\u200B')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription('Write a name of 1 to 200 letters.')
    await expect(page.locator('.ubc-error')).toBeVisible()
  } finally {
    await context.close()
    await server.close()
  }
})

/** Ada, in a browser. With no script, as when it does not load. */
const signIn = (context: BrowserContext, { url }: Server) => context.addCookies([{ name: 'person', value: 'Ada', url }])

test('with no script, Delete goes to a page that asks, and only its yes deletes', async ({ browser }) => {
  const server = await start()
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    await signIn(context, server)
    const page = await context.newPage()
    const press = async () => {
      const row = page.getByRole('row').filter({ hasText: 'Ice core data' })
      await expect(row.getByRole('link', { name: 'Open Ice core data' })).toBeVisible()
      await expect(row.locator('summary')).toHaveAttribute('aria-label', 'Actions for Ice core data')
      await row.locator('summary').click()
      await row.getByRole('button', { name: 'Delete' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Delete “Ice core data”?')
    }
    await page.goto(`${server.url}/files`)
    await press()
    expect(server.names()).toEqual(all)
    await page.getByRole('button', { name: 'Keep it' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your files')
    expect(server.names()).toEqual(all)
    await press()
    await page.getByRole('button', { name: 'Delete' }).click()
    await expect(page.locator('ubc-message')).toHaveText('The file is deleted.')
    await expect(page).toHaveURL(/\/files\?done=delete$/)
    expect(server.names()).toEqual(all.slice(1))
    await page.reload()
    expect(server.names(), 'a reload sends nothing again').toEqual(all.slice(1))
  } finally {
    await context.close()
    await server.close()
  }
})

test('with no script, Rename and Copy the link work too', async ({ browser }) => {
  const server = await start()
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    await signIn(context, server)
    const page = await context.newPage()
    await page.goto(`${server.url}/files`)
    await page.locator('summary').first().click()
    await page.getByRole('link', { name: 'Rename' }).click()
    await page.getByLabel('New name').fill('Ice cores')
    await page.getByRole('button', { name: 'Save the name' }).click()
    await expect(page.locator('ubc-message')).toHaveText('The new name is saved.')
    await page.locator('summary').first().click()
    await page.getByRole('button', { name: 'Copy the link' }).click()
    await expect(page.getByRole('link', { name: 'Ice cores' })).toHaveAttribute('href', '/files/a1')
  } finally {
    await context.close()
    await server.close()
  }
})

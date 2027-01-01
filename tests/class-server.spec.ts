import { expect, test } from '@playwright/test'
import { startClass, type Route } from './class-server.ts'
import { extrasReady, policy } from './open.ts'

const noon = new Date('2027-01-14T19:00:00Z')

test('serves the examples and /ui under the strict policy', async ({ page }) => {
  const server = await startClass()
  try {
    const answer = await page.goto(`${server.url}/examples/message/failed.html`)
    expect(answer!.status()).toBe(200)
    expect(answer!.headers()['content-security-policy']).toBe(policy)
    await expect(page.locator('ubc-message').first()).toBeVisible()
    await extrasReady(page)
    expect(await page.evaluate(() => !!customElements.get('ubc-message'))).toBe(true)
    expect((await fetch(`${server.url}/ui/theme.css`)).headers.get('content-type')).toContain('text/css')
  } finally {
    await server.close()
  }
})

test('answers 404 for a file that is not there, or is outside the examples', async () => {
  const server = await startClass()
  try {
    for (const path of [
      '/examples/none.html',
      '/package.json',
      '/examples/..%2f..%2fpackage.json',
      '/ui/..%2fpackage.json',
    ])
      expect((await fetch(server.url + path)).status, path).toBe(404)
  } finally {
    await server.close()
  }
})

test('a route knows the person by the cookie, and reads the form', async () => {
  const routes: Record<string, Route> = {
    'POST /hello': async ({ person, form, send }) =>
      send(person ? 200 : 401, `<h1>${person} ${(await form()).get('word')}</h1>`),
  }
  const server = await startClass({ routes })
  try {
    const post = (headers: Record<string, string>) =>
      fetch(`${server.url}/hello`, { method: 'POST', headers, body: new URLSearchParams({ word: 'hi' }) })
    const known = await post({ cookie: 'other=1; person=Ada%20Lee' })
    expect(known.status).toBe(200)
    expect(known.headers.get('content-security-policy')).toBe(policy)
    expect(await known.text()).toContain('<h1>Ada Lee hi</h1>')
    expect((await post({})).status).toBe(401)
    expect((await fetch(`${server.url}/hello`)).status).toBe(404) // GET is another route
  } finally {
    await server.close()
  }
})

test('the clock starts where the test says, goes on, and can be set', async () => {
  const routes: Record<string, Route> = {
    'GET /time': ({ now, send }) => send(200, `<time>${now.toISOString()}</time>`),
  }
  const server = await startClass({ now: noon, routes })
  const read = async () =>
    new Date((await (await fetch(`${server.url}/time`)).text()).match(/<time>(.*)<\/time>/)![1]!).getTime()
  try {
    const first = await read()
    expect(first - noon.getTime()).toBeGreaterThanOrEqual(0)
    expect(first - noon.getTime()).toBeLessThan(5000)
    await new Promise((done) => setTimeout(done, 20))
    expect(await read()).toBeGreaterThan(first)
    server.setNow(new Date('2027-01-15T19:00:00Z'))
    expect((await read()) - noon.getTime()).toBeGreaterThanOrEqual(24 * 3600_000)
  } finally {
    await server.close()
  }
})

test('a route that throws answers 500, and the server goes on', async () => {
  const server = await startClass({
    routes: {
      'GET /bad': () => {
        throw new Error('bad')
      },
    },
  })
  try {
    expect((await fetch(`${server.url}/bad`)).status).toBe(500)
    expect((await fetch(`${server.url}/ui/theme.css`)).status).toBe(200)
  } finally {
    await server.close()
  }
})

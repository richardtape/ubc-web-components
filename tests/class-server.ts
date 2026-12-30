import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import { policy } from './open.ts'

const root = new URL('../', import.meta.url)
const kinds: Record<string, string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
}
/** The folder that each address shows. */
const folders: [string, string][] = [
  ['/ui/', 'dist/'],
  ['/examples/', 'examples/'],
]

export interface Visit {
  request: IncomingMessage
  response: ServerResponse
  url: URL
  /** From the test cookie, `person=Ada%20Lee`. With no cookie, nobody is signed in. */
  person: string | undefined
  /** The time on the server's clock when the request came. */
  now: Date
  /** The fields of an ordinary form. For files, read `request`. */
  form(): Promise<URLSearchParams>
  /** Answers with HTML, under the strict policy. For a redirect: `send(303, '', { location: '/done' })`. */
  send(status: number, html: string, headers?: Record<string, string>): void
}
export type Route = (visit: Visit) => void | Promise<void>

/** The person that the test cookie names. */
function personOf(request: IncomingMessage): string | undefined {
  const pair = request.headers.cookie?.split('; ').find((each) => each.startsWith('person='))
  return pair && decodeURIComponent(pair.slice('person='.length))
}

/**
 * A class app's server on a free port, with real rules, in memory. It serves `examples/` and `/ui` under the strict policy.
 * A test gives its own routes, by method and path: `{ 'POST /bookings': ({ person, send }) => … }`. They come before the files.
 * The clock goes on from `now`, or from the real time.
 * With `keepAlive: false`, each request has a connection of its own. A browser sends a request again by itself when an old connection breaks.
 */
export async function startClass({
  now,
  routes = {},
  keepAlive = true,
}: {
  now?: Date
  routes?: Record<string, Route>
  keepAlive?: boolean
} = {}) {
  let ahead = 0
  const setNow = (at: Date) => {
    ahead = at.getTime() - Date.now()
  }
  if (now) setNow(now)

  const answer = async (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url!, 'http://localhost')
    const send: Visit['send'] = (status, html, headers = {}) => {
      response
        .writeHead(status, {
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy': policy,
          'cache-control': 'no-cache',
          ...headers,
        })
        .end(html)
    }
    const form = async () => {
      let body = ''
      for await (const part of request.setEncoding('utf8')) body += part
      return new URLSearchParams(body)
    }
    const route = routes[`${request.method} ${url.pathname}`]
    if (route)
      return route({ request, response, url, person: personOf(request), now: new Date(Date.now() + ahead), form, send })

    // `new URL` has already followed each `..`, and an encoded slash is never a name of ours.
    const folder = folders.find(([start]) => url.pathname.startsWith(start))
    const isFile = request.method === 'GET' && folder && !/%2f|%5c/i.test(url.pathname)
    const file =
      isFile && (await readFile(new URL(folder[1] + url.pathname.slice(folder[0].length), root)).catch(() => undefined))
    if (!file) return send(404, '<!doctype html><title>Not found</title><h1>There is no such page</h1>')
    response
      .writeHead(200, {
        'content-type': `${kinds[extname(url.pathname)] ?? 'application/octet-stream'}; charset=utf-8`,
        'content-security-policy': policy,
        'cache-control': 'no-cache',
      })
      .end(file)
  }

  const server = createServer((request, response) => {
    if (!keepAlive) response.setHeader('connection', 'close')
    answer(request, response).catch((error: unknown) => {
      console.error(error)
      if (response.headersSent) response.destroy()
      else response.writeHead(500, { 'content-type': 'text/plain' }).end('The server failed')
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const close = () =>
    new Promise<void>((done) => {
      server.close(() => done())
      server.closeAllConnections()
    })
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, setNow, close }
}

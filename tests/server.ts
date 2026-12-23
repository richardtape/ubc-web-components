import { readFile } from 'node:fs/promises'
import { createServer, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { policy } from './open.ts'

/** What happens to a form that is sent. `reset` breaks the connection, and `slow` never answers. */
export type Mode = 'accept' | 'fail' | 'sign-in' | 'reset' | 'slow'

const page = (body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Test</title><link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script></head><body><main>${body}</main></body></html>`

/** A real server on a free port, so a test of sending has a real network and a real navigation. */
export async function serve() {
  const state = { mode: 'accept' as Mode, posted: [] as string[], report: '', port: 0, pages: {} as Record<string, string>, scriptWaits: Promise.resolve() }
  const html = (response: ServerResponse, status: number, body: string) =>
    response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': policy, 'cache-control': 'no-cache' }).end(page(body))
  const server: Server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost')
    if (request.method === 'POST') {
      let body = ''
      for await (const part of request) body += part
      if (pathname === '/report') {
        state.report = body
        return response.writeHead(204).end()
      }
      state.posted.push(body)
      if (state.mode === 'accept') return response.writeHead(303, { location: '/done' }).end()
      if (state.mode === 'sign-in') return response.writeHead(303, { location: '/sign-in' }).end()
      if (state.mode === 'reset') return request.socket.destroy()
      if (state.mode === 'fail') return html(response, 500, '<h1>Something is wrong</h1>')
      return
    }
    if (pathname.startsWith('/ui/')) {
      if (pathname === '/ui/ubc.js') await state.scriptWaits
      const file = await readFile(new URL(`../dist/${pathname.slice(4)}`, import.meta.url)).catch(() => undefined)
      return response.writeHead(file ? 200 : 404, { 'content-type': pathname.endsWith('.css') ? 'text/css' : 'text/javascript' }).end(file)
    }
    if (state.pages[pathname]) return html(response, 200, state.pages[pathname])
    if (pathname === '/done') return html(response, 200, '<h1>We have your answer</h1>')
    if (pathname === '/sign-in') return html(response, 200, '<h1>Sign in</h1><a href="/box">Sign in</a>')
    if (pathname === '/other') return html(response, 200, '<h1>Another page</h1>')
    response.writeHead(404).end()
  })
  const start = () => new Promise<void>((done) => server.listen(state.port, '127.0.0.1', () => { state.port = (server.address() as AddressInfo).port; done() }))
  /** After this, the connection is refused, until `start`. */
  const stop = () => new Promise<void>((done) => { server.close(() => done()); server.closeAllConnections() })
  await start()
  return Object.assign(state, { start, stop, url: `http://127.0.0.1:${state.port}` })
}

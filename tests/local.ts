import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { answerFor, policy } from './open.ts'

/** A server on 127.0.0.1, for what a browser allows only on a secure page, such as the microphone. A page of `open` is not
 * secure. It serves the files of this repository, and `pages`, under the strict policy. `other` is the same server with another
 * origin, and a page can show it in a frame. */
export async function serveLocal(pages: Record<string, string> = {}) {
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost')
    const page = pages[pathname]
    if (page === undefined) {
      const { status, headers, body } = await answerFor(pathname)
      return response.writeHead(status, headers).end(body)
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `${policy}; frame-src 'self' ${other}` })
      .end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Test</title></head><body>${page}</body></html>`)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  const other = `http://localhost:${port}`
  const stop = () => new Promise<void>((done) => { server.close(() => done()); server.closeAllConnections() })
  return { url: `http://127.0.0.1:${port}`, other, pages, stop }
}

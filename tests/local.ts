import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { answerFor, policy } from './open.ts'

/** A server on 127.0.0.1, for what a browser allows only on a secure page, such as the microphone. A page of `open` is not
 * secure. It serves the files of this repository, and `pages`, under the strict policy. `other` is the same server with another
 * origin, and a page can show it in a frame. `posts` has the body of each form that a page sent, as latin1. A post to a path that is
 * not in `pages` gets 204, so the page stays. */
export async function serveLocal(pages: Record<string, string> = {}) {
  const posts: string[] = []
  const answer = async (request: IncomingMessage, response: ServerResponse) => {
    const { pathname } = new URL(request.url!, 'http://localhost')
    if (request.method === 'POST') {
      const parts: Buffer[] = []
      try {
        for await (const part of request) parts.push(part)
      } catch (error) {
        if (request.complete) throw error
        return // the browser left before all of it came, as when a test ends: there is no post, and nobody to answer
      }
      posts.push(Buffer.concat(parts).toString('latin1'))
      if (pages[pathname] === undefined) return response.writeHead(204).end()
    }
    const page = pages[pathname]
    if (page === undefined) {
      const { status, headers, body } = await answerFor(pathname)
      return response.writeHead(status, headers).end(body)
    }
    response
      .writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': `${policy}; frame-src 'self' ${other}`,
      })
      .end(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Test</title></head><body>${page}</body></html>`,
      )
  }
  const server = createServer((request, response) => void answer(request, response))
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  const other = `http://localhost:${port}`
  const stop = () =>
    new Promise<void>((done) => {
      server.close(() => done())
      server.closeAllConnections()
    })
  return { url: `http://127.0.0.1:${port}`, other, pages, posts, stop }
}

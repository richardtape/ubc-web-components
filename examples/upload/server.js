import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'
import { makeFiles } from './files.js'

const day = 24 * 60 * 60_000
const files = makeFiles({ closes: new Date(Date.now() + 7 * day) }) // your app gives the real time, and `isStaff`

// The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))

const server = createServer((request, response) => {
  // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
  // No page of another address can show this one in a frame. If your app opens inside Canvas, add its address to frame-ancestors.
  response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
  const path = request.url.split('?')[0]
  if (ui.has(path)) return response.writeHead(200, { 'content-type': `${kinds[extname(path)]}; charset=utf-8` }).end(ui.get(path))

  // Put the sign-in of your app here, and check that the person is in this class. This stand-in believes any name, and proves nothing.
  // Only a page makes a new person. A post with no person is refused, so no file goes to the wrong one.
  let person = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
  if (!person && request.method === 'GET') {
    person = randomUUID()
    response.setHeader('set-cookie', `person=${person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
  }
  files.answer(request, response, person)
})

// Node ends a request after 5 minutes. A large file on a slow phone needs more. A line that is silent for 2 minutes ends.
server.requestTimeout = 30 * 60_000
server.setTimeout(2 * 60_000)

// Files can arrive from a person who never presses the last button. Remove them after a day, as the page says.
setInterval(() => files.clear(new Date(Date.now() - day)), 60 * 60_000).unref()

server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}/week-3`))

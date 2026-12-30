import { globSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { stripTypeScriptTypes } from 'node:module'
import { startClass, type Route, type Visit } from './class-server.ts'

const root = new URL('../', import.meta.url)

export type Stored = { id: string; name: string; bytes: Buffer; person: string }
/** `files` has the name of each file, and `order` the name of each field and file input, as they came. */
export type Post = { path: string; fields: [string, string][]; files: string[]; accept: string; order: string[] }
/**
 * What goes wrong with a post that has a file:
 * - `cut`: the line breaks when 90% has arrived. Nothing is stored.
 * - `lose-answer`: the file is stored, then the line breaks.
 * - `sign-in`: 200, with a page to sign in. `redirect-in` and `redirect-out`: 303 to a page here, or on another origin, that answers 201.
 * - `redirect-307`: 307 to another origin that takes posts from everywhere. The browser sends the file again, to there. `elsewhere` has what arrived.
 * - `large-early`: the head of a 413 and a part of its page when the file begins, then the line breaks.
 * - `large`: 413. `words`, `html-words`: 422 with `{ "error": "…" }`. `error`: 500.
 * - `silent`: no answer ever comes.
 */
export type Fault =
  | 'cut'
  | 'lose-answer'
  | 'sign-in'
  | 'redirect-out'
  | 'redirect-in'
  | 'redirect-307'
  | 'large-early'
  | 'large'
  | 'words'
  | 'html-words'
  | 'error'
  | 'silent'

/** The words of the faults `words` and `html-words`. */
export const refusal = {
  words: 'Lab 3 closed at noon. Ask Dr. Lee.',
  'html-words': '<img src="x" onerror="alert(1)"> is not a report.',
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const escape = (text: string) => text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`)
const whole = (title: string, main = '') =>
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><h1>${title}</h1>${main}</html>`

/** The start of a part that holds a file. An empty file input also makes a part, with no name. */
const filePart = /\r\nContent-Disposition: form-data; name="[^"]*"; filename="[^"]/i

const boundaryOf = (type: string) => type.match(/boundary="?([^";]+)/)?.[1]
/** Whether a form has its end. In Firefox, a file that got longer after it was chosen pushes the end out of the post. */
const hasEnd = (body: Buffer, type: string) =>
  body.subarray(-(boundaryOf(type)?.length ?? 0) - 8).includes(`--${boundaryOf(type)}--`)

/** A form as a browser posts it, also when its end is missing, so that a test can look at a post that was cut. */
async function parse(body: Buffer, type: string): Promise<[string, FormDataEntryValue][]> {
  const boundary = boundaryOf(type)
  const end = boundary && !hasEnd(body, type) ? `\r\n--${boundary}--\r\n` : ''
  try {
    return [
      ...(
        await new Response(Buffer.concat([body, Buffer.from(end)]), { headers: { 'content-type': type } }).formData()
      ).entries(),
    ]
  } catch {
    return [] // It was cut inside the head of a part.
  }
}

/**
 * A class app's server that takes files, in memory, and behaves badly when a test says so. `close` it at the end.
 * - `POST /files` and `POST /hand-in/files` store files, or take one away with the field `remove`. `POST /answer` keeps an ordinary form in `posts`.
 *   `GET /hand-in` lists the person's own files. With no test cookie, the person is `nobody`.
 *   A file that is gone, or is another person's, gets the same answer to `remove`, and nothing is removed.
 * - `next('cut', 'error')`: what goes wrong with the coming posts that have a file, in order. Other posts take no fault.
 * - `slow(500_000)`: it reads so many bytes in a second, until `slow()`. The computer keeps about 1 MB on the way, so send several MB to see progress.
 * - `posts` has each post when its last byte came, or when its line broke.
 * - `elsewhere` has the method of each request to `/elsewhere`, where the redirects end.
 * - `GET /` is an empty page, and `/src/*.ts` is JavaScript. A test gives its own pages: `{ 'GET /lab': ({ send }) => send(200, html) }`.
 */
export async function startUploads({ routes = {}, now }: { routes?: Record<string, Route>; now?: Date } = {}) {
  const stored: Stored[] = []
  const posts: Post[] = []
  const elsewhere: string[] = []
  const faults: Fault[] = []
  let speed: number | undefined

  /** Reads a post, at the speed of the test. `ended` is false when the line broke. The first part of a file takes the next fault. */
  async function read(request: IncomingMessage, takesFault: boolean) {
    const size = Number(request.headers['content-length'])
    const parts: Buffer[] = []
    let [length, budget, hasFile, tail, ended] = [0, 0, false, '', true]
    let fault: Fault | undefined
    try {
      // Without `destroyOnReturn: false`, `break` takes the line away before an answer.
      for await (const part of request.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>) {
        parts.push(part)
        length += part.length
        if (takesFault && !hasFile) {
          const text = tail + part.toString('latin1')
          hasFile = filePart.test(text)
          tail = text.slice(-4096)
          if (hasFile) fault = faults.shift()
        }
        if (fault === 'large-early' || (fault === 'cut' && length >= size * 0.9)) {
          ended = false
          break
        }
        budget -= part.length
        for (let before = Date.now(); speed && budget < 0 && !request.destroyed; before = Date.now()) {
          await wait(10)
          budget += ((speed ?? 0) * (Date.now() - before)) / 1000
        }
        if (!speed) budget = 0
      }
    } catch {
      ended = false // The browser went away.
    }
    const body = Buffer.concat(parts)
    const type = request.headers['content-type'] ?? ''
    const entries = await parse(body, type)
    // An empty file input posts a file with no name.
    const files = entries
      .map(([, value]) => value)
      .filter((value): value is File => typeof value !== 'string' && value.name !== '')
    const fields = entries.filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    posts.push({
      path: new URL(request.url!, 'http://localhost').pathname,
      fields,
      files: files.map(({ name }) => name),
      accept: request.headers.accept ?? '',
      order: entries.map(([name]) => name),
    })
    return { fields: new Map(fields), files, fault, ended, isWhole: hasEnd(body, type) }
  }

  const takeFiles: Route = async ({ request, response, person = 'nobody', send }: Visit) => {
    const { socket } = request // a request that ended no longer has it
    const { fields, files, fault, ended, isWhole } = await read(request, true)
    if (fault === 'large-early') {
      response.writeHead(413, { 'content-type': 'text/html', 'content-length': 10_000 }).write(whole('Too large'))
      await wait(100) // else the answer can go away with the line
    }
    if (!ended) return void socket.destroy()
    const isJson = request.headers.accept?.includes('application/json')
    const json = (status: number, answer: object) =>
      send(status, JSON.stringify(answer), { 'content-type': 'application/json' })

    if (fields.has('remove')) {
      const at = stored.findIndex((file) => file.id === fields.get('remove') && file.person === person)
      // The same answer when it is gone or not theirs: a second try succeeds, and it tells nothing about the files of others.
      if (at >= 0) stored.splice(at, 1)
      return isJson ? send(204, '') : send(303, '', { location: '/hand-in' })
    }

    switch (fault) {
      case 'silent':
        return
      case 'sign-in':
        return send(200, whole('Sign in'))
      case 'redirect-in':
        return send(303, '', { location: '/elsewhere' })
      case 'redirect-out':
        return send(303, '', { location: `http://localhost:${socket.localPort}/elsewhere` })
      case 'redirect-307':
        return send(307, '', { location: `http://localhost:${socket.localPort}/elsewhere` })
      case 'large':
        return send(413, whole('Too large'))
      case 'words':
      case 'html-words':
        return json(422, { error: refusal[fault] })
      case 'error':
        return send(500, whole('The server failed'))
    }

    if (!isWhole) return send(400, whole('The post has no end')) // as a real server must: the file can be damaged
    // Nothing waits between the look and the push, so two posts at one moment make one copy.
    const id = files.length === 1 ? fields.get('upload-id') : undefined // with no script, all files come in one post
    const bytes = await Promise.all(files.map(async (file) => Buffer.from(await file.arrayBuffer())))
    files.forEach((file, at) => {
      const own = id || crypto.randomUUID()
      if (!stored.some((other) => other.id === own && other.person === person))
        stored.push({ id: own, name: file.name, bytes: bytes[at]!, person })
    })
    if (fault === 'lose-answer') return void socket.destroy()
    if (!files.length)
      return isJson ? json(422, { error: 'There was no file.' }) : send(422, whole('There was no file'))
    return isJson ? json(201, {}) : void response.writeHead(303, { location: '/hand-in' }).end()
  }

  /** It answers 201 to a browser that followed a redirect, so a script that looks only at the status is wrong. */
  const other: Route = ({ request, send }) => {
    elsewhere.push(request.method!)
    request.resume()
    send(201, '{}', {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
    })
  }

  const sources = globSync('src/**/*.ts', { cwd: root }).map((file): [string, Route] => [
    `GET /${file}`,
    async ({ send }) =>
      send(200, stripTypeScriptTypes(await readFile(new URL(file, root), 'utf8')), {
        'content-type': 'text/javascript; charset=utf-8',
      }),
  ])

  const { url, close } = await startClass({
    now,
    keepAlive: false, // else a browser can send a post again by itself after `cut`
    routes: {
      ...Object.fromEntries(sources),
      'GET /': ({ send }) => send(200, whole('Lab 3: sea ice')),
      'POST /files': takeFiles,
      'POST /hand-in/files': takeFiles,
      'POST /answer': async ({ request, send }) => {
        const { ended } = await read(request, false)
        if (ended) send(303, '', { location: '/hand-in' })
      },
      'GET /hand-in': ({ person = 'nobody', send }) =>
        send(
          200,
          whole(
            'Your files',
            `<ul>${stored
              .filter((file) => file.person === person)
              .map(
                (file) =>
                  `<li data-file="${escape(file.id)}"><bdi>${escape(file.name)}</bdi> <small>${file.bytes.length} bytes</small></li>`,
              )
              .join('')}</ul>`,
          ),
        ),
      'GET /elsewhere': other,
      'OPTIONS /elsewhere': other,
      'POST /elsewhere': other,
      ...routes,
    },
  })
  return {
    url,
    close,
    stored,
    posts,
    elsewhere,
    next: (...coming: Fault[]) => void faults.push(...coming),
    slow: (bytesPerSecond?: number) => {
      speed = bytesPerSecond
    },
  }
}

// For the browser: reads what startReply in src/reply.ts sends, and decides how it ended and what a person reads then.
// It knows nothing of elements or of the page.
import { readSource, type Source } from './source.ts'

/** What a person reads when a reply is not complete. A failed reply can have other words. */
export const endings = {
  // The server cannot tell a press on Stop from a connection that broke, so these words do not say who stopped it.
  stopped: 'This reply was stopped. It is not complete.',
  cut: 'This reply was cut off. It is not complete.',
  failed: 'We could not get a reply. Your message is still here.',
} as const

const signIn = 'You are signed out, or you may not use this. Sign in, and try again.'
const refusals: Record<number, string> = {
  401: signIn,
  403: signIn,
  413: 'Your message is too long. Make it shorter.',
  429: 'Many people are asking now. Wait a minute, then try again.',
}

/** How a reply ended. `none` is an accepted message with no reply, as 204 says. `say` is text, never HTML. */
export type ReplyEnd = { state: 'done' | 'none' } | { state: 'stopped' | 'cut' | 'failed'; say: string }

/** What the reader tells its caller, in the order of the network. Nothing is called after the end or after a stop. */
export type ReplyParts = {
  /** The server has the message. It comes once, before the other parts, or never. */
  accepted?(): void
  /** The ids that the server gave to the message of the person and to the reply. */
  ids?(ids: { sent: string; reply: string }): void
  /** The language of the reply. */
  lang?(lang: string): void
  /** A checked source. A second source can have the same id. */
  source?(source: Source): void
  /** The next words, never empty. A piece can end in the middle of a character, so join the pieces before you show them. */
  words(words: string): void
  /** A mistake for the developer. The same mistake has the same message, and no words of the reply are in it. */
  warn(message: string): void
}

/** A server that lives sends a line each 15 s. */
const patience = 60_000
/** When a page stood still, its timer can run before the lines that already came. So the reader gives them this time too. */
const grace = 1000
/** After this much work in ms, the page can draw and answer a press. */
const most = 30
/**
 * The most bytes in a reply, or in one line of it. With a line for each token of 4 letters, it is over 2 million tokens, far more than
 * a model writes in one reply. A server that never ends reaches it soon, and in WebKit a press on Stop can come too late there.
 */
const longest = 50_000_000

/**
 * Reads a reply to its end. `request` is the controller of this request alone: abort it to stop the reply. The reader stops after
 * 60 s with nothing. It always aborts the request at the end, to free the connection. So look at the state, and not at the signal,
 * to know how it ended. The promise fails only if a function of `to` throws.
 */
export async function readReply(
  response: Response | Promise<Response>,
  request: AbortController,
  to: ReplyParts,
): Promise<ReplyEnd> {
  const { signal } = request
  let silent = false
  let some = false // words that a person can see
  let lost = false // a damaged line, which can hold words
  let last: ReplyEnd | undefined // the server said how it ended
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  const failed = (say: string = endings.failed): ReplyEnd => ({ state: 'failed', say })
  const cut = (): ReplyEnd => (some ? { state: 'cut', say: endings.cut } : failed())
  const listen = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = setTimeout(() => {
        silent = true
        request.abort()
      }, grace)
    }, patience)
  }

  const read = (line: string) => {
    if (!line.trim()) return
    let data: unknown
    try {
      data = JSON.parse(line)
    } catch {
      lost = true
      return to.warn('A line of the reply is not JSON, so it is left out. The reply is not complete.')
    }
    if (typeof data !== 'object' || !data || Array.isArray(data))
      return to.warn('A line of the reply is not a JSON object, so it is left out.')
    const { ids, lang, source, add, end, say } = data as Record<string, unknown>
    if ('ids' in data) {
      const { sent, reply } = Object(ids) as Record<string, unknown>
      if (typeof sent === 'string' && typeof reply === 'string') to.ids?.({ sent, reply })
      else to.warn('The ids of the reply are not { sent, reply } with two strings, so they are left out.')
    }
    if ('lang' in data) {
      if (typeof lang === 'string' && /^[a-z]{1,8}(-[a-z\d]{1,8})*$/i.test(lang)) to.lang?.(lang)
      else to.warn('The lang of the reply is not a language, such as "fr", so it is left out.')
    }
    if ('source' in data) {
      const wrong: string[] = []
      const good = readSource(source, (part) => wrong.push(part))
      if (wrong.length)
        to.warn(
          `A source of the reply has a wrong ${wrong.join(', ')}. ${good ? 'That part' : 'The source'} is left out.`,
        )
      if (good) to.source?.(good)
    }
    if (typeof add === 'string') {
      if (/\S/.test(add)) some = true
      if (add) to.words(add)
    } else if ('add' in data) {
      lost = true
      to.warn('The words of a line are not a string, so they are left out. The reply is not complete.')
    }
    if (end === 'done') last = some && !lost ? { state: 'done' } : cut()
    else if (end === 'cut') last = cut()
    else if (end === 'failed') last = failed(typeof say === 'string' && say.trim() ? say : undefined)
    else if (
      'end' in data ||
      (Object.keys(data).length && !['ids', 'lang', 'source', 'add'].some((kind) => kind in data))
    )
      to.warn('A line of the reply is of an unknown kind, so it is left out.')
  }

  const readAll = async (): Promise<ReplyEnd> => {
    let answer: Response | undefined
    try {
      // An app can forget to give the signal to its request. Then the stop does not wait for the answer.
      answer = await Promise.race([
        response,
        new Promise<undefined>((done) => {
          if (signal.aborted) done(undefined)
          signal.addEventListener('abort', () => done(undefined), { once: true })
        }),
      ])
    } catch {
      return failed()
    } // no network
    if (signal.aborted) {
      Promise.resolve(response)
        .then((late) => late.body?.cancel())
        .catch(() => {})
      return failed()
    }
    if (!(answer instanceof Response)) {
      to.warn('The answer is not a Response. Give the result of fetch.')
      return failed()
    }
    const type = answer.headers.get('content-type')
    if (!answer.ok) return failed(refusals[answer.status])
    if (answer.status !== 204 && type?.split(';')[0]!.trim().toLowerCase() !== 'application/x-ndjson') {
      to.warn(
        `The server answered with ${type ?? 'no content type'} and not with application/x-ndjson, so there is no reply. Use startReply on the server.`,
      )
      return failed()
    }
    if (answer.bodyUsed || answer.body?.locked) {
      to.warn('Something else already read the answer. Give the result of fetch as it is.')
      return failed()
    }
    to.accepted?.()
    if (answer.status === 204) return (last = { state: 'none' })
    if (signal.aborted) return failed()

    reader = answer.body?.getReader()
    const decoder = new TextDecoder()
    // The same bytes again, only to know whether they are UTF-8. A model can write U+FFFD itself, so the sign alone says nothing.
    const strict = new TextDecoder('utf-8', { fatal: true })
    // `damaged` is for a whole piece. So a U+FFFD of a model counts as damage if a bad byte is near it, even after the last line.
    let damaged = false
    let size = 0
    let rest = '' // the start of a line that is not complete
    let from = 0
    let worked = 0
    // Without this, a stream that always has more never lets a person press Stop. It counts only work, so a slow reply never waits.
    const share = async () => {
      await new Promise((go) => setTimeout(go))
      listen()
      worked = 0
      from = performance.now()
    }
    const take = (line: string) => {
      if (damaged && line.includes('\ufffd')) {
        lost = true
        to.warn('A line of the reply has bytes that are not UTF-8. The reply is not complete.')
      }
      read(line)
    }
    while (reader) {
      const { done, value } = await reader.read().catch(() => ({ done: true, value: undefined })) // the connection broke
      if (done) break
      listen()
      from = performance.now()
      if (!damaged)
        try {
          strict.decode(value, { stream: true })
        } catch {
          damaged = true
        }
      const lines = decoder.decode(value, { stream: true }).split('\n')
      lines[0] = rest + lines[0]
      rest = lines.pop()!
      for (const line of lines) {
        if (worked + performance.now() - from > most) await share()
        if (signal.aborted) break
        take(line)
        if (last) return last
      }
      if (worked + performance.now() - from > most) await share()
      worked += performance.now() - from
      if (signal.aborted) break
      size += value!.length
      if (size > longest) {
        to.warn(`The reply has more than ${longest} bytes and no end, so the reader stops. The reply is not complete.`)
        return cut()
      }
    }
    // The last line can come without its line end. If it is only a part of a line, that is the cut and no mistake of the developer.
    if (!signal.aborted && rest.trimEnd().endsWith('}')) take(rest)
    return last ?? cut()
  }

  // This also ends a read that waits, when the answer does not belong to the request.
  const close = () => void reader?.cancel().catch(() => {})
  signal.addEventListener('abort', close)
  listen()
  try {
    const how = await readAll()
    return last || !signal.aborted ? how : silent ? cut() : { state: 'stopped', say: endings.stopped }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', close)
    close()
    // In Firefox, a body that is cancelled does not close the connection. Then a model goes on, or a server that stays open after
    // its last line uses up the connections of the site. After startReply this does nothing: its reply is over.
    request.abort()
  }
}

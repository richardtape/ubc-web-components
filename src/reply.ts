// For the server: sends a reply to the browser piece by piece, and says how it ended. src/read-reply.ts reads it.
// On the wire, each line is one JSON object: ids, lang, source, add, {} to keep the line open, and last end.
import { readSource, type Source } from './source.ts'

/** The few parts of a response that `startReply` uses. A response of Node or of Express fits. */
export interface ReplyResponse {
  readonly destroyed: boolean
  readonly writableEnded: boolean
  writeHead(status: number, headers: Record<string, string>): unknown
  write(text: string): unknown
  end(text: string): unknown
  on(event: 'close' | 'error', listener: () => void): unknown
}

export interface Reply {
  /** All the words so far, exactly as `add` got them. Save this. */
  readonly text: string
  /** It aborts when the person stops the reply or leaves. It does not abort after the end. */
  readonly signal: AbortSignal
  /** Sends a source. Send the sources before the words. */
  source(source: Source): void
  /** Sends some words. It throws after the person stopped the reply or left, so that the model stops too. It also throws after the end. */
  add(words: string): void
  /**
   * Ends the reply and returns how it ended, to save. With no words it is `failed`, because an empty answer is not an answer.
   * If the person stopped it or left before the end, it is `stopped`. Only the first end counts.
   * `done` means that the reply is whole, and not that the person got it: Node can still hold words when the person stops or leaves.
   */
  end(how?: 'done' | 'cut'): 'done' | 'cut' | 'failed' | 'stopped'
  /** Ends the reply as failed. The person sees `say` as text, so do not give it the words of an error. */
  fail(say?: string): void
}

/** Each 15 s. The browser stops after 60 s with nothing. */
const beat = 15_000

/**
 * Starts a reply. Call it when the message of the person is saved: the browser then removes the draft.
 * If a connection dies and nobody closes it, the signal can abort minutes later, so give your model a time limit of its own.
 */
export function startReply(
  res: ReplyResponse,
  o: { ids?: { sent: string; reply: string }; lang?: string } = {},
): Reply {
  const left = new AbortController()
  let text = ''
  let ended: ReturnType<Reply['end']> | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  const warn = (message: string) => console.warn(`startReply: ${message}`)

  const leave = () => {
    clearInterval(timer)
    if (!ended) left.abort()
  }
  /** Whether nobody can get more words. The response can be closed a moment before it says so. */
  const gone = () => {
    if (!ended && (res.destroyed || res.writableEnded)) leave()
    return left.signal.aborted
  }
  const line = (data: object) => `${JSON.stringify(data)}\n`
  const send = (data: object) => {
    if (!gone()) res.write(line(data))
  }
  const finish = (how: 'done' | 'cut' | 'failed', say?: string) => {
    // A model can also stop with no error when the person stops it. Then the words are only a part.
    const lost = gone()
    ended = lost ? 'stopped' : how
    clearInterval(timer)
    if (!lost) res.end(line({ end: ended, say }))
    return ended
  }

  res.on('close', leave)
  // An `error` event with no listener ends a Node process. No broken connection gave one in Node 24. This is for the other versions.
  res.on('error', leave)
  if (!gone()) {
    // x-accel-buffering: without it, nginx keeps the words until the reply is complete.
    res.writeHead(200, {
      'content-type': 'application/x-ndjson',
      'cache-control': 'no-store, no-transform',
      'x-accel-buffering': 'no',
    })
    // The first write also sends the headers, so there is always one.
    const first = [
      ...(o.ids ? [{ ids: { sent: String(o.ids.sent), reply: String(o.ids.reply) } }] : []),
      ...(o.lang ? [{ lang: o.lang }] : []),
    ]
    res.write((first.length ? first : [{}]).map(line).join(''))
    // After the first write, because writeHead throws if the app already started an answer of its own.
    timer = setInterval(() => send({}), beat)
    // The timer alone does not keep a process open. In a browser's types a timer is a number.
    ;(timer as { unref?: () => void }).unref?.()
  }

  return {
    get text() {
      return text
    },
    signal: left.signal,
    source(data) {
      if (ended) return warn('a source came after the end, so it is not sent.')
      const wrong: string[] = []
      const source = readSource(data, (part) => wrong.push(part))
      if (wrong.length)
        warn(`a source has a wrong ${wrong.join(', ')}. ${source ? 'That part' : 'The source'} is not sent.`)
      if (source) send({ source })
    },
    add(words) {
      if (typeof words !== 'string') throw new TypeError('reply.add takes words, as a string.')
      if (ended) throw new Error('reply.add was called after the end of the reply.')
      if (gone()) left.signal.throwIfAborted()
      if (!words) return
      text += words
      send({ add: words })
    },
    end(how = 'done') {
      if (ended) return ended
      if (how !== 'done' && how !== 'cut') warn('a reply ends with "done" or "cut". This one ends as cut.')
      return finish(!text.trim() ? 'failed' : how === 'done' ? 'done' : 'cut')
    },
    fail(say) {
      if (ended) return
      if (say !== undefined && typeof say !== 'string')
        warn('fail takes words for the person, as a string. The person sees our words.')
      finish('failed', typeof say === 'string' && say.trim() ? say : undefined)
    },
  }
}

// One file to the server, and one file away from it. `XMLHttpRequest`, because `fetch` does not say how much was sent.

/** `words` are the server's own, for the person: `{ "error": "…" }` in a 4xx answer. Show them with `textContent`. */
export type Sent = { ok: true } | { ok: false; why: 'lost' | 'large' | 'server'; words?: string }
type Fields = [string, FormDataEntryValue][]

/** The connection is lost when nothing moves for this long. */
const patience = 30_000
/** After the last byte, the server gets more time: bytes can still be on the way, and it can check the file. */
const answerPatience = 90_000

/** The name of a file for all its tries. `randomUUID` is missing on a plain `http:` page. */
export const makeId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')

/** Whether an address is on the page's own origin, with http or https. */
export function isOurs(to: string): boolean {
  try {
    const url = new URL(to, document.baseURI)
    return /^https?:$/.test(url.protocol) && url.origin === self.origin // a `blob:` address has our origin too
  } catch {
    return false
  }
}

/** The answer. The status is 0 when there is none: the line was cut, it was silent, or the signal stopped it. */
type Answer = { status: number; text: string }

/**
 * `XMLHttpRequest` follows each redirect, and cannot refuse one. A 307 or 308 sends the file again, also to another site that allows it.
 * Only the page's policy stops that. So an app needs `connect-src 'self'` (`default-src 'self'` has it), and its address for files
 * must never answer 307 or 308 to another site.
 */
function post(
  to: string,
  fields: Fields,
  signal: AbortSignal,
  onProgress?: (percent: number) => void,
): Promise<Answer> {
  return new Promise((done) => {
    let answer: Answer = { status: 0, text: '' }
    if (signal.aborted) return done(answer)
    const address = new URL(to, document.baseURI)
    address.hash = '' // responseURL has none
    const body = new FormData()
    for (const [name, value] of fields) body.append(name, value)

    const request = new XMLHttpRequest()
    const { upload } = request
    let timer: ReturnType<typeof setTimeout>
    /** Stops the request after `ms`. A phone that slept fires a timer late, before the news that waits, so the news gets 5 s, once. */
    const wait = (ms: number, isLast = false) => {
      clearTimeout(timer)
      const due = Date.now() + ms
      timer = setTimeout(() => (!isLast && Date.now() > due + 5000 ? wait(5000, true) : request.abort()), ms)
    }
    const stop = () => {
      answer = { status: 0, text: '' }
      request.abort()
    }
    const end = () => {
      upload.onprogress = upload.onload = request.onreadystatechange = request.onloadend = null
      clearTimeout(timer)
      signal.removeEventListener('abort', stop)
      done(answer) // first, because `onProgress` can throw
      if (answer.status === 201 && percent < 100) onProgress?.(100)
    }

    let last = 0
    let percent = 0
    upload.onprogress = ({ loaded, total }) => {
      if (loaded === last) return
      last = loaded // It can go back: a browser sends a post again by itself when an old connection breaks.
      wait(loaded === total ? answerPatience : patience)
      const now = Math.floor((100 * loaded) / total) // `total` is 0 when the browser does not know it
      if (now > percent && now <= 100) onProgress?.((percent = now))
    }
    upload.onload = () => wait(answerPatience)
    // The status counts from here on, also when the line breaks before the last words.
    request.onreadystatechange = () => {
      if (request.readyState !== 2) return
      // After a redirect, the answer is that of another page, such as a sign-in, and says nothing about the file.
      answer = { status: request.responseURL === address.href ? request.status : 200, text: '' }
      if (answer.status >= 400 && answer.status < 500) return wait(patience) // for its words
      end()
      if (answer.status !== 201) request.abort() // The page that comes can be large.
    }
    // It comes once, after an answer, an error or `abort`.
    request.onloadend = () => {
      answer.text = request.responseText // empty after an error
      end()
    }
    signal.addEventListener('abort', stop)
    request.open('POST', address)
    request.setRequestHeader('Accept', 'application/json')
    wait(patience)
    request.send(body)
  })
}

/** The words of `{ "error": "…" }`, if the answer has them: at most 300 letters. */
function wordsOf(text: string): string | undefined {
  try {
    const { error } = JSON.parse(text) as { error?: unknown }
    return typeof error === 'string' && error.trim() ? error.slice(0, 300) : undefined
  } catch {
    return undefined
  }
}

/**
 * Sends one file: each field, then `upload-id`, then the file with the name `name`. It never rejects.
 * Only 201 from the address itself means stored. After `lost` the server can have the file, so a second try has the same `id`.
 */
export async function sendFile({
  to,
  fields,
  name,
  file,
  id,
  onProgress,
  signal,
}: {
  to: string
  fields: Fields
  name: string
  file: File
  id: string
  onProgress: (percent: number) => void
  signal: AbortSignal
}): Promise<Sent> {
  if (!isOurs(to)) return { ok: false, why: 'server' }
  const { status, text } = await post(to, [...fields, ['upload-id', id], [name, file]], signal, onProgress)
  if (status === 201) return { ok: true }
  const words = status >= 400 && status < 500 ? wordsOf(text) : undefined
  return { ok: false, why: !status ? 'lost' : status === 413 ? 'large' : 'server', ...(words && { words }) }
}

/** Asks the server to remove a stored file: each field, then `remove` with its id. Only 204 from the address itself is true. */
export async function removeFile({
  to,
  fields,
  id,
  signal,
}: {
  to: string
  fields: Fields
  id: string
  signal: AbortSignal
}): Promise<boolean> {
  return isOurs(to) && (await post(to, [...fields, ['remove', id]], signal)).status === 204
}

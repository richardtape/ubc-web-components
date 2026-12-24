// One file to the server, and one file away from it. `XMLHttpRequest`, because `fetch` does not say how much was sent.

/** `words` are the server's own, for the person: `{ "error": "…" }` in a 4xx answer. Show them with `textContent`. */
export type Sent = { ok: true } | { ok: false; why: 'lost' | 'large' | 'server'; words?: string }
type Fields = [string, FormDataEntryValue][]

/** The connection is lost when nothing more was sent, and no answer came, for this long. */
const patience = 30_000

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

function post(to: string, fields: Fields, signal: AbortSignal, onProgress?: (percent: number) => void): Promise<Answer> {
  return new Promise((done) => {
    if (signal.aborted) return done({ status: 0, text: '' })
    const address = new URL(to, document.baseURI)
    address.hash = '' // responseURL has none
    const body = new FormData()
    for (const [name, value] of fields) body.append(name, value)

    const request = new XMLHttpRequest()
    const stop = () => request.abort()
    let timer = setTimeout(stop, patience)
    let most = 0
    let percent = 0
    request.upload.onprogress = ({ loaded, total }) => {
      if (loaded <= most) return
      most = loaded
      clearTimeout(timer)
      timer = setTimeout(stop, patience)
      const now = Math.floor((100 * loaded) / total) // `total` is 0 when the browser does not know it
      if (now > percent && now <= 100) onProgress?.(percent = now)
    }
    // It comes once, after an answer, an error or `abort`.
    request.onloadend = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', stop)
      // The browser follows a redirect by itself. Then the answer is that of another page, such as a sign-in, and says nothing about the file.
      const isAnswer = !request.status || request.responseURL === address.href
      if (request.status === 201 && isAnswer && percent < 100) onProgress?.(100)
      done(isAnswer ? { status: request.status, text: request.responseText } : { status: 200, text: '' })
    }
    signal.addEventListener('abort', stop)
    request.open('POST', address)
    request.setRequestHeader('Accept', 'application/json')
    request.send(body)
  })
}

/** The words of `{ "error": "…" }`, if the answer has them. */
function wordsOf(text: string): string | undefined {
  try {
    const { error } = JSON.parse(text) as { error?: unknown }
    return typeof error === 'string' && error.trim() ? error : undefined
  } catch {
    return undefined
  }
}

/**
 * Sends one file: each field, then `upload-id`, then the file with the name `name`. It never rejects.
 * Only 201 from the address itself means stored. After `lost` the server can have the file, so a second try has the same `id`.
 */
export async function sendFile({ to, fields, name, file, id, onProgress, signal }: {
  to: string; fields: Fields; name: string; file: File; id: string; onProgress: (percent: number) => void; signal: AbortSignal
}): Promise<Sent> {
  if (!isOurs(to)) return { ok: false, why: 'server' }
  const { status, text } = await post(to, [...fields, ['upload-id', id], [name, file]], signal, onProgress)
  if (status === 201) return { ok: true }
  const words = status >= 400 && status < 500 ? wordsOf(text) : undefined
  return { ok: false, why: !status ? 'lost' : status === 413 ? 'large' : 'server', ...(words && { words }) }
}

/** Asks the server to remove a stored file: each field, then `remove` with its id. Only 204 from the address itself is true. */
export async function removeFile({ to, fields, id, signal }: { to: string; fields: Fields; id: string; signal: AbortSignal }): Promise<boolean> {
  return isOurs(to) && (await post(to, [...fields, ['remove', id]], signal)).status === 204
}

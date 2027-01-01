// Reads a post of a form that has files, one part at a time, while it arrives.
// Your framework or its library can do this in place of this file. Keep the rules that files.js has.

/** An answer that is not a success. `message` is words for the person. */
export class Refused extends Error {
  constructor(status, words) {
    super(words)
    this.status = status
  }
}

/**
 * Gives each part as `{ name, filename, data }`. A field has no `filename`, and an input with no file has an empty one.
 * `data` gives the bytes, piece by piece. Read each one to its end before you ask for the next part.
 * It stops when the whole post has more bytes than `most`.
 */
export async function* readParts(request, most) {
  const [, quoted, bare] = /^multipart\/form-data\s*;.*?\bboundary=(?:"([^"]+)"|([^\s;]+))/i.exec(request.headers['content-type'] ?? '') ?? []
  const boundary = quoted ?? bare ?? ''
  // The web allows 70 letters. A long one makes each small piece take much memory.
  if (!boundary || boundary.length > 70) throw new Refused(400, 'The files did not arrive. Try again.')
  const mark = `\r\n--${boundary}` // it comes before each part, and after the last one
  const arriving = request.iterator({ destroyOnReturn: false }) // the line stays open, so that the person gets the answer
  let rest = Buffer.from('\r\n') // what arrived, and is not read yet
  let count = 0

  async function more() {
    const { done, value } = await arriving.next()
    if (done) throw new Refused(400, 'The files did not arrive whole. Try again.')
    if ((count += value.length) > most) throw new Refused(413, `This is too much at one time. Send at most ${Math.floor(most / 1024 / 1024)} MB together.`)
    rest = Buffer.concat([rest, value])
  }

  /** Gives the bytes before `end`, and goes past it. */
  async function* until(end) {
    for (;;) {
      const at = rest.indexOf(end)
      // Without the end, the last few bytes can be the start of it. So they wait for more.
      const length = at < 0 ? Math.max(0, rest.length - end.length + 1) : at
      const piece = rest.subarray(0, length)
      rest = rest.subarray(at < 0 ? length : at + end.length)
      if (piece.length) yield piece
      if (at >= 0) return
      await more()
    }
  }

  try {
    for await (const _ of until(mark)); // nothing before the first mark counts
    for (;;) {
      while (rest.length < 2) await more()
      if (rest.toString('latin1', 0, 2) === '--') return // the last mark
      const head = await textOf(until('\r\n\r\n'))
      const about = /^content-disposition:\s*form-data(.*)$/im.exec(head)?.[1] ?? ''
      const data = until(mark)
      yield { name: /;\s*name="([^"]*)"/i.exec(about)?.[1] ?? '', filename: /;\s*filename="([^"]*)"/i.exec(about)?.[1], data }
    }
  } finally {
    await arriving.return()
  }
}

/** The words of a field. */
export async function textOf(data, most = 20_000) {
  const pieces = []
  let size = 0
  for await (const piece of data) {
    if ((size += piece.length) > most) throw new Refused(413, 'This text is too long.')
    pieces.push(piece)
  }
  return Buffer.concat(pieces).toString()
}

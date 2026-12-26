// A small WebSocket for one use: a browser sends short messages, and the server answers with JSON. It needs only Node.
// Your framework or its library, such as `ws`, can do this in place of this file. Keep the rules that server.js has.
import { createHash } from 'node:crypto'

/** Says no to a request for a socket. */
export function refuse(line, status, words) {
  line.end(`HTTP/1.1 ${status} ${words}\r\nconnection: close\r\ncontent-length: 0\r\n\r\n`)
  setTimeout(() => line.destroy(), 1000).unref() // one that never closes its side
}

/**
 * Takes the request, and calls `heard` with each message: a Buffer for sound, a string for text.
 * It gives back `send` and `close`. `heard` must not throw. A message with more than `most` bytes ends the socket, and so do more than `all` bytes together. `gone` runs once, at each end.
 */
export function accept(request, line, { most, all, heard, gone }) {
  const key = request.headers['sec-websocket-key']
  const answer = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
  line.write(`HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-accept: ${answer}\r\n\r\n`)

  const write = (kind, data) => {
    if (!line.writable) return
    const head = data.length < 126 ? [data.length] : [126, data.length >> 8, data.length & 255] // our answers are short
    line.write(Buffer.concat([Buffer.from([0x80 | kind, ...head]), data]))
  }
  let isOver = false
  /** 1000: all is well. 1002: this is no right message. 1009: it is too long. */
  const close = (code = 1000) => {
    if (isOver) return
    isOver = true
    write(8, Buffer.from([code >> 8, code & 255]))
    line.end()
    setTimeout(() => line.destroy(), 1000).unref() // a browser that never closes its side
  }

  let rest = Buffer.alloc(0)
  line.on('data', (data) => {
    if (isOver) return
    if ((all -= data.length) < 0) return close(1009)
    rest = Buffer.concat([rest, data])
    while (!isOver && rest.length >= 2) {
      const [first, second] = rest
      const kind = first & 15
      const short = second & 127
      // A browser sends each short message in one part, and always with a mask.
      if (!(first & 128) || !(second & 128) || ![1, 2, 8, 9, 10].includes(kind)) return close(1002)
      if (short === 127) return close(1009)
      const at = short === 126 ? 4 : 2
      if (rest.length < at) return
      const length = short === 126 ? rest.readUInt16BE(2) : short
      if (length > most) return close(1009)
      if (rest.length < at + 4 + length) return
      const mask = rest.subarray(at, at + 4)
      const message = Buffer.from(rest.subarray(at + 4, at + 4 + length)).map((byte, i) => byte ^ mask[i & 3])
      rest = rest.subarray(at + 4 + length)
      if (kind === 8) close()
      else if (kind === 9) write(10, message)
      else if (kind !== 10) heard(kind === 1 ? message.toString() : message)
    }
  })
  line.on('error', () => line.destroy()) // the person is gone
  line.on('end', () => line.destroy()) // the same, with no last message
  line.on('close', () => {
    isOver = true
    gone()
  })
  return { send: (value) => { if (!isOver) write(1, Buffer.from(JSON.stringify(value))) }, close }
}

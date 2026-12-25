// Only for the documentation, where there is no server and no AI. It answers in place of /chat and /messages.
// Your app does not need this file.
const text = `This is an example, and no AI is behind it. The words come in small pieces, as they do from a real one.

You can write your next message while they come. **Stop** ends the reply, and the words so far stay.`
const real = window.fetch
const wait = (ms, signal) => new Promise((go, stop) => {
  const timer = setTimeout(go, ms)
  signal?.addEventListener('abort', () => { clearTimeout(timer); stop(signal.reason) }, { once: true })
})
window.fetch = async (address, options = {}) => {
  if (address === '/messages') return new Response(null, { status: 204 })
  if (address !== '/chat') return real(address, options)
  const { signal } = options
  await wait(300, signal)
  const encoder = new TextEncoder()
  const body = new ReadableStream({
    async start(stream) {
      const send = (line) => stream.enqueue(encoder.encode(`${JSON.stringify(line)}\n`))
      try {
        for (const piece of text.match(/\s*\S+/g)) {
          await wait(60, signal)
          send({ add: piece })
        }
        send({ end: 'done' })
        stream.close()
      } catch (error) {
        stream.error(error)
      }
    },
  })
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson' } })
}

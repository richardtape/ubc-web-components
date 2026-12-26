// Only for the documentation, where there is no server and no AI. It answers in place of /words and /chat, also for the socket in while.js. The sound goes nowhere.
// Your app does not need this file.
const real = window.fetch
const wait = (ms, signal) => new Promise((go, stop) => {
  signal?.throwIfAborted()
  const timer = setTimeout(go, ms)
  signal?.addEventListener('abort', () => { clearTimeout(timer); stop(signal.reason) }, { once: true })
})
let isFirst = true
// Each half second of sound brings some more words, and the last ones can change, as with a real service.
const texts = ['These', 'These words are', 'These words are an exam', 'These words are an example.', 'These words are an example. No one', 'These words are an example. No service heard you.']
window.WebSocket = class {
  #pieces = 0
  constructor() { setTimeout(() => this.onopen?.()) }
  #say(text) { this.onmessage?.({ data: JSON.stringify({ text, unsure: text.includes('service') ? ['service'] : [] }) }) }
  send(piece) {
    const at = Math.min(Math.floor(this.#pieces / 5), texts.length - 1)
    if (piece !== 'end') return void (this.#pieces++ % 5 === 4 && this.#say(texts[at]))
    setTimeout(() => {
      this.#say(texts.at(-1))
      this.onclose?.({ code: 1000 })
    }, 600)
  }
  close() { this.onclose?.({ code: 1005 }) }
}
window.fetch = async (address, options = {}) => {
  if (address === '/words') {
    await wait(1600, options.signal)
    // In line.html the first answer fails, so that you see "Try again".
    if (isFirst && location.pathname.endsWith('/line.html')) {
      isFirst = false
      return new Response('', { status: 503 })
    }
    return Response.json({ text: 'These words are an example. No service heard you.', unsure: ['service'] })
  }
  if (address !== '/chat') return real(address, options)
  await wait(600, options.signal)
  const lines = [{ add: 'This is an example, and no AI is behind it.' }, { end: 'done' }].map((line) => `${JSON.stringify(line)}\n`)
  return new Response(lines.join(''), { headers: { 'content-type': 'application/x-ndjson' } })
}

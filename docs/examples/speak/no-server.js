// Only for the documentation, where there is no server and no AI. It answers in place of /words and /chat. The sound goes nowhere.
// Your app does not need this file.
const real = window.fetch
const wait = (ms, signal) => new Promise((go, stop) => {
  signal?.throwIfAborted()
  const timer = setTimeout(go, ms)
  signal?.addEventListener('abort', () => { clearTimeout(timer); stop(signal.reason) }, { once: true })
})
window.fetch = async (address, options = {}) => {
  if (address === '/words') {
    await wait(1600, options.signal)
    return Response.json({ text: 'These words are an example. No service heard you.' })
  }
  if (address !== '/chat') return real(address, options)
  await wait(600, options.signal)
  const lines = [{ add: 'This is an example, and no AI is behind it.' }, { end: 'done' }].map((line) => `${JSON.stringify(line)}\n`)
  return new Response(lines.join(''), { headers: { 'content-type': 'application/x-ndjson' } })
}

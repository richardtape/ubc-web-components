// Words while the person speaks. Your own server sends the pieces to the service. It answers with { "text": "…", "unsure": ["…"] }: the whole text until now.
async function* listen({ pieces, signal }) {
  const socket = new WebSocket('/words')
  const answers = new ReadableStream({
    start(list) {
      const lost = () => list.error(new Error('the connection is lost'))
      socket.onmessage = ({ data }) => list.enqueue(JSON.parse(data))
      socket.onclose = ({ code }) => (code === 1000 ? list.close() : lost()) // your server closes with 1000 after the last words
      socket.onopen = () => pieces.pipeTo(new WritableStream({
        write: (piece) => socket.send(piece),
        close() { // the person stopped
          socket.send('end')
          setTimeout(lost, 10_000) // a server that says nothing more
        },
      })).catch(lost)
    },
  }).getReader()
  signal.addEventListener('abort', () => socket.close())
  for (;;) {
    const { done, value } = await answers.read()
    if (done) return
    yield value
  }
}
document.querySelector('ubc-speak').addEventListener('ubc-speak', ({ detail }) => detail.answer(listen(detail)))

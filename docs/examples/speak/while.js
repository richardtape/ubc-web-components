// Words while the person speaks. Your own server sends the pieces to the service. It answers with { "text": "…", "unsure": ["…"] }: the whole text until now.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
async function* listen({ pieces, signal }) {
  const socket = new WebSocket('/words')
  const answers = new ReadableStream({
    start(list) {
      const lost = () => {
        socket.onclose = socket.onmessage = null // this is the end of it
        socket.close()
        list.error(new Error('the connection is lost'))
      }
      socket.onmessage = ({ data }) => list.enqueue(JSON.parse(data))
      socket.onclose = ({ code }) => (code === 1000 ? list.close() : lost()) // your server closes with 1000 after the last words
      socket.onopen = () => pieces.pipeTo(new WritableStream({
        write: (piece) => socket.send(piece),
        close: () => socket.send('end'), // the person stopped
      })).catch(lost)
    },
  }).getReader()
  signal.addEventListener('abort', () => socket.close()) // also when the server is silent for too long
  for (;;) {
    const { done, value } = await answers.read()
    if (done) return
    yield value
  }
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(listen(detail)))

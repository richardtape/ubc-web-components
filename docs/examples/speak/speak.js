// The element gives the sound to your app. Your app sends it to your own server, which answers with { "text": "…", "unsure": ["…"] }.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
const writeDown = async ({ recording, signal }) => {
  const { file } = await recording // after Stop
  const body = new FormData()
  body.append('sound', file)
  const response = await fetch('/words', { method: 'POST', body, signal })
  if (!response.ok) throw new Error('no words')
  return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))

const chat = document.querySelector('ubc-chat')
const load = async () => {
  const answer = await fetch('turns.json').catch(() => {})
  if (answer?.ok) chat.turns = await answer.json()
}
// The server answers 204: it has the message, and no AI answers it.
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/messages', detail.request))
})
load()
// Call load() again when your server says that there is something new.

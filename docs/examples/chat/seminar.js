const chat = document.querySelector('ubc-chat')
let latest = 0
const load = async () => {
  const number = ++latest
  const answer = await fetch('turns.json').catch(() => {})
  const turns = answer?.ok && await answer.json()
  // An older answer can come after a newer one. It does not count.
  if (turns && number === latest) chat.turns = turns
}
// The server answers 204: it has the message, and no AI answers it.
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/messages', detail.request))
})
load()
// Call load() again when your server says that there is something new.

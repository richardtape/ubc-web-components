// Sends the form without leaving the page. When that fails, the answers stay, and a message shows.
const form = document.querySelector('form')
const message = document.querySelector('ubc-message')
let isSending = false

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (isSending) return
  isSending = true
  message.hidden = true
  try {
    const answer = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)) })
    if (!answer.ok) throw new Error(`The server answered ${answer.status}`)
    location.assign(answer.url) // the page that the server sends the person to
  } catch {
    message.hidden = false
  }
  isSending = false
})

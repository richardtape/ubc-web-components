// Sends the answer without leaving the page. So a line that breaks, or a server that refuses, never loses the recording.
// Without this script, the browser sends the same form itself.
const form = document.querySelector('form')
const message = document.getElementById('said')
let isSending = false

function say(kind, words) {
  message.kind = kind
  message.textContent = words
  message.hidden = false
}

// While it records, ubc-record holds the form first. It sends it again when the recording is in it.
form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (isSending) return // a second press must not send it twice
  isSending = true
  say('info', 'Sending your answer…')
  // The server sees `accept`, and answers with `{ page }` or `{ problem }`, and not with a page.
  const answer = await fetch(form.action, { method: 'POST', headers: { accept: 'application/json' }, body: new FormData(form, event.submitter) }).catch(() => undefined)
  const { page, problem } = await answer?.json().catch(() => undefined) ?? {} // something before your server can answer with a page
  isSending = false
  if (answer?.ok && page) {
    message.hidden = true // the Back button can show this page again
    form.reset() // it takes the recording away, so the browser does not ask before the page closes
    setTimeout(() => location.assign(page)) // after the reset
    return
  }
  const words = problem ?? `We could not send your answer. ${answer ? 'Try again.' : 'Look at your connection, and send it again.'}`
  // With another status, the server does not take this recording, so its own words say what to do.
  const canSendAgain = !answer || answer.ok || answer.status === 401 || answer.status >= 500
  say('failed', canSendAgain ? `${words} Your recording is still here.` : words)
})

// Asks the app if the question is open. When it is, this page opens it. When the browser is no longer in the class, this
// page opens `/?ended`. An app that does not send `joined` keeps the page as it is.
// It asks nothing while the page is hidden, and one thing at a time. When the page is shown again, it asks at once.
// The page has a link to the question for when this script does not run. Here it runs, so the link goes.
document.getElementById('now')?.setAttribute('hidden', '')

let next
let isAsking = false

async function ask() {
  clearTimeout(next)
  if (isAsking || document.hidden) return
  isAsking = true
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('question.json', { cache: 'no-store', signal: limit.signal })
    if (answer.ok) {
      const { open, joined = true } = await answer.json()
      if (!joined) return location.assign('/?ended')
      if (open) return location.assign('/question')
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  isAsking = false
  if (!document.hidden) next = setTimeout(ask, 3000)
}

document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(next) : ask()))
// A person who comes back with the Back button can get this page as it was, with nothing running.
addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  isAsking = false
  ask()
})
ask()

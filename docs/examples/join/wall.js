// These words are for an app in English. Write your own in the two texts after the number.
// The wall. It shows how many have joined, and loads the page again when the presenter opens, starts or ends a class.
const stage = document.querySelector('ubc-stage')

async function ask() {
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('/wall.json', { signal: limit.signal })
    // The sign-in ended, or the server started again. The page that loads then says so, in place of an old code.
    if (answer.status === 403) return location.reload()
    if (answer.ok) {
      const { count, page } = await answer.json()
      if (page !== stage.dataset.page) return location.reload()
      const shown = stage.querySelector('.join-count strong')
      if (shown) {
        shown.textContent = count
        shown.parentElement.replaceChildren(shown, count === 1 ? ' has joined' : ' have joined')
      }
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  setTimeout(ask, 3000)
}
ask()

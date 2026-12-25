// Keeps each timer of the page on the time of your server. Name an address of your app on the timer, such as data-time="/time".
// It asks every few seconds while a person sees the page. So a pause or more time reaches each open page.
// It also asks at the end, and when the timer asks: after a sleep, or when the network is back.
const every = 5000
const waits = [0, 1000, 3000] // before each try, in ms

/** The question of each timer that has no answer yet. */
const open = new Map()

async function ask(timer) {
  const from = timer.dataset.time
  if (!from) return
  // An answer to an older question can be from before a sleep.
  open.get(timer)?.abort()
  const question = new AbortController()
  open.set(timer, question)
  for (const wait of waits) {
    if (wait) await new Promise((done) => setTimeout(done, wait))
    if (question.signal.aborted) return
    try {
      const answer = await fetch(from, { cache: 'no-store', signal: AbortSignal.any([question.signal, AbortSignal.timeout(10_000)]) })
      if (answer.status === 404) delete timer.dataset.time // your app has no such address, so do not ask again
      if (answer.ok) show(timer, await answer.json())
      if (answer.status < 500) break
    } catch {} // with no answer, the timer goes on alone
  }
  if (open.get(timer) === question) open.delete(timer)
}

/** `words` is the end in words. `finish` is what the presenter chose. `limit: null` says that this person has no limit now. */
function show(timer, { words, finish, limit, ...time }) {
  if (limit === null) return timer.remove()
  const place = timer.querySelector('[data-words]')
  if (place && words && place.textContent !== words) place.textContent = words
  if (finish) timer.finish = finish
  timer.time = time
}

for (const name of ['ubc-time-ask', 'ubc-time-up']) addEventListener(name, ({ target }) => ask(target))
setInterval(() => {
  if (document.hidden) return
  for (const timer of document.querySelectorAll('ubc-timer[data-time]')) if (!open.has(timer)) ask(timer)
}, every)

// Keeps each timer of the page on the time of your server. Name an address of your app on the timer, such as data-time="/time".
// It asks every few seconds while a person sees the page. So a pause or more time reaches each open page.
// It also asks at the end, and when the timer asks: after a sleep, or when the network is back.
const every = 5000
const most = 60_000 // between two questions, while your server gives no good answer

/** For each timer: the question that is open, how many failed one after the other, how many found no such address, and when the next one goes. */
const states = new WeakMap()
function stateOf(timer) {
  if (!states.has(timer)) states.set(timer, { open: undefined, failed: 0, missing: 0, next: performance.now() + every })
  return states.get(timer)
}

/** `waits` has the time before each try, in ms. */
async function ask(timer, waits) {
  const state = stateOf(timer)
  // An answer to an older question can be from before a sleep.
  state.open?.abort()
  const question = state.open = new AbortController()
  let isRight = false
  for (const wait of waits) {
    if (isRight) break
    await new Promise((done) => setTimeout(done, wait))
    if (question.signal.aborted) return
    const from = timer.dataset.time
    // A page that nobody sees asks when it shows again. Five times 404: your app has no such address.
    if (!from || !timer.isConnected || document.hidden || state.missing >= 5) break
    try {
      const answer = await fetch(from, { cache: 'no-store', signal: AbortSignal.any([question.signal, AbortSignal.timeout(10_000)]) })
      state.missing = answer.status === 404 ? state.missing + 1 : 0
      if (answer.ok) {
        show(timer, await answer.json())
        isRight = true
      }
    } catch {} // with no answer, the timer goes on alone
  }
  if (question.signal.aborted) return
  state.open = undefined
  // While your server fails, each page waits longer. No two pages wait equally long, so they do not all ask in one moment.
  state.failed = isRight ? 0 : state.failed + 1
  state.next = performance.now() + Math.min(most, every * 2 ** state.failed) * (0.9 + Math.random() / 5)
}

/** `words` is the end in words. `finish` is what the presenter chose. `limit: null` says that this person has no limit now. */
function show(timer, { words, finish, limit, ...time }) {
  if (limit === null) return timer.remove()
  const place = timer.querySelector('[data-words]')
  if (place && words && place.textContent !== words) place.textContent = words
  if (finish) timer.finish = finish
  timer.time = time
}

addEventListener('ubc-time-ask', ({ target }) => ask(target, [0, 1000, 3000]))
// The time of a whole class ends in one moment.
addEventListener('ubc-time-up', ({ target }) => ask(target, [Math.random() * 2000, 1000, 3000]))
setInterval(() => {
  if (document.hidden) return
  for (const timer of document.querySelectorAll('ubc-timer[data-time]')) {
    const { open, next } = stateOf(timer)
    if (!open && performance.now() >= next) ask(timer, [0])
  }
}, 1000)

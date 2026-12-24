// The timer asks for the server's time when the page shows again, comes back from memory, or the computer wakes.
// Name an address of your app on the timer, such as data-time="/time". It answers with the time that this timer shows.
addEventListener('ubc-time-ask', async ({ target }) => {
  const from = target.dataset.time
  if (!from) return
  try {
    const answer = await fetch(from, { cache: 'no-store' })
    if (answer.ok) target.time = await answer.json()
  } catch {} // with no answer, the timer goes on alone
})

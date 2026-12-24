// The timer asks for the server's time when the page shows again, comes back from memory, or the computer wakes.
// `/time` is an address of your app. It answers with the time that this page shows, for the person who asks.
addEventListener('ubc-time-ask', async ({ target }) => {
  try {
    const answer = await fetch('/time', { cache: 'no-store' })
    if (answer.ok) target.time = await answer.json()
  } catch {} // with no answer, the timer goes on alone
})

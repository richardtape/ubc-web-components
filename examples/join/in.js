// Asks the app if the question is open. When it is, this page opens it.
const ask = async () => {
  try {
    const answer = await fetch('/question.json')
    if (answer.ok && (await answer.json()).open) return location.assign('/question')
  } catch {
    // The connection is gone for a moment. Ask again.
  }
  setTimeout(ask, 3000)
}
ask()

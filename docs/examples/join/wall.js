// The wall. It shows how many have joined, and loads the page again when the presenter opens, starts or ends a class.
const stage = document.querySelector('ubc-stage')

async function ask() {
  try {
    const answer = await fetch('/wall.json')
    if (answer.ok) {
      const { count, page } = await answer.json()
      if (page !== stage.dataset.page) return location.reload()
      const shown = stage.querySelector('.join-count strong')
      if (shown) shown.textContent = count
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  }
  setTimeout(ask, 3000)
}
ask()

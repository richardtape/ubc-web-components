// The script of an app. ubc-pick says what a person types, and this asks the server.
async function find(words, signal) {
  const response = await fetch(`/people/find?${new URLSearchParams({ words })}`, { signal })
  if (!response.ok) throw new Error(`The server answered ${response.status}`) // the element says that the search failed
  return response.json() // a list of { value, label, note }
}

document.addEventListener('ubc-pick-find', ({ target, detail }) => {
  if (target.name !== 'person') return // another ubc-pick of the page, which searches its own boxes
  detail.answer(find(detail.words, detail.signal)) // at once, before any `await`
})

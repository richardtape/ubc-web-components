// This example has no server. This stands in for `new EventSource('/results')`, and makes up its answers.
const rows = ['Examples', 'Practice', 'Discussion'].map((label) => ({ label, count: 0 }))
const order = [0, 1, 0, 2, 1, 0, 1, 2, 0, 1]

/** The connection that the page has now. */
export let results = new EventTarget()

const send = () => results.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(rows) }))

export function connect() {
  results = new EventTarget()
  setTimeout(send, 300)
  return results
}

let next = 0
const timer = setInterval(() => {
  rows[order[next % order.length]].count += 1
  next += 1
  send()
  if (next === 40) clearInterval(timer)
}, 900)

// This example has no server. This stands in for `new EventSource('/results')`, and makes up its answers.
export const results = new EventTarget()

const rows = ['Examples', 'Practice', 'Discussion'].map((label) => ({ label, count: 0 }))
const order = [0, 1, 0, 2, 1, 0, 1, 2, 0, 1]
const send = () => results.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(rows) }))

let next = 0
setTimeout(send)
const timer = setInterval(() => {
  rows[order[next % order.length]].count += 1
  next += 1
  send()
  if (next === 40) clearInterval(timer)
}, 900)

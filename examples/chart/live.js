// Shows new results as they arrive. Give the chart all of its rows each time: it moves only what changed.
const chart = document.querySelector('ubc-chart')
const count = document.querySelector('#count')
const pause = document.querySelector('#pause')

function show(rows) {
  const answers = rows.reduce((sum, row) => sum + row.count, 0)
  chart.rows = rows
  count.textContent = answers === 1 ? '1 answer so far' : `${answers} answers so far`
}

// This example makes up its answers. In your app they come from the server:
//   new EventSource('/results').onmessage = (event) => show(JSON.parse(event.data))
const rows = ['Water vapour', 'Carbon dioxide', 'Methane', 'Ozone', 'Nitrogen'].map((label) => ({ label, count: 0 }))
const order = [0, 1, 0, 2, 0, 1, 3, 0, 1, 0, 0, 2, 1, 0]
let next = 0

function answer() {
  if (pause.textContent === 'Continue') return
  rows[order[next % order.length]].count += 1
  next += 1
  show(rows)
  if (next === 60) clearInterval(timer)
}
const timer = setInterval(answer, 700)

// People can stop anything that moves by itself.
pause.addEventListener('click', () => {
  pause.textContent = pause.textContent === 'Pause' ? 'Continue' : 'Pause'
})

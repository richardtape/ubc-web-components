import { results } from './results.js' // in your app: const results = new EventSource('/results')

const chart = document.querySelector('ubc-chart')
const message = document.querySelector('ubc-message')
const pause = document.querySelector('#pause')
let latest = [] // all rows, as your server sent them last
let isPaused = false

results.addEventListener('message', (event) => {
  latest = JSON.parse(event.data)
  if (!isPaused) chart.rows = latest
  message.hidden = true
})

// The browser connects again by itself. A message that still shows is not read aloud again.
results.addEventListener('error', () => {
  message.hidden = false
})

pause.addEventListener('click', () => {
  isPaused = !isPaused
  pause.textContent = isPaused ? 'Continue' : 'Pause'
  if (!isPaused) chart.rows = latest
})

import { connect } from './results.js' // in your app: const connect = () => new EventSource('/results')

const chart = document.querySelector('ubc-chart')
const message = document.querySelector('ubc-message')
const pause = document.querySelector('#pause')
let latest = [] // all rows, as your server sent them last
let isPaused = false

function listen() {
  const results = connect()
  results.addEventListener('message', (event) => {
    latest = JSON.parse(event.data)
    if (!isPaused) chart.rows = latest
    message.hidden = true
  })
  results.addEventListener('error', () => {
    message.hidden = false // a message that still shows is not read aloud again
    // After a lost connection the browser connects again. After an error of the server it stops, so we do it.
    if (results.readyState === EventSource.CLOSED) setTimeout(listen, 5000)
  })
}
listen()

pause.addEventListener('click', () => {
  isPaused = !isPaused
  pause.textContent = isPaused ? 'Continue' : 'Pause'
  if (!isPaused) chart.rows = latest
})

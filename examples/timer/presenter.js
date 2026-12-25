// This page has no server, so this script does what a server does. In your app each form posts, the server changes
// the clock for the class, and the page comes back, or a script sets `time` to what the server answers.
const start = document.querySelector('#start')
const timer = document.querySelector('ubc-timer')
const pause = timer.querySelector('[value="pause"]')
/** In ms. `left` is set while the clock is paused, and `end` while it runs. */
let total, end, left
/** Another number for each start, so the timer does not say that time was added. */
let round = 0

const rest = () => left ?? Math.max(0, end - Date.now())

function show() {
  pause.textContent = left === undefined ? 'Pause' : 'Go on'
  pause.value = left === undefined ? 'pause' : 'go'
  total = Math.max(total, rest())
  timer.time = {
    now: new Date().toISOString(),
    ...(left === undefined ? { ends: new Date(end).toISOString() } : { left: left / 1000 }),
    total: total / 1000,
    round,
  }
}

start.addEventListener('submit', (event) => {
  event.preventDefault()
  total = start.elements.minutes.value * 60_000
  end = Date.now() + total
  left = undefined
  round++
  // Your server also gives `start.elements.finish.value` to the projector page, as the `finish` of its timer.
  start.hidden = true
  timer.hidden = false
  show()
  pause.focus()
})

timer.addEventListener('submit', (event) => {
  event.preventDefault()
  const action = event.submitter.value
  if (action === 'add') {
    if (left === undefined) end = Date.now() + rest() + 60_000
    else left += 60_000
  } else if (action === 'end') {
    end = Date.now()
    left = undefined
  } else if (action === 'go') {
    end = Date.now() + left
    left = undefined
  } else if (rest()) {
    left = rest()
  }
  show()
})

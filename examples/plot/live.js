// Shows new values as they arrive. Give the plot all of its data each time.
const plot = document.querySelector('ubc-plot')
const pause = document.querySelector('#pause')
const air = []
const pond = []

// This example makes up its values. In your app they come from the server:
//   new EventSource('/pond').onmessage = (event) => { plot.data = JSON.parse(event.data) }
function measure() {
  if (pause.textContent === 'Continue') return
  const minutes = air.length * 10
  const time = `2026-05-04 ${String(8 + Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  air.push([time, Math.round(90 + 60 * Math.sin(minutes / 150) + 6 * Math.sin(minutes)) / 10])
  // The sensor in the pond gave no value for a moment. The line has a gap there.
  pond.push([time, air.length === 9 ? null : Math.round(80 + 25 * Math.sin(minutes / 190)) / 10])
  plot.data = { series: [{ name: 'Air', points: air }, { name: 'Pond', points: pond }] }
  if (air.length === 24) clearInterval(timer)
}
const timer = setInterval(measure, 700)
measure()

// People can stop anything that moves by itself.
pause.addEventListener('click', () => {
  pause.textContent = pause.textContent === 'Pause' ? 'Continue' : 'Pause'
})

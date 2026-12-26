// Shows the answers of a class as they arrive. Give the plot all of its data each time, and it moves to the new values.
const plot = document.querySelector('ubc-plot')

// This example makes up its answers. In your app they come from the server:
//   new EventSource('/answers').onmessage = (event) => { plot.data = JSON.parse(event.data) }
const answers = [
  [4, 5.5, 6, 6.5, 7, 7, 7.5, 8, 8, 9.5],
  [5, 6, 6, 6.5, 7, 7, 7, 7.5, 8, 8, 8.5, 9],
  [4.5, 5.5, 6, 6.5, 6.5, 7, 7, 7.5, 7.5, 7.5, 8, 8, 8, 8.5, 9, 9],
]
const values = []

function more() {
  values.push(...answers.shift())
  plot.data = { series: [{ name: 'Hours of sleep', values }] }
  // It stops after a few seconds. A page that goes on needs a button that stops it.
  if (answers.length) setTimeout(more, 1500)
}
more()

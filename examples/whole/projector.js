const chart = document.querySelector('ubc-chart')
async function update() {
  // When a request fails, the chart keeps its last results, and the next request comes in two seconds.
  const answer = await fetch('results.json').catch(() => undefined)
  if (answer?.ok) chart.rows = await answer.json()
}
update()
setInterval(update, 2000)

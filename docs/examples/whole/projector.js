const chart = document.querySelector('ubc-chart')
async function update() {
  const answer = await fetch('results.json')
  if (answer.ok) chart.rows = await answer.json()
}
update()
setInterval(update, 2000)

const chart = document.querySelector('ubc-chart')
async function update() {
  // When a request fails, the chart keeps its last results, and the next request comes in two seconds.
  const rows = await fetch('results.json').then((r) => r.ok && r.json()).catch(() => {})
  if (rows) chart.rows = rows
}
update()
setInterval(update, 2000)

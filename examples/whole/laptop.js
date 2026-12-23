const table = document.querySelector('ubc-table')
table.columns = [
  { key: 'label', label: 'Answer', name: true },
  { key: 'count', label: 'People', number: true },
]
const rows = await fetch('results.json').then((r) => r.ok && r.json()).catch(() => {})
if (rows) table.rows = rows
else document.querySelector('ubc-message').hidden = false

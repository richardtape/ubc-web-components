const table = document.querySelector('ubc-table')
table.columns = [
  { key: 'label', label: 'Answer', name: true },
  { key: 'count', label: 'People', number: true },
]
table.rows = await (await fetch('results.json')).json()

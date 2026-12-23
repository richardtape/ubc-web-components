const table = document.querySelector('ubc-table')
table.columns = [
  { key: 'label', label: 'Answer', name: true },
  { key: 'count', label: 'People', number: true },
]
const answer = await fetch('results.json').catch(() => ({}))
if (answer.ok) table.rows = await answer.json()
else document.querySelector('ubc-message').hidden = false

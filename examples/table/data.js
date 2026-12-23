// The data can come from a request to your server. Set `rows` again each time it changes.
const table = document.querySelector('ubc-table')

table.columns = [
  { key: 'station', label: 'Station', name: true },
  { key: 'rain', label: 'Rain (mm)', number: true },
  { key: 'measured', label: 'Measured', sort: 'measuredDate' },
]
table.rows = [
  { id: 's1', station: 'Harbour', rain: 12, measured: 'January 9', measuredDate: '2027-01-09' },
  { id: 's2', station: 'Airport', rain: 8, measured: 'December 18', measuredDate: '2026-12-18' },
  { id: 's3', station: 'North ridge', rain: 31, measured: 'January 15', measuredDate: '2027-01-15' },
  { id: 's4', station: 'River mouth', rain: 0, measured: 'December 11', measuredDate: '2026-12-11' },
  { id: 's5', station: 'Campus roof', rain: 9.5, measured: 'January 9', measuredDate: '2027-01-09' },
]

let next = 0
document.querySelector('#measure').addEventListener('click', () => {
  const { id } = table.rows[next++ % table.rows.length]
  table.rows = table.rows.map((row) => (row.id === id ? { ...row, rain: row.rain + 1 } : row))
})

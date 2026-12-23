// The data can come from a request to your server. Set `rows` again each time it changes.
const table = document.querySelector('ubc-table')
let things = [
  { id: 'c1', thing: 'Carbon dioxide meter', room: 'Room 118', left: 2, due: 'January 9', dueDate: '2027-01-09' },
  { id: 'c2', thing: 'Infrared camera', room: 'Room 214', left: 0, due: 'December 18', dueDate: '2026-12-18' },
  { id: 'c3', thing: 'Soil thermometer', room: 'Room 118', left: 11, due: 'January 15', dueDate: '2027-01-15' },
  { id: 'c4', thing: 'Weather balloon', room: 'Room 305', left: 1, due: 'December 11', dueDate: '2026-12-11' },
  { id: 'c5', thing: 'Rain gauge', room: 'Room 305', left: 6, due: 'January 9', dueDate: '2027-01-09' },
]

table.columns = [
  { key: 'thing', label: 'Thing', name: true },
  { key: 'room', label: 'Place' },
  { key: 'due', label: 'Return by', sort: 'dueDate' },
  { key: 'left', label: 'Left to borrow', number: true },
]
table.rows = things

let next = 0
document.querySelector('#return').addEventListener('click', () => {
  const { id } = things[next++ % things.length]
  things = things.map((each) => (each.id === id ? { ...each, left: each.left + 1 } : each))
  table.rows = things
})

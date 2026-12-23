// A cell with an input has the order that its data-sort gives. So set it again when a person changes the mark.
document.querySelector('ubc-table').addEventListener('change', ({ target }) => {
  target.closest('td').dataset.sort = target.value
})

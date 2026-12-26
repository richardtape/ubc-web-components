// The dialog of an app, in place of the question of ubc-menu.
const make = (tag, words = '', set = {}) => Object.assign(document.createElement(tag), { textContent: words }, set)

const title = make('h2', '', { id: 'ask' })
const answers = make('form', '', { method: 'dialog' }) // each button closes the dialog, and its value is the answer
answers.append(make('button', 'Keep it', { value: 'no', className: 'quiet', autofocus: true }), make('button', 'Delete', { value: 'yes', className: 'danger' }))
const dialog = make('dialog')
dialog.setAttribute('aria-labelledby', title.id)
dialog.append(title, make('p', 'You cannot get it back.'), answers)
document.body.append(dialog)

let go
document.addEventListener('ubc-menu-ask', (event) => {
  if (event.detail.action !== 'delete') return // the menu asks about the others
  event.preventDefault() // the menu closes, and asks nothing
  go = event.detail.go
  title.textContent = `Delete “${event.detail.about}”?`
  dialog.returnValue = '' // Escape keeps the answer of the last time
  dialog.showModal()
})
// go() sends the action, with `asked=yes`.
dialog.addEventListener('close', () => { if (dialog.returnValue === 'yes') go() })

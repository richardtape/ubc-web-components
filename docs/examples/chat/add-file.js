// The tool of this app: a person adds files to the message. Each file is a line in slot="added", with a button that removes it.
// ubc-chat sends the fields of the form as text. So your app uploads a file when a person chooses it, and a hidden field takes its id with the message.
const [chat, box, list] = ['ubc-chat', '#message', '[slot="added"]'].map((part) => document.querySelector(part))
let count = 0
/** Your app gets this id from its server, after the upload. This example has no server, so it uploads nothing. */
const idOf = (_file) => `example-${++count}`

const input = document.createElement('input')
input.type = 'file'
input.multiple = true
document.querySelector('#add').addEventListener('click', () => input.click())
input.addEventListener('change', () => {
  for (const file of input.files) {
    const [line, name, remove, id] = ['li', 'span', 'button', 'input'].map((tag) => document.createElement(tag))
    name.textContent = file.name
    remove.type = 'button'
    remove.ariaLabel = remove.title = `Remove ${file.name}`
    remove.addEventListener('click', () => {
      const next = line.nextElementSibling ?? line.previousElementSibling
      line.remove()
      ;(next?.querySelector('button') ?? box).focus() // or the focus is nowhere
    })
    Object.assign(id, { type: 'hidden', name: 'file', value: idOf(file) })
    line.append(name, remove, id)
    list.append(line)
  }
  input.value = '' // so a person can choose the same file again
  box.focus()
})
/** The ids of the files of each question, by its words. When the network loses a question, your server does not have them. */
const sent = new Map()
// `true`: this comes before the listener that sends the request, also when that one is in an earlier script.
chat.addEventListener('ubc-send', ({ detail }) => {
  const { body } = detail.request
  if (detail.again) {
    body.delete('file') // a file in the box now is for the next question
    if (!body.has('again')) for (const id of sent.get(detail.text) ?? []) body.append('file', id)
    return
  }
  sent.set(detail.text, body.getAll('file'))
  // The box is empty when the message is on its way. When your app refuses the message, the words and the files stay.
  setTimeout(() => { if (!box.value) list.replaceChildren() })
}, true)

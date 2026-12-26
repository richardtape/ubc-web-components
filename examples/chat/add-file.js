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
// The message has its files by now, so the next one starts with none. With `again`, the server has the files of that message, and these are for the next one.
chat.addEventListener('ubc-send', ({ detail }) => { if (!detail.request.body.has('again')) list.replaceChildren() })

// The tool of this app: it asks for a file, and says which one the person chose. ubc-chat sends only the text and the fields of the form.
// So your app sends the file itself. This example has no server, and it says so.
const said = document.createElement('p')
said.slot = 'below'
said.role = 'status'
document.querySelector('ubc-writing').append(said)
const input = document.createElement('input')
input.type = 'file'
input.addEventListener('change', () => {
  const [file] = input.files // none, when the person takes the choice back
  said.textContent = file ? `You chose ${file.name}. This example does not send it.` : ''
})
document.querySelector('#add').addEventListener('click', () => input.click())

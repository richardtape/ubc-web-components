// Text that arrives later, such as the answer of a tutor. The browser draws it.
await customElements.whenDefined('ubc-molecule')
const answer = document.querySelector('#answer')

answer.addEventListener('ubc-drawn', (event) => {
  if (!event.detail.ok) console.warn(event.detail.message)
})

const molecule = document.createElement('ubc-molecule')
molecule.setAttribute('name', 'Acetic acid')
molecule.source = 'CC(=O)O'
answer.append(molecule)

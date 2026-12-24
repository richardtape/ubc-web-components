// Text that arrives later, such as the answer of a tutor. The browser draws it.
await customElements.whenDefined('ubc-formula')
const answer = document.querySelector('#answer')

answer.addEventListener('ubc-drawn', (event) => {
  if (!event.detail.ok) console.warn(event.detail.message)
})

const equation = document.createElement('ubc-formula')
equation.setAttribute('block', '')
equation.source = String.raw`E = mc^2 \tag{1}`
answer.append(equation)

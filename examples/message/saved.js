// Setting the words again shows the message again, also when they are the same words.
document.querySelector('form').addEventListener('submit', (event) => {
  event.preventDefault()
  document.querySelector('ubc-message').textContent = 'We saved your question.'
})

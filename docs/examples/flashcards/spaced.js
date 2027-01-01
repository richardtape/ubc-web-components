// Spaced review: a person says how well they knew a card, the server saves it, and the app chooses the next card.
const deck = document.querySelector('ubc-flashcards')
const buttons = deck.querySelectorAll('[data-choices] button')
const said = document.getElementById('said')

/** The schedule: a card comes back after this many other cards. "good" and "easy" are not here, so the card is done for today. */
const backAfter = { again: 2, hard: 4 }
/** The cards that are left today, in their order. */
let left = [...deck.querySelectorAll('li[data-card]')].map((card) => card.dataset.card)

/** Your app sends the choice to its server here, and throws when the server did not save it. The server decides on which day the
 * card comes again. This example only waits. */
const save = (id, value) => new Promise((done) => setTimeout(done, 400))

deck.addEventListener('ubc-choose', async (event) => {
  event.preventDefault() // the answer stays until the choice is saved
  const { id, value } = event.detail
  said.textContent = 'Saving…'
  for (const button of buttons) button.disabled = true // so nobody chooses two times
  const isSaved = await save(id, value).then(() => true, () => false)
  for (const button of buttons) button.disabled = false
  if (!isSaved) {
    said.textContent = 'We could not save that. Choose again.'
    return
  }

  left = left.filter((each) => each !== id)
  if (value in backAfter) left.splice(backAfter[value], 0, id)
  deck.querySelector(`[data-card="${id}"]`).dataset.choice = value
  said.textContent = `Left today: ${left.length}`
  if (!left.length) finish()
  else if (deck.current === id) deck.current = left[0] // a person who pressed Next meanwhile stays there
})

/** No card is left. A heading takes the place of the deck, and the focus goes there. */
function finish() {
  const heading = document.createElement('h2')
  heading.textContent = 'You are done for today'
  heading.tabIndex = -1
  deck.replaceWith(heading)
  heading.focus()
}

// A press for more time loads the page again. This brings the person back to where they were, and to the button.
const key = 'quiz-place'
addEventListener('submit', ({ submitter }) => {
  if (submitter?.matches('[data-ubc-more]')) sessionStorage.setItem(key, scrollY)
})
const place = sessionStorage.getItem(key)
if (place !== null) {
  sessionStorage.removeItem(key)
  document.querySelector('[data-ubc-more]')?.focus({ preventScroll: true })
  scrollTo({ top: Number(place), behavior: 'instant' })
}

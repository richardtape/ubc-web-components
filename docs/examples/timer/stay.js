// A press for more time loads the page again. This brings the person back to where they were, and to the button.
// When the server gave no time, the page says why at its top, in a part with data-why. Then the person stays there.
const key = 'quiz-place'
addEventListener('submit', ({ submitter }) => {
  if (submitter?.matches('[data-ubc-more]')) sessionStorage.setItem(key, scrollY)
})
const place = sessionStorage.getItem(key)
if (place !== null) {
  sessionStorage.removeItem(key)
  // The elements draw in the next frame, such as the header of ubc-app. Until then the page has another height.
  if (!document.querySelector('[data-why]')) requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelector('[data-ubc-more]')?.focus({ preventScroll: true })
    scrollTo({ top: Number(place), behavior: 'instant' })
  }))
}

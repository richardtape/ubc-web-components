const form = document.querySelector('form')
const now = document.querySelector('#now')
const root = document.documentElement
const address = new URL(location.href)
/** The page that each frame shows now, when it is not its first one. */
const shown = new Map()
/** While the first pages load, another page in a frame makes the browser lay out this page too early. */
const loaded = new Promise((done) => (document.readyState === 'complete' ? done() : addEventListener('load', done, { once: true })))

/** Shows the theme and the colours that the form has now. */
function show() {
  const { theme, scheme } = Object.fromEntries(new FormData(form))
  const name = form.querySelector('[name="theme"]:checked').closest('label').textContent.trim()
  root.style.colorScheme = scheme

  const go = (frame, path) => {
    if ((shown.get(frame) ?? frame.getAttribute('src')) === path) return
    shown.set(frame, path)
    loaded.then(() => {
      // This does not add a step to the history, so Back leaves the page.
      if (shown.get(frame) === path) frame.contentWindow.location.replace(new URL(path, location.href))
    })
  }
  for (const link of document.querySelectorAll('[data-page]')) {
    const path = `${theme}/${link.dataset.page}.html?scheme=${scheme}${'menu' in link.dataset ? '&menu=open' : ''}`
    link.href = path
    go(link.closest('div').querySelector('iframe'), path)
  }
  for (const input of form.elements.theme) go(input.closest('label').querySelector('iframe'), `${input.value}/projector.html?scheme=${scheme}`)

  now.textContent = `The pages below show ${name}, ${scheme}.`
  address.search = new URLSearchParams({ theme, scheme })
  history.replaceState(null, '', address)
}

const { theme, scheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' } = Object.fromEntries(address.searchParams)
for (const [name, value] of [['theme', theme], ['scheme', scheme]])
  for (const input of form.elements[name]) if (input.value === value) input.checked = true
form.hidden = false
form.addEventListener('change', show)
show()

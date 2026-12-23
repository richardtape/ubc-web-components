// The Copy buttons, and the size of each example. The documentation is readable without this file.

for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false
  const status = Object.assign(document.createElement('span'), { role: 'status' })
  button.before(status)
  button.addEventListener('click', async () => {
    const code = document.getElementById(button.dataset.copy)
    status.textContent = ''
    try {
      await navigator.clipboard.writeText(`${code.textContent}\n`)
      status.textContent = 'Copied'
      setTimeout(() => { status.textContent = '' }, 4000)
    } catch {
      getSelection().selectAllChildren(code) // the browser does not let a script copy here
      status.textContent = 'The code is selected. Copy it with the keyboard.'
    }
  })
}

const examples = new URL('examples/', location.href).href

/** An example has no server. So a form goes to its next page, and a link to a page that is not here does nothing. */
function stayHere(page) {
  page.addEventListener('submit', (event) => {
    if (event.defaultPrevented) return
    event.preventDefault()
    const next = new URL(event.target.getAttribute('action') ?? '', page.location.href).href
    if (next.startsWith(examples)) page.location.assign(next)
    else if (page.location.href.includes('/whole/')) page.location.assign('sent.html')
  })
  page.addEventListener('click', (event) => {
    const link = event.composedPath().find((each) => each.localName === 'a' && each.href)
    if (link && !link.href.startsWith(examples)) event.preventDefault()
  })
}

for (const frame of document.querySelectorAll('.live iframe')) {
  const box = frame.parentElement
  const isLarge = box.matches('.stage, .laptop')
  const fit = () => {
    if (isLarge) {
      // A button of 44 px is 24 px or more in the small picture. With less room, the page shows as on a phone.
      const isSmall = box.clientWidth >= 700
      box.classList.toggle('is-small', isSmall)
      if (isSmall) box.style.setProperty('--scale', box.clientWidth / 1280)
    }
    const page = frame.contentDocument
    if (page?.readyState !== 'complete') return // its stylesheets are not here yet
    const { body } = page
    if (body && !box.classList.contains('is-small')) frame.style.blockSize = `${Math.min(900, Math.ceil(body.getBoundingClientRect().height))}px`
    else frame.style.blockSize = ''
  }
  const later = () => requestAnimationFrame(fit) // not in the report itself, because this changes the size again
  const start = () => {
    const page = frame.contentDocument
    if (!page?.body || page.location.href === 'about:blank') return
    stayHere(page)
    new ResizeObserver(later).observe(page.body)
    fit()
  }
  new ResizeObserver(later).observe(box)
  frame.addEventListener('load', start)
  if (frame.contentDocument?.readyState === 'complete') start()
}

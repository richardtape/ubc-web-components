// The search at the side, old links to a part of a page, the Copy buttons, and the size of each example.
// The documentation is readable without this file.

const side = document.querySelector('.side')
const search = side.querySelector('.find')
const box = search.querySelector('input')
const found = search.querySelector('[role="status"]')
/** On a phone, this button opens and folds the list. It says to a screen reader which of the two it is. */
const all = search.querySelector('button')
/** Each page in the list. The three pages of an element are inside its line, and stay with it. */
const lines = [...side.querySelectorAll('nav > ul > li')]
const wordsOf = (line) => `${line.firstElementChild.textContent} ${line.firstElementChild.dataset.find ?? ''}`.toLowerCase()

function find() {
  const words = box.value.toLowerCase().split(/\s+/).filter(Boolean)
  for (const line of lines) line.hidden = !words.every((word) => wordsOf(line).includes(word))
  for (const title of side.querySelectorAll('nav h2')) title.hidden = [...title.nextElementSibling.children].every((line) => line.hidden)
  const count = lines.filter((line) => !line.hidden).length
  found.textContent = !words.length ? '' : count ? `${count} of ${lines.length} pages` : 'No page has that word. Try a shorter one.'
}
function open() {
  side.classList.add('is-open')
  all.setAttribute('aria-expanded', 'true')
}
/** On a phone the list is folded. Then only this page shows in it, so the word goes too. */
function fold() {
  side.classList.remove('is-open')
  all.setAttribute('aria-expanded', 'false')
  if (!matchMedia('(width < 56rem)').matches || !box.value) return
  box.value = ''
  find()
}

search.hidden = false
side.classList.add('folds')
box.addEventListener('focus', open)
box.addEventListener('input', () => { open(); find() })
box.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') fold()
  const first = lines.find((line) => !line.hidden)
  if (event.key === 'Enter' && box.value.trim() && first) location.assign(first.firstElementChild.href)
})
all.addEventListener('click', () => (side.classList.contains('is-open') ? fold() : open()))
// Not when the focus leaves: Safari gives a link no focus at a press, so the list would fold under the finger.
document.addEventListener('pointerdown', (event) => { if (!side.contains(event.target)) fold() })
document.querySelector('main').addEventListener('focusin', fold)
find() // a browser can keep the word after Back

// The list is long. So it starts where this page is, and not at its top.
const here = side.querySelector('nav [aria-current], nav .here')
if (here && side.scrollHeight > side.clientHeight) side.scrollTop = here.offsetTop - side.clientHeight / 2

/** An old link to a part that is on another page of this element now. The list at the side knows where each part is. */
function follow() {
  const id = decodeURIComponent(location.hash.slice(1))
  if (!id || document.getElementById(id)) return
  const link = [...side.querySelectorAll('.parts a[data-ids]')].find((each) => each.dataset.ids.split(' ').includes(id))
  if (link) location.replace(`${link.href}#${id}`)
}
addEventListener('hashchange', follow)
follow()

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

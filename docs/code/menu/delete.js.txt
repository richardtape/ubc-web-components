// The script of an app. After a yes, it deletes with no new page: the row goes, the page says so, and the focus goes to the next row.
// The element does not do this, because only the app knows what happened.
const message = document.getElementById('said')

function say(kind, words) {
  message.kind = kind
  message.textContent = words
  message.hidden = false
}

/** The nearest row that a person can see: the next one, or else the one before. */
function besides(row) {
  const rows = [...row.parentElement.children]
  const at = rows.indexOf(row)
  return [...rows.slice(at + 1), ...rows.slice(0, at).reverse()].find((each) => each.checkVisibility() && each.querySelector('a, button'))
}

document.addEventListener('submit', async (event) => {
  const form = event.target
  const row = form.closest('tr')
  const fields = new FormData(form, event.submitter)
  // Without `asked=yes` nobody has said yes, as when the script of ubc-menu did not load. Then the form goes to the server, and its page asks.
  if (!row || fields.get('action') !== 'delete' || fields.get('asked') !== 'yes') return
  event.preventDefault()
  if (form.ariaBusy) return // it is on its way
  form.ariaBusy = 'true'

  const name = row.querySelector('th').textContent.trim()
  // `form.action` would be the button with the name "action", and not the address.
  // Only 204 says that it is deleted. A sign-in page, for example, comes with 200.
  const answer = await fetch(form.getAttribute('action'), { method: 'POST', headers: { accept: 'application/json' }, body: new URLSearchParams(fields) }).catch(() => undefined)
  form.ariaBusy = null
  if (answer?.status !== 204) return say('failed', `We could not delete “${name}”. Load the page again, and try once more.`)

  const table = row.closest('ubc-table') ?? row.closest('table')
  const next = besides(row)
  // A person who went to another part of the page stays there.
  const isHere = row.contains(document.activeElement) || document.activeElement === document.body
  row.remove()
  say('saved', `“${name}” is deleted.`)
  let place = next?.querySelector('a, button') ?? document.querySelector('h1')
  if (!table.querySelector('tbody tr')) {
    place = document.createElement('p')
    place.textContent = 'You have no files.'
    table.replaceWith(place)
  }
  if (!isHere) return
  if (!place.matches('a, button')) place.tabIndex = -1 // so that a script can give it the focus
  place.focus()
})

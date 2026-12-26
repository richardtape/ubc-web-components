// The script of an app. It sends a new note with no new page. Then it shows the list of notes that the server gives back.
const notes = document.querySelector('ubc-notes')
const form = notes.querySelector('form[slot="write"]') // a menu in a note has a form too
const save = form.querySelector('button:not([type="button"])')
const sending = document.getElementById('sending')
const saved = document.getElementById('saved')
const newer = document.getElementById('newer')
const failed = document.getElementById('failed')
const read = () => new URLSearchParams(new FormData(form)).toString()

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (save.ariaDisabled) return // it is on its way
  save.ariaDisabled = 'true'
  sending.textContent = 'Saving your note…'
  saved.hidden = newer.hidden = failed.hidden = true
  const sent = read()
  let list
  try {
    const answer = await fetch(form.getAttribute('action'), { method: 'POST', headers: { accept: 'application/json' }, body: new URLSearchParams(sent) })
    // Only 201 says that it is saved. A sign-in page, for example, comes with 200.
    if (answer.status === 201) list = await answer.json()
  } catch {
    // The connection broke. There is no list, so the person learns that it failed.
  }
  save.ariaDisabled = null
  sending.textContent = ''
  if (!list) {
    failed.hidden = false
    return
  }
  // A person can write more, or begin another note, while this one is on its way. Those words must stay.
  const isSame = read() === sent
  notes.notes = list // all the notes that this person may see
  if (isSame) form.reset() // the form closes, and its words go
  saved.hidden = !isSame
  newer.hidden = isSame
})

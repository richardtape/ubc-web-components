// The script of an app. It sends a new note with no new page. Then it shows the list of notes that the server gives back.
const notes = document.querySelector('ubc-notes')
const form = notes.querySelector('form[slot="write"]') // a menu in a note has a form too
const saved = document.getElementById('saved')
const failed = document.getElementById('failed')

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (form.ariaBusy) return // it is on its way
  form.ariaBusy = 'true'
  failed.hidden = true
  let list
  try {
    const answer = await fetch(form.getAttribute('action'), { method: 'POST', headers: { accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) })
    // Only 201 says that it is saved. A sign-in page, for example, comes with 200.
    if (answer.status === 201) list = await answer.json()
  } catch {
    // The connection broke. There is no list, so the person learns that it failed.
  }
  form.ariaBusy = null
  if (!list) {
    failed.hidden = false
    return
  }
  notes.notes = list // all the notes that this person may see
  form.reset() // the form closes, and its words go
  saved.hidden = false
})

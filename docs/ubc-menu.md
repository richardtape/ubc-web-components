# Actions menu `ubc-menu`

A button that opens a short list of actions about one thing, such as a file, a post or a booking. It asks before it deletes.

Each action is an ordinary link, or an ordinary button of a form. So the list opens and each action works without the script too.

## When not to use it

- For the menu of the page, use [ubc-app](ubc-app.md).
- For a choice with a tick, such as the order of a list, use an ordinary `<select>`.
- For one or two actions that have room, show the buttons. A menu hides them, and each use needs one more press.

It has no menu inside a menu, and no actions for several rows at once.

## The smallest example

### The actions of one file

[Example: The actions of one file](examples/menu/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>One file, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Ice core data</h1>
    <p>Students see this file in week 3.</p>
    <form method="post" action="/files/f2">
      <ubc-menu about="Ice core data">
        <details>
          <summary>Actions</summary>
          <ul>
            <li><a href="/files/f2/rename">Rename</a></li>
            <li><button name="action" value="copy">Copy the link</button></li>
            <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
          </ul>
        </details>
      </ubc-menu>
    </form>
  </ubc-app>
</body>
</html>
```

- Write the form, the `<details>` and the list yourself.
- `about` is the name of the thing. A screen reader then says “Actions for Ice core data”. Without a name, all menus sound the same, and the console says so.
- Put each link or button in its own `<li>`. The script hides other words and fields in `<details>`. A hidden field still goes with the form.
- Give each thing a form of its own, with its own address.
- Escape the words of people in the HTML that your server writes, also in `about` and `data-asks`. [The server of the whole app](app.md#escape) shows how.

The examples on this page have no server. In the tables, *Delete* acts as if a server had deleted the file. The other actions lead to no page.

## Choose a layout

Write `layout` on `ubc-menu`. All other HTML stays the same, so you can change your mind with one word.

- `layout="sheet"` is the default. On a phone, a panel comes from the bottom, with the name of the thing on top. On a laptop, the panel is beside the button. Use it for most pages, for long names, and for rows that look alike.
- `layout="card"` is a small list beside the button, on every screen. Use it for quick, repeated work in a table on a laptop.
- `layout="strip"` opens the actions in the page, below the row or the thing. Use it when the menu must cover nothing. The rest of the page moves down.

### Sheet, in a table

[Example: Sheet, in a table](examples/menu/table.html)

table.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Files, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="delete.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Files of week 3</h1>
    <p>Students see these files.</p>
    <ubc-message id="said" hidden></ubc-message>

    <ubc-table sortable filter>
      <table>
        <thead>
          <tr><th scope="col">File</th><th scope="col">Added</th><th scope="col">Actions</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Climate feedbacks, chapter 7</th>
            <td data-sort="2027-01-11">January 11</td>
            <td>
              <a href="/files/f1" aria-label="Open Climate feedbacks, chapter 7">Open</a>
              <form method="post" action="/files/f1">
                <ubc-menu about="Climate feedbacks, chapter 7">
                  <details>
                    <summary aria-label="Actions for Climate feedbacks, chapter 7">Actions</summary>
                    <ul>
                      <li><a href="/files/f1/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f1/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Climate feedbacks, chapter 7”?" data-note="34 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Ice core data</th>
            <td data-sort="2027-01-12">January 12</td>
            <td>
              <a href="/files/f2" aria-label="Open Ice core data">Open</a>
              <form method="post" action="/files/f2">
                <ubc-menu about="Ice core data">
                  <details>
                    <summary aria-label="Actions for Ice core data">Actions</summary>
                    <ul>
                      <li><a href="/files/f2/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f2/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Lecture 5 slides</th>
            <td data-sort="2027-01-14">January 14</td>
            <td>
              <a href="/files/f3" aria-label="Open Lecture 5 slides">Open</a>
              <form method="post" action="/files/f3">
                <ubc-menu about="Lecture 5 slides">
                  <details>
                    <summary aria-label="Actions for Lecture 5 slides">Actions</summary>
                    <ul>
                      <li><a href="/files/f3/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f3/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Lecture 5 slides”?" data-note="48 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Questions for the seminar on water vapour, clouds and the energy balance of the Earth</th>
            <td data-sort="2027-01-15">January 15</td>
            <td>
              <a href="/files/f4" aria-label="Open Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Open</a>
              <form method="post" action="/files/f4">
                <ubc-menu about="Questions for the seminar on water vapour, clouds and the energy balance of the Earth">
                  <details>
                    <summary aria-label="Actions for Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Actions</summary>
                    <ul>
                      <li><a href="/files/f4/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f4/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Questions for the seminar on water vapour, clouds and the energy balance of the Earth”?" data-note="Nobody has opened it yet." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Map of field sites</th>
            <td data-sort="2027-01-18">January 18</td>
            <td>
              <a href="/files/f5" aria-label="Open Map of field sites">Open</a>
              <form method="post" action="/files/f5">
                <ubc-menu about="Map of field sites">
                  <details>
                    <summary aria-label="Actions for Map of field sites">Actions</summary>
                    <ul>
                      <li><a href="/files/f5/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f5/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Map of field sites”?" data-note="9 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
        </tbody>
      </table>
    </ubc-table>
  </ubc-app>
</body>
</html>
```

delete.js:

```js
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
```

### Card, in a table

[Example: Card, in a table](examples/menu/card.html)

card.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Files, with a small list, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="delete.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Files of week 3</h1>
    <p>The actions open beside their button.</p>
    <ubc-message id="said" hidden></ubc-message>

    <ubc-table sortable filter>
      <table>
        <thead>
          <tr><th scope="col">File</th><th scope="col">Added</th><th scope="col">Actions</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Climate feedbacks, chapter 7</th>
            <td data-sort="2027-01-11">January 11</td>
            <td>
              <a href="/files/f1" aria-label="Open Climate feedbacks, chapter 7">Open</a>
              <form method="post" action="/files/f1">
                <ubc-menu about="Climate feedbacks, chapter 7" layout="card">
                  <details>
                    <summary aria-label="Actions for Climate feedbacks, chapter 7">Actions</summary>
                    <ul>
                      <li><a href="/files/f1/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f1/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Climate feedbacks, chapter 7”?" data-note="34 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Ice core data</th>
            <td data-sort="2027-01-12">January 12</td>
            <td>
              <a href="/files/f2" aria-label="Open Ice core data">Open</a>
              <form method="post" action="/files/f2">
                <ubc-menu about="Ice core data" layout="card">
                  <details>
                    <summary aria-label="Actions for Ice core data">Actions</summary>
                    <ul>
                      <li><a href="/files/f2/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f2/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Lecture 5 slides</th>
            <td data-sort="2027-01-14">January 14</td>
            <td>
              <a href="/files/f3" aria-label="Open Lecture 5 slides">Open</a>
              <form method="post" action="/files/f3">
                <ubc-menu about="Lecture 5 slides" layout="card">
                  <details>
                    <summary aria-label="Actions for Lecture 5 slides">Actions</summary>
                    <ul>
                      <li><a href="/files/f3/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f3/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Lecture 5 slides”?" data-note="48 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Questions for the seminar on water vapour, clouds and the energy balance of the Earth</th>
            <td data-sort="2027-01-15">January 15</td>
            <td>
              <a href="/files/f4" aria-label="Open Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Open</a>
              <form method="post" action="/files/f4">
                <ubc-menu about="Questions for the seminar on water vapour, clouds and the energy balance of the Earth" layout="card">
                  <details>
                    <summary aria-label="Actions for Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Actions</summary>
                    <ul>
                      <li><a href="/files/f4/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f4/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Questions for the seminar on water vapour, clouds and the energy balance of the Earth”?" data-note="Nobody has opened it yet." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Map of field sites</th>
            <td data-sort="2027-01-18">January 18</td>
            <td>
              <a href="/files/f5" aria-label="Open Map of field sites">Open</a>
              <form method="post" action="/files/f5">
                <ubc-menu about="Map of field sites" layout="card">
                  <details>
                    <summary aria-label="Actions for Map of field sites">Actions</summary>
                    <ul>
                      <li><a href="/files/f5/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f5/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Map of field sites”?" data-note="9 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
        </tbody>
      </table>
    </ubc-table>
  </ubc-app>
</body>
</html>
```

delete.js:

```js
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
```

### Strip, in a table

[Example: Strip, in a table](examples/menu/strip.html)

strip.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Files, with actions in the page, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="delete.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Files of week 3</h1>
    <p>The actions open below their row, and cover nothing.</p>
    <ubc-message id="said" hidden></ubc-message>

    <ubc-table sortable filter>
      <table>
        <thead>
          <tr><th scope="col">File</th><th scope="col">Added</th><th scope="col">Actions</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Climate feedbacks, chapter 7</th>
            <td data-sort="2027-01-11">January 11</td>
            <td>
              <a href="/files/f1" aria-label="Open Climate feedbacks, chapter 7">Open</a>
              <form method="post" action="/files/f1">
                <ubc-menu about="Climate feedbacks, chapter 7" layout="strip">
                  <details>
                    <summary aria-label="Actions for Climate feedbacks, chapter 7">Actions</summary>
                    <ul>
                      <li><a href="/files/f1/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f1/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Climate feedbacks, chapter 7”?" data-note="34 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Ice core data</th>
            <td data-sort="2027-01-12">January 12</td>
            <td>
              <a href="/files/f2" aria-label="Open Ice core data">Open</a>
              <form method="post" action="/files/f2">
                <ubc-menu about="Ice core data" layout="strip">
                  <details>
                    <summary aria-label="Actions for Ice core data">Actions</summary>
                    <ul>
                      <li><a href="/files/f2/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f2/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Lecture 5 slides</th>
            <td data-sort="2027-01-14">January 14</td>
            <td>
              <a href="/files/f3" aria-label="Open Lecture 5 slides">Open</a>
              <form method="post" action="/files/f3">
                <ubc-menu about="Lecture 5 slides" layout="strip">
                  <details>
                    <summary aria-label="Actions for Lecture 5 slides">Actions</summary>
                    <ul>
                      <li><a href="/files/f3/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f3/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Lecture 5 slides”?" data-note="48 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Questions for the seminar on water vapour, clouds and the energy balance of the Earth</th>
            <td data-sort="2027-01-15">January 15</td>
            <td>
              <a href="/files/f4" aria-label="Open Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Open</a>
              <form method="post" action="/files/f4">
                <ubc-menu about="Questions for the seminar on water vapour, clouds and the energy balance of the Earth" layout="strip">
                  <details>
                    <summary aria-label="Actions for Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Actions</summary>
                    <ul>
                      <li><a href="/files/f4/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f4/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Questions for the seminar on water vapour, clouds and the energy balance of the Earth”?" data-note="Nobody has opened it yet." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Map of field sites</th>
            <td data-sort="2027-01-18">January 18</td>
            <td>
              <a href="/files/f5" aria-label="Open Map of field sites">Open</a>
              <form method="post" action="/files/f5">
                <ubc-menu about="Map of field sites" layout="strip">
                  <details>
                    <summary aria-label="Actions for Map of field sites">Actions</summary>
                    <ul>
                      <li><a href="/files/f5/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f5/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Map of field sites”?" data-note="9 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
        </tbody>
      </table>
    </ubc-table>
  </ubc-app>
</body>
</html>
```

delete.js:

```js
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
```

### One post

[Example: One post](examples/menu/post.html)

post.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A post, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Discussion of water vapour</h1>
    <article>
      <h2>Ada Lee</h2>
      <p>Today, 10:42 am</p>
      <p>I do not see why water vapour is a feedback and not a cause. It is the strongest greenhouse gas. So why does carbon dioxide come first?</p>
      <form method="post" action="/posts/p1">
        <ubc-menu about="Post by Ada Lee">
          <details>
            <summary>Actions</summary>
            <ul>
              <li><a href="/posts/p1/edit">Edit</a></li>
              <li><button name="action" value="copy">Copy the link</button></li>
              <li><button name="action" value="delete" data-asks="Delete your post?" data-note="Its 2 replies stay." data-yes="Delete" data-no="Keep it">Delete</button></li>
            </ul>
          </details>
        </ubc-menu>
      </form>
    </article>
    <h2>2 replies</h2>
    <ul>
      <li><strong>Mei Tanaka:</strong> Warm air holds more water. So the water follows the warming.</li>
      <li><strong>Sam Okafor:</strong> And rain takes water out in days. Carbon dioxide stays for centuries.</li>
    </ul>
  </ubc-app>
</body>
</html>
```

### The most used action

An action that people use all the time can stand outside, before the menu. Then it needs one press. Give it a name with the thing in it:

```html
<a href="/files/f1" aria-label="Open Climate feedbacks, chapter 7">Open</a>
```

### Three dots

With `button="dots"`, the button shows three dots in place of the word. A screen reader still says the word. People find a word faster, so use dots only when there is little room.

### Three dots

[Example: Three dots](examples/menu/dots.html)

dots.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Files, with three dots, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="delete.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Files of week 3</h1>
    <p>The three dots open the actions of a file.</p>
    <ubc-message id="said" hidden></ubc-message>

    <ubc-table sortable filter>
      <table>
        <thead>
          <tr><th scope="col">File</th><th scope="col">Added</th><th scope="col">Actions</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Climate feedbacks, chapter 7</th>
            <td data-sort="2027-01-11">January 11</td>
            <td>
              <a href="/files/f1" aria-label="Open Climate feedbacks, chapter 7">Open</a>
              <form method="post" action="/files/f1">
                <ubc-menu about="Climate feedbacks, chapter 7" button="dots">
                  <details>
                    <summary aria-label="Actions for Climate feedbacks, chapter 7">Actions</summary>
                    <ul>
                      <li><a href="/files/f1/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f1/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Climate feedbacks, chapter 7”?" data-note="34 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Ice core data</th>
            <td data-sort="2027-01-12">January 12</td>
            <td>
              <a href="/files/f2" aria-label="Open Ice core data">Open</a>
              <form method="post" action="/files/f2">
                <ubc-menu about="Ice core data" button="dots">
                  <details>
                    <summary aria-label="Actions for Ice core data">Actions</summary>
                    <ul>
                      <li><a href="/files/f2/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f2/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Lecture 5 slides</th>
            <td data-sort="2027-01-14">January 14</td>
            <td>
              <a href="/files/f3" aria-label="Open Lecture 5 slides">Open</a>
              <form method="post" action="/files/f3">
                <ubc-menu about="Lecture 5 slides" button="dots">
                  <details>
                    <summary aria-label="Actions for Lecture 5 slides">Actions</summary>
                    <ul>
                      <li><a href="/files/f3/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f3/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Lecture 5 slides”?" data-note="48 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Questions for the seminar on water vapour, clouds and the energy balance of the Earth</th>
            <td data-sort="2027-01-15">January 15</td>
            <td>
              <a href="/files/f4" aria-label="Open Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Open</a>
              <form method="post" action="/files/f4">
                <ubc-menu about="Questions for the seminar on water vapour, clouds and the energy balance of the Earth" button="dots">
                  <details>
                    <summary aria-label="Actions for Questions for the seminar on water vapour, clouds and the energy balance of the Earth">Actions</summary>
                    <ul>
                      <li><a href="/files/f4/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f4/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Questions for the seminar on water vapour, clouds and the energy balance of the Earth”?" data-note="Nobody has opened it yet." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
          <tr>
            <th scope="row">Map of field sites</th>
            <td data-sort="2027-01-18">January 18</td>
            <td>
              <a href="/files/f5" aria-label="Open Map of field sites">Open</a>
              <form method="post" action="/files/f5">
                <ubc-menu about="Map of field sites" button="dots">
                  <details>
                    <summary aria-label="Actions for Map of field sites">Actions</summary>
                    <ul>
                      <li><a href="/files/f5/rename">Rename</a></li>
                      <li><button name="action" value="copy">Copy the link</button></li>
                      <li><a href="/files/f5/replace">Replace the file</a></li>
                      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
                      <li><button name="action" value="delete" data-asks="Delete “Map of field sites”?" data-note="9 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
                    </ul>
                  </details>
                </ubc-menu>
              </form>
            </td>
          </tr>
        </tbody>
      </table>
    </ubc-table>
  </ubc-app>
</body>
</html>
```

delete.js:

```js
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
```

## Change the words

You can change every word:

- **The button:** write the word in `<summary>`, such as *Manage*. An empty `<summary>` gives “Actions”.
- **Its name for a screen reader:** the element adds “for” and `about` to the word. In another language, write the whole name in `aria-label` on `<summary>`. Start it with the word on the button.
- **The Close button of `sheet`:** `close="Fermer"`.
- **When the menu asks again:** `again="Quelque chose a changé. Vérifiez avant de répondre."`. [It asks again](#again) when something changes under the question. Without this setting, it says “Something changed. Look again before you answer.”
- **The question:** `data-asks` on the button of the action.
- **What a person must know before the answer:** `data-note`, such as “21 students have opened it.”
- **The two answers:** `data-yes` and `data-no`. Without them, they are the words of the action, and “Keep it”.

### Another word on the button

[Example: Another word on the button](examples/menu/booking.html)

booking.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your office hour, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Your office hour</h1>
    <p><strong>Office hour with Dr. Osei</strong></p>
    <p>Thursday at 2:20 pm</p>
    <p>Room 2.14</p>
    <form method="post" action="/bookings/b1">
      <ubc-menu about="Office hour with Dr. Osei">
        <details>
          <summary>Manage</summary>
          <ul>
            <li><a href="/times">Choose another time</a></li>
            <li><a href="/bookings/b1/calendar">Add to my calendar</a></li>
            <li><button name="action" value="cancel" data-asks="Cancel your booking?" data-note="Another student can take the time at once." data-yes="Cancel the booking" data-no="Keep it">Cancel the booking</button></li>
          </ul>
        </details>
      </ubc-menu>
    </form>
  </ubc-app>
</body>
</html>
```

### A page in French

[Example: A page in French](examples/menu/french.html)

french.html:

```html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Un fichier, Science du climat 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Science du climat 201">
    <h1>Données des carottes de glace</h1>
    <p>Les étudiants voient ce fichier en semaine 3.</p>
    <form method="post" action="/files/f2">
      <ubc-menu about="Données des carottes de glace" close="Fermer">
        <details>
          <summary aria-label="Gérer Données des carottes de glace">Gérer</summary>
          <ul>
            <li><a href="/files/f2/rename">Renommer</a></li>
            <li><button name="action" value="copy">Copier le lien</button></li>
            <li><button name="action" value="move" disabled>Déplacer en semaine 4</button> <small>La semaine 4 est fermée.</small></li>
            <li><button name="action" value="delete" data-asks="Supprimer « Données des carottes de glace » ?" data-note="21 étudiants l’ont ouvert." data-yes="Supprimer" data-no="Garder">Supprimer</button></li>
          </ul>
        </details>
      </ubc-menu>
    </form>
  </ubc-app>
</body>
</html>
```

## An action that is not available

Write `disabled` on the button, and the reason in `<small>` after it. A person learns why, and does not search for an action that is gone.

```html
<li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
```

A person with a keyboard can reach this line, and its reason is a part of its name. A press does nothing. Your server must refuse the action too, because anyone can send it.

To make it available again, set the property: `button.disabled = false`. Then remove the reason: `button.querySelector('small')?.remove()`.

`button.removeAttribute('disabled')` is not enough, because the element took that attribute away. React does the same when `disabled` becomes false. So set the property yourself there, on the button.

## Ask before Delete

Write `data-asks` on each button that can do harm. Its value is the whole question:

```html
<li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
```

- The action stands last in the list, apart from the others.
- After a press, the question takes the place of the list. The focus goes to *Keep it*.
- For half a second, the other button looks paler, and a press on it does nothing. So a double press deletes nothing.
- After a yes, the form goes as usual. It has the name and the value of the button, and also `asked=yes`.
- It asks for a button that sends a form. It does not ask for a link, or for `type="button"`.

### When something changes under the question

Your app can change the page while a person reads the question. Then a yes could be about another thing. So the menu compares the name, the words, the address and the fields of the form.

- When one of them changed, a yes sends nothing. The menu asks again, with the new words, and says that something changed.
- When the action is gone or not available, the menu closes and sends nothing.
- When your script writes the whole menu again, the question closes. The person starts again.

A hidden field that changes all the time, such as a clock, makes each yes a new question. Take that field out of the form. Add its value when the form goes: `form.addEventListener('formdata', (event) => event.formData.set('time', Date.now()))`.

## What your server must do

**`asked=yes` is no proof: anyone can send it.** It is there for a slip of the finger, and not for safety. The server checks each time who the person is, and what they may do.

For each post, check in this order:

1. The person is signed in. Take the person from your sign-in, and never from a field.
2. The post comes from a page of your app. Without this check, a page on another site can post as the person.
3. The person may do this to this thing. For the file of another person, answer 404, as for no file.
4. The action is open now. A button with `disabled` stops nobody.
5. For a dangerous action, `asked` is `yes`. If not, answer with a page that asks.

This is step 5 in the example server:

```
if (action === 'delete') {
// The element adds `asked=yes` only after a person said yes. Without it, ask. This is for a slip, and it is no proof of who asks.
if (asked !== 'yes') return { status: 200, html: askPage(file) }
files.delete(file.id)
return isScript ? { status: 204 } : { status: 303, location: '/files?done=delete' }
```

### The page that asks

The script of the element can fail to load. Then *Delete* sends the form at once, with no `asked`. So the server deletes nothing, and answers with this page:

### The page that asks

[Example: The page that asks](examples/menu/ask.html)

ask.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Delete a file, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <!-- The server answers with this page when it gets action=delete without asked=yes. So Delete asks with no script too. -->
    <h1>Delete “Ice core data”?</h1>
    <p>21 students have opened it.</p>
    <form method="post" action="/files/f2">
      <input type="hidden" name="asked" value="yes">
      <button class="danger" name="action" value="delete">Delete</button>
    </form>
    <form action="/files">
      <button class="quiet">Keep it</button>
    </form>
  </ubc-app>
</body>
</html>
```

Only the button of this page sends `asked=yes`, from a hidden field. Never write that field in the form of the menu.

### A server to copy

This one needs only Node. Change two things before you use it:

- **The sign-in.** The example believes any name in a cookie. Put your own sign-in there.
- **The memory.** The files are gone when the server stops. Use your database.

server.js:

```js
// The files of a person, and what a person can do with them. A page of this server works with no script.
// It holds the files in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

// Signs that nobody sees. A name of only these would be a link with no words.
const unseen = /[\p{Default_Ignorable_Code_Point}\p{White_Space}\p{C}\u2800]/gu

const readers = ({ opened }) => (opened ? `${opened} ${opened === 1 ? 'student has' : 'students have'} opened it.` : 'Nobody has opened it yet.')
const question = ({ name }) => `Delete “${name}”?`

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
function isFromHere({ 'sec-fetch-site': site, origin, host }) {
  return site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app
}

const page = (title, main) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/delete.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>${title}</h1>
${main}
  </ubc-app>
</body>
</html>`

const row = (file) => {
  const name = escape(file.name)
  const path = `/files/${escape(file.id)}`
  return `<tr>
  <th scope="row">${name}</th>
  <td>
    <a href="${path}" aria-label="Open ${name}">Open</a>
    <form method="post" action="${path}">
      <ubc-menu about="${name}">
        <details>
          <summary aria-label="Actions for ${name}">Actions</summary>
          <ul>
            <li><a href="${path}/rename">Rename</a></li>
            <li><button name="action" value="copy">Copy the link</button></li>
            <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
            <li><button name="action" value="delete" data-asks="${escape(question(file))}" data-note="${readers(file)}" data-yes="Delete" data-no="Keep it">Delete</button></li>
          </ul>
        </details>
      </ubc-menu>
    </form>
  </td>
</tr>`
}

const back = '<p><a href="/files">Back to your files</a></p>'
const problem = (status, title, words) => ({ status, html: page(title, `<p>${words}</p>\n${back}`) })

/** The page that asks. A person sees it when the element did not ask, as when its script does not load. Only its first button sends `asked=yes`. */
const askPage = (file) => page(escape(question(file)), `<p>${readers(file)}</p>
<form method="post" action="/files/${escape(file.id)}">
  <input type="hidden" name="asked" value="yes">
  <button class="danger" name="action" value="delete">Delete</button>
</form>
<form action="/files">
  <button class="quiet">Keep it</button>
</form>`)

/** `typed` is a name that we refused. The field keeps it, so the person can mend it. */
const renamePage = (file, typed) => page('Change the name', `<form method="post" action="/files/${escape(file.id)}">
  <label for="name">New name</label>
  <input id="name" name="name" value="${escape(typed ?? file.name)}" maxlength="200" required${typed === undefined ? '' : ' aria-invalid="true" aria-describedby="name-problem"'}>
  ${typed === undefined ? '' : '<p class="ubc-error" id="name-problem">Write a name of 1 to 200 letters.</p>'}
  <button name="action" value="rename">Save the name</button>
</form>
${back}`)

/** What the page says after an action. The address has only the name of the action, so nobody can put words of their own in the page. */
const done = new Map([['delete', 'The file is deleted.'], ['rename', 'The new name is saved.']])

/** `list` has the first files: `{ id, person, name, opened }`. */
export function makeFiles(list = []) {
  const files = new Map(list.map((file) => [file.id, { ...file }]))

  function show(person, query) {
    const own = [...files.values()].filter((file) => file.person === person)
    const words = done.get(query.get('done'))
    return { status: 200, html: page('Your files', `<ubc-message id="said" kind="saved"${words ? '' : ' hidden'}>${words ?? ''}</ubc-message>
${own.length ? `<ubc-table>
<table>
<thead><tr><th scope="col">File</th><th scope="col">Actions</th></tr></thead>
<tbody>
${own.map(row).join('\n')}
</tbody>
</table>
</ubc-table>` : '<p>You have no files.</p>'}`) }
  }

  function act(file, { action, asked, name = '' }, isScript) {
    if (action === 'delete') {
      // The element adds `asked=yes` only after a person said yes. Without it, ask. This is for a slip, and it is no proof of who asks.
      if (asked !== 'yes') return { status: 200, html: askPage(file) }
      files.delete(file.id)
      return isScript ? { status: 204 } : { status: 303, location: '/files?done=delete' }
    }
    if (action === 'rename') {
      const now = name.trim()
      if (!now.replace(unseen, '') || now.length > 200) return { status: 422, html: renamePage(file, name) }
      file.name = now
      return { status: 303, location: '/files?done=rename' }
    }
    // A server cannot copy, so with no script it shows the link. Your app can listen to `submit`, and copy it with a script.
    if (action === 'copy') return { status: 200, html: page('Copy the link', `<p>Hold this link, or press it with the right mouse button. Then choose to copy it.</p>\n<p><a href="/files/${escape(file.id)}">${escape(file.name)}</a></p>\n${back}`) }
    // The button is `disabled` in the page, but anyone can send this. So the server has the rule too.
    if (action === 'move') return problem(409, 'We did not move the file', 'Week 4 is closed.')
    return problem(400, 'We do not know this action', 'Nothing has changed.')
  }

  return {
    all: () => [...files.values()],
    add: (file) => files.set(file.id, file),

    /** `person` is who is signed in. It gives `{ status, html, location }`. */
    answer(person, { method, path, query, headers, fields }) {
      // First who the person is, then where the post comes from, then what they may do. `asked=yes` replaces none of these.
      if (!person) return problem(401, 'Sign in first', 'Nothing has changed.')
      if (method === 'POST' && !isFromHere(headers)) return problem(403, 'This did not come from our page', 'Nothing has changed.')
      if (path === '/files' && method === 'GET') return show(person, query)

      const [, id, rename] = /^\/files\/([\w-]+)(\/rename)?$/.exec(path) ?? []
      const file = files.get(id)
      // The same answer for a file of another person as for no file. So nobody learns which files there are.
      if (file?.person !== person) return problem(404, 'There is no such file', 'Perhaps it is already deleted.')
      if (method === 'POST' && !rename) return act(file, fields, headers.accept === 'application/json')
      if (method !== 'GET') return problem(405, 'We cannot do that here', 'Nothing has changed.')
      return { status: 200, html: rename ? renamePage(file) : page(escape(file.name), `<p>Your app shows the file here.</p>\n${back}`) }
    },
  }
}

/** Reads an ordinary form. A form of this app is short, so a long one is refused: then it gives undefined.
 * It reads a long one to its end, and keeps none of it, because a browser shows the answer only after it has sent everything. Node ends a request after 5 minutes. */
async function readForm(request) {
  let body = ''
  let isLong = false
  for await (const piece of request.setEncoding('utf8')) {
    if (!isLong) body += piece
    if (body.length > 10_000) [isLong, body] = [true, '']
  }
  return isLong ? undefined : Object.fromEntries(new URLSearchParams(body))
}

/** The server, with the rules of `makeFiles`. */
export function makeServer(files) {
  const known = new Set() // the people who have their first files

  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))
  ui.set('/delete.js', readFileSync(new URL('delete.js', import.meta.url)))

  return createServer(async (request, response) => {
    // All of the work is in this `try`, the sign-in too. A fault outside it, as when the database is away, ends the server for everyone.
    try {
      // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
      // No page of another address can show this one in a frame, so nobody can lead a person to press Delete there.
      response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
      const url = URL.parse(request.url, 'http://localhost')
      if (!url) return response.writeHead(400).end()
      if (ui.has(url.pathname)) return response.writeHead(200, { 'content-type': `${kinds[extname(url.pathname)]}; charset=utf-8` }).end(ui.get(url.pathname))

      // Put the sign-in of your app here. This stand-in believes any name, and proves nothing.
      // Only a page makes a new person. A post with no person is refused.
      let person = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
      if (!person && request.method === 'GET') {
        person = randomUUID()
        response.setHeader('set-cookie', `person=${person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
      }
      // The files are only in memory. So after a restart, a person with an old cookie is new too.
      if (request.method === 'GET' && !known.has(person)) {
        for (const [name, opened] of [['Ice core data', 21], ['Lecture 5 slides', 48], ['Map of field sites', 0]]) files.add({ id: randomUUID(), person, name, opened })
        known.add(person)
      }

      let fields = {}
      try {
        if (request.method === 'POST') fields = await readForm(request)
      } catch {
        return response.destroy() // the browser went away while it sent the form
      }
      const { status, html = '', location } = fields
        ? files.answer(person, { method: request.method, path: url.pathname, query: url.searchParams, headers: request.headers, fields })
        : problem(413, 'This is too long', 'Nothing has changed.')
      // `no-store`: the page is for one person, and Back must not show a file that is gone.
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...(location && { location }) }).end(html)
    } catch (error) {
      // A fault of our own. The log has all of it, and the person learns only that it went wrong.
      console.error(error)
      if (response.headersSent) return response.destroy() // a part of the answer is on its way, so there can be no other
      const { status, html } = problem(500, 'Something went wrong', 'Go back, and look at your files.')
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html)
    }
  })
}

function start() {
  const server = makeServer(makeFiles())
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}/files`))
}

// Only `node server.js` starts it. An import, as in a test, gets the rules alone.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) start()
```

## Send it with a script

With no script of your own, the browser opens the page that your server answers. To stay on the page, listen for `submit`, as for any form. The event comes only after a yes.

- Read `new FormData(form, event.submitter)` at once, before any `await`. After an `await`, `asked=yes` is gone.
- If `asked` is not there, do not stop the event. The form then goes to your server, and its page asks.
- Read the address with `form.getAttribute('action')`. In these forms, `form.action` gives the buttons with the name `action`, and not the address.
- Believe only the answer that means “deleted”, which is 204 here. A sign-in page answers 200.
- Say what happened with [ubc-message](ubc-message.md), also when it fails. The menu says nothing, because only your app knows.
- After a deletion, move the focus to the next row. If you do not, a person with a keyboard loses their place.

The tables on this page use this script:

delete.js:

```js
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
```

## Ask in your own dialog

Before the question, the element sends `ubc-menu-ask`. Its `event.detail` has `action`, the value of the button, and `about`, the name of the thing. It also has `go`, a function.

1. Call `event.preventDefault()`. The menu closes, and asks nothing.
2. Open your dialog.
3. After a yes, call `event.detail.go()`. The form goes with `asked=yes`, and your `submit` listener hears it.
4. After a no, do nothing.

`go()` sends the form once. When the action changed or went away after the question, it sends nothing, and the console says so.

### A dialog of the app

[Example: A dialog of the app](examples/menu/dialog.html)

dialog.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>One file, with a dialog of the app, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="dialog.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Ice core data</h1>
    <p>Here the app asks before it deletes, in a dialog of its own.</p>
    <form method="post" action="/files/f2">
      <ubc-menu about="Ice core data">
        <details>
          <summary>Actions</summary>
          <ul>
            <li><a href="/files/f2/rename">Rename</a></li>
            <li><button name="action" value="copy">Copy the link</button></li>
            <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="You cannot get it back." data-yes="Delete" data-no="Keep it">Delete</button></li>
          </ul>
        </details>
      </ubc-menu>
    </form>
  </ubc-app>
</body>
</html>
```

dialog.js:

```js
// The dialog of an app, in place of the question of ubc-menu.
const make = (tag, words = '', set = {}) => Object.assign(document.createElement(tag), { textContent: words }, set)

const title = make('h2', '', { id: 'ask' })
const answers = make('form', '', { method: 'dialog' }) // each button closes the dialog, and its value is the answer
answers.append(make('button', 'Keep it', { value: 'no', className: 'quiet', autofocus: true }), make('button', 'Delete', { value: 'yes', className: 'danger' }))
const dialog = make('dialog')
dialog.setAttribute('aria-labelledby', title.id)
dialog.append(title, make('p', 'You cannot get it back.'), answers)
document.body.append(dialog)

let go
document.addEventListener('ubc-menu-ask', (event) => {
  if (event.detail.action !== 'delete') return // the menu asks about the others
  event.preventDefault() // the menu closes, and asks nothing
  go = event.detail.go
  title.textContent = `Delete “${event.detail.about}”?`
  dialog.returnValue = '' // Escape keeps the answer of the last time
  dialog.showModal()
})
// go() sends the action, with `asked=yes`.
dialog.addEventListener('close', () => { if (dialog.returnValue === 'yes') go() })
```

## In a table

- Let your server write the HTML of the table. `rows` of [ubc-table](ubc-table.md) takes no buttons.
- Give the menu a column of its own, with a heading such as “Actions”. In a table with `wide`, the column of names stays in place. A menu in that column has little room.
- With `layout="strip"`, do not use `rowspan` in the body of the table. If you do, the strip opens inside its cell, and has little room.
- With `layout="strip"`, do not place other things in that row with `position: absolute`. They can move while the menu is open.
- The search of `ubc-table` does not read the menus. So a search for “delete” does not find every row.
- When the table sorts, hides the row or changes to blocks, the menu closes.

## In a list

A menu can also stand in each item of an ordinary list, such as a list of messages. Give each item its own form and its own `about`.

### A menu for each message

[Example: A menu for each message](examples/menu/list.html)

list.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Messages, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Your messages</h1>
    <ul>
      <li>
        <p><strong>Priya Raman</strong></p>
        <p>Can we meet on Thursday to look at the ice core data?</p>
        <form method="post" action="/messages/m1">
          <ubc-menu about="Message from Priya Raman">
            <details>
              <summary>Actions</summary>
              <ul>
                <li><a href="/messages/m1/reply">Reply</a></li>
                <li><button name="action" value="unread">Mark as not read</button></li>
                <li><button name="action" value="delete" data-asks="Delete the message from Priya Raman?" data-note="You cannot get it back." data-yes="Delete" data-no="Keep it">Delete</button></li>
              </ul>
            </details>
          </ubc-menu>
        </form>
      </li>
      <li>
        <p><strong>Mei Tanaka</strong></p>
        <p>I put my notes of week 3 in the shared folder.</p>
        <form method="post" action="/messages/m2">
          <ubc-menu about="Message from Mei Tanaka">
            <details>
              <summary>Actions</summary>
              <ul>
                <li><a href="/messages/m2/reply">Reply</a></li>
                <li><button name="action" value="unread">Mark as not read</button></li>
                <li><button name="action" value="delete" data-asks="Delete the message from Mei Tanaka?" data-note="You cannot get it back." data-yes="Delete" data-no="Keep it">Delete</button></li>
              </ul>
            </details>
          </ubc-menu>
        </form>
      </li>
      <li>
        <p><strong>Sam Okafor</strong></p>
        <p>Which chapter is the seminar about?</p>
        <form method="post" action="/messages/m3">
          <ubc-menu about="Message from Sam Okafor">
            <details>
              <summary>Actions</summary>
              <ul>
                <li><a href="/messages/m3/reply">Reply</a></li>
                <li><button name="action" value="unread">Mark as not read</button></li>
                <li><button name="action" value="delete" data-asks="Delete the message from Sam Okafor?" data-note="You cannot get it back." data-yes="Delete" data-no="Keep it">Delete</button></li>
              </ul>
            </details>
          </ubc-menu>
        </form>
      </li>
    </ul>
  </ubc-app>
</body>
</html>
```

## In a frame, such as Canvas

Canvas can show a tool in a tall frame, and a person sees only a part of it. The menu opens in the part that the person sees. You set nothing for this.

- A menu cannot go past the edge of its frame. Near the end of the frame, it opens above its button.
- The example server lets no other site show its pages in a frame. For a tool in Canvas, add the address of Canvas to `frame-ancestors`, in the header `Content-Security-Policy`.

## Keyboard and screen reader

- Tab, the arrow keys, Home and End go through the actions. Escape closes the menu.
- After it closes, the focus goes back to the button. When a person pressed another control, the focus stays there.
- Only one menu is open at a time.
- It is a button that opens a list of links and buttons. It is not `role="menu"`, which allows no reason beside an action, and no question.

### What we tested, and what not

Our tests use Chromium, Firefox and WebKit. They cover the keyboard, light and dark, forced colours and large text. They also cover the width of a phone, and a tall frame from another site.

We did not test it with a real screen reader, a real phone or a real Canvas page. Try your page there before a class depends on it.

## How it works

A button that opens a short list of actions about one thing.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.about = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `about` | `string` | The name of the thing. The button is then "Actions for Ice core data" for a screen reader. |
| `layout` | `'sheet' \| 'card' \| 'strip'` | How the actions show. The default is "sheet". |
| `button` | `'dots'` | Three dots in place of the word. |
| `close` | `string` | The word of the Close button of "sheet". The default is "Close". |
| `again` | `string` | What it says when it asks again, because the app changed something under the question. The default is "Something changed. Look again before you answer." |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-menu-ask` | `CustomEvent<MenuAsk>` | A person chose a dangerous action. After `preventDefault()` the element does not ask, and `event.detail.go()` sends the action. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A `<details>` with a `<summary>` and a list of links and buttons, in a form. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |
| `--ubc-table-cell-padding` | The space above and below the words of a cell. On a stage it follows the size of the words. | `0.75rem` |
| `--ubc-table-inset` | The space between the words and the two sides of a table. Use 0px when a table has no stripes. Write the unit: 0px, not 0. In a box that scrolls it is at least 6px. | `min(0.75em, 2vw)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-text-s`, `--ubc-text-m`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

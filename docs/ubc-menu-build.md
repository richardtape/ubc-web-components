# Actions menu: build with it `ubc-menu`

## The smallest example {#smallest}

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
- `about` is the name of the thing. A screen reader then says “Actions for Ice core data”. Without a name, all menus sound the same, and the console warns.
- Put each link or button in its own `<li>`. The script hides other words and fields in `<details>`. A hidden field still goes with the form.
- Give each thing a form of its own, with its own address.
- Escape the words of people in the HTML that your server writes, also in `about` and `data-asks`. [The server of the whole app](app.md#escape) shows how.

The examples on these pages have no server. In the tables, *Delete* acts as if a server had deleted the file. The other actions lead to no page.

### Ask before Delete {#delete}

Write `data-asks` on each button that can do harm. Its value is the whole question:

```html
<li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
```

- The action stands last in the list, apart from the others.
- After a press, the question takes the place of the list. The focus goes to *Keep it*.
- For half a second, the other button looks paler, and a press on it does nothing. So a double press deletes nothing.
- After a yes, the form goes as usual. It has the name and the value of the button, and also `asked=yes`.
- It asks for a button that sends a form. It does not ask for a link, or for `type="button"`.

[When something changes under the question](#again) says what a yes does after your app changed the page.

## Layouts {#layouts}

Write `layout` on `ubc-menu`. All other HTML stays the same, so you can change your mind with one word.

- `layout="sheet"` is the default. On a phone, a panel comes from the bottom, with the name of the thing on top. On a laptop, the panel is beside the button. Use it for most pages, for long names, and for rows that look alike.
- `layout="card"` is a small list beside the button, on every screen. Use it for quick, repeated work in a table on a laptop.
- `layout="strip"` opens the actions in the page, below the row or the thing. Use it when the menu must cover nothing. The rest of the page moves down.

### Sheet, in a table

[Example: Sheet, in a table](examples/menu/table.html)

[table.html](code/menu/table.html.txt): the whole file, 7,021 characters.

[delete.js](code/menu/delete.js.txt): the whole file, 2,434 characters.

### Card, in a table

[Example: Card, in a table](examples/menu/card.html)

[card.html](code/menu/card.html.txt): the whole file, 7,122 characters.

[delete.js](code/menu/delete.js.txt): the whole file, 2,434 characters.

### Strip, in a table

[Example: Strip, in a table](examples/menu/strip.html)

[strip.html](code/menu/strip.html.txt): the whole file, 7,149 characters.

[delete.js](code/menu/delete.js.txt): the whole file, 2,434 characters.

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

### The most used action {#outside}

An action that people use all the time can stand outside, before the menu. Then it needs one press. Give it a name with the thing in it:

```html
<a href="/files/f1" aria-label="Open Climate feedbacks, chapter 7">Open</a>
```

### Three dots {#dots}

With `button="dots"`, the button shows three dots in place of the word. A screen reader still says the word. People find a word faster, so use dots only when there is little room.

### Three dots

[Example: Three dots](examples/menu/dots.html)

[dots.html](code/menu/dots.html.txt): the whole file, 7,125 characters.

[delete.js](code/menu/delete.js.txt): the whole file, 2,434 characters.

### In a table {#table}

- Let your server write the HTML of the table. `rows` of [ubc-table](ubc-table.md) takes no buttons.
- Give the menu a column of its own, with a heading such as “Actions”. In a table with `wide`, the column of names stays in place. A menu in that column has little room.
- With `layout="strip"`, do not use `rowspan` in the body of the table. If you do, the strip opens inside its cell, and has little room.
- With `layout="strip"`, do not place other things in that row with `position: absolute`. They can move while the menu is open.
- The search of `ubc-table` does not read the menus. So a search for “delete” does not find every row.
- When the table sorts, hides the row or changes to blocks, the menu closes.

### In a list {#list}

A menu can also stand in each item of an ordinary list, such as a list of messages. Give each item its own form and its own `about`.

### A menu for each message

[Example: A menu for each message](examples/menu/list.html)

[list.html](code/menu/list.html.txt): the whole file, 2,643 characters.

### In a frame, such as Canvas {#frame}

Canvas can show a tool in a tall frame, and a person sees only a part of it. The menu opens in the part that the person sees. You set nothing for this.

- A menu cannot go past the edge of its frame. Near the end of the frame, it opens above its button.
- The example server lets no other site show its pages in a frame. For a tool in Canvas, add the address of Canvas to `frame-ancestors`, in the header `Content-Security-Policy`.

## Data and events {#data}

The actions are in the HTML that you write. A link leads to its page. A button sends its form, with the name and the value of the button.

Two events tell your script what happens.

- `submit` comes from the form, as for any form. For an action that asks, it comes only after a yes. [Send it with a script](#script) says what to do then.
- `ubc-menu-ask` comes before the question. With it, your app can [ask in its own dialog](#dialog).

### An action that is not available {#off}

Write `disabled` on the button, and the reason in `<small>` after it. A person learns why, and does not search for an action that is gone.

```html
<li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
```

A person with a keyboard can reach this line, and its reason is a part of its name. A press does nothing. Your server must refuse the action too, because anyone can send it.

To make it available again, set the property: `button.disabled = false`. Then remove the reason: `button.querySelector('small')?.remove()`.

`button.removeAttribute('disabled')` is not enough, because the element took that attribute away. React does the same when `disabled` becomes false. So set the property yourself there, on the button.

### Send it with a script {#script}

With no script of your own, the browser opens the page that your server answers. To stay on the page, listen for `submit`, as for any form. The event comes only after a yes.

- Read `new FormData(form, event.submitter)` at once, before any `await`. After an `await`, `asked=yes` is gone.
- If `asked` is not there, do not stop the event. The form then goes to your server, and its page asks.
- Read the address with `form.getAttribute('action')`. In these forms, `form.action` gives the buttons with the name `action`, and not the address.
- Believe only the answer that means “deleted”, which is 204 here. A sign-in page answers 200.
- Say what happened with [ubc-message](ubc-message.md), also when it fails. The menu says nothing, because only your app knows.
- After a deletion, move the focus to the next row. If you do not, a person with a keyboard loses their place.

The tables on this page use this script:

[delete.js](code/menu/delete.js.txt): the whole file, 2,434 characters.

### Ask in your own dialog {#dialog}

Before the question, the element sends `ubc-menu-ask`. Its `event.detail` has `action`, the value of the button, and `about`, the name of the thing. It also has `go`, a function.

1. Call `event.preventDefault()`. The menu closes, and asks nothing.
2. Open your dialog.
3. After a yes, call `event.detail.go()`. The form goes with `asked=yes`, and your `submit` listener hears it.
4. After a no, do nothing.

`go()` sends the form once. When the action changed or went away after the question, it sends nothing, and the console warns.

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

### Change the words {#words}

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

## What your server does {#server}

**`asked=yes` is no proof: anyone can send it.** It is there for a slip of the finger, and not for safety. The server checks each time who the person is, and what they may do.

Escape the words of people in the HTML that your server writes. [The smallest example](#smallest) says where.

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

### The page that asks {#ask}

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

### A server to copy {#example}

This one needs only Node. Change two things before you use it:

- **The sign-in.** The example believes any name in a cookie. Put your own sign-in there.
- **The memory.** The files are gone when the server stops. Use your database.

[server.js](code/menu/server.js.txt): the whole file, 11,979 characters.

## When things go wrong {#wrong}

- **The script of the element does not load.** *Delete* then comes with no `asked`. [The page that asks](#ask) says what your server does then.
- **A person presses two times.** A double press deletes nothing. [Ask before Delete](#delete) says why.
- **The action fails on your server.** The menu says nothing, because only your app knows. [Send it with a script](#script) says what your script does.
- **The menu has no `about`.** All menus then sound the same, and the console warns.
- **The `layout` is not one of the three.** The console warns, and the menu shows as `sheet`.

### When something changes under the question {#again}

Your app can change the page while a person reads the question. Then a yes could be about another thing. So the menu compares the name, the words, the address and the fields of the form.

- When one of them changed, a yes sends nothing. The menu asks again, with the new words, and says that something changed.
- When the action is gone or not available, the menu closes and sends nothing.
- When your script writes the whole menu again, the question closes. The person starts again.

A hidden field that changes all the time, such as a clock, makes each yes a new question. Take that field out of the form. Add its value when the form goes: `form.addEventListener('formdata', (event) => event.formData.set('time', Date.now()))`.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

<a id="tested"></a>

The tests cover the keyboard, light and dark, forced colours and large text. They also cover the width of a phone, and a tall frame from another site.

<a id="access"></a>

- Tab, the arrow keys, Home and End go through the actions. Escape closes the menu.
- After it closes, the focus goes back to the button. When a person pressed another control, the focus stays there.
- Only one menu is open at a time.
- It is a button that opens a list of links and buttons. It is not `role="menu"`, which allows no reason beside an action, and no question.
- A keyboard alone opens, acts, asks and closes, in each layout. The focus is always in sight.
- The name of the button has its word, and the name of the thing.
- An action that is not available gets the focus, and says why.
- Escape closes only the menu, and not a dialog of your app around it.
- Each thing to press is 44 px high. At 320 px, and with text of 200%, nothing is cut.
- In forced colours, the arrow and the dots show, and the edge of the yes button shows that it waits.
- When a person asks for less motion, nothing moves.

We did not test it with a real screen reader, a real phone or a real Canvas page. Try your page there before a class depends on it.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The form, the `<details>` and the list are ordinary HTML. So the list opens, and each action posts or leads somewhere, when the script does not load.

- *Delete* then sends the form at once, with no `asked`. So your server answers with [the page that asks](#ask).
- A list that opens moves what is below it, and covers nothing.
- Nothing is cut at 320 px, or with text of 200%, also in a table.
- Nothing moves when the script comes.

## Limits {#limits}

- It has no menu inside a menu, and no actions for several rows at once.
- It asks only for a button that sends a form. A link and a `type="button"` get no question.
- `asked=yes` is no proof, and `disabled` stops nobody. So your server checks each post.
- It does not say what happened after an action. Your app says that.
- A menu cannot go past the edge of its frame.
- The words that the element adds are in English. [Change the words](#words) shows how to change each one.

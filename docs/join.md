# Join code

A whole room joins an activity from their phones, with a QR picture, an address and a short code.

It is not an element. Your server draws the picture with `joinCode`, and your page is ordinary HTML with classes.

## Which layout for which room {#which}

Choose by the room. Each place has its own choice, and one choice does not depend on another.

| Write | Where | For which room |
|---|---|---|
| `class="join"` | The wall, before the activity | A lecture hall of about 100 to 300 people. Most people scan. Its other name is `join-picture`. |
| `class="join join-letters"` | The wall, before the activity | Most people type, or use laptops. The code is very large. |
| `class="join join-both"` | The wall, before the activity | A classroom of up to about 80 people, or a topic that must be on the wall. |
| `slot="aside" class="join"` | The wall, during the question | The usual choice: one line across the bottom. Its other name is `join-line`. |
| `slot="aside" class="join join-corner"` | The wall, during the question | The quietest choice: a small picture and two lines of words. |
| `slot="side" class="join join-side"` | The wall, during the question | Late people must scan from farther away. The question has about a quarter less width. |
| `main class="join-large"` | The phone | A page with one very large box for the code. Use it in most apps. |
| No class | The phone | An ordinary page in [ubc-app](ubc-app.md), when the person needs help beside the box. |

During a question the code is small. Late people scan it from the front rows, and read the words from farther back.

## The smallest example {#smallest}

The server draws the picture for one address. The page shows the same address and code in words, beside the picture.

```
import { assetsDir, joinCode } from 'ubc-web-components'

const picture = joinCode(`${ADDRESS.origin}/${code}`, `QR code for ${ADDRESS.host}, code ${code}`)
const address = `<strong class="join-address">${escape(ADDRESS.host).replace(/[.-]/g, '$&<wbr>')}</strong>`
```

### The join page of a lecture hall

[Example: The join page of a lecture hall](examples/join/before.html)

[before.html](code/join/before.html.txt): the whole file, 3,862 characters.

`joinCode(address, label)` gives the text of an `<svg>`. Put that text in your HTML.

- `address` is where a phone goes: a whole `http` or `https` address, of at most 213 bytes.
- `label` is what a screen reader says, such as `QR code for poll.example.ca, code KMPT`.
- It throws an error for another kind of address, for a long address, and for an empty label.
- Keep the address short, such as the code alone in the path. A long address makes smaller squares.
- Always show the address and the code as words too. A person cannot type a picture.
- The picture is black on its own white ground, also on a dark page. Do not change its colours.

Write the public address of the app, the one that a phone can open. Do not read it from the request or from `location`.

## The wall before the activity {#wall}

Put the picture first, then `.join-words`. In it are `.join-address` and `.join-code`.

The count in `.join-count` and the help in `.join-note` are ordinary words. Leave out what you do not want.

With `class="join"` alone, the page covers the whole window. Do not put a title or an `aside` in the same stage.

The page covers them, but the keyboard and a screen reader still reach them. For a title, use `join-both`.

The wall shows how many have joined, and never names. The presenter starts the first question.

Use a window of at least 1024 × 768 that is wider than it is high. Keep each part of the address to 25 letters.

A part ends at a dot or a hyphen. In a smaller or upright window, or with a longer part, the page can need a scroll.

### Very large letters, for people who type

[Example: Very large letters, for people who type](examples/join/letters.html)

[letters.html](code/join/letters.html.txt): the whole file, 3,894 characters.

### A classroom, with a title

[Example: A classroom, with a title](examples/join/both.html)

[both.html](code/join/both.html.txt): the whole file, 3,927 characters.

### A dark room

[Example: A dark room](examples/join/dark.html)

[dark.html](code/join/dark.html.txt): the whole file, 3,891 characters.

### A long address

[Example: A long address](examples/join/long.html)

[long.html](code/join/long.html.txt): the whole file, 4,849 characters.

## The wall during a question {#during}

Put the block in `slot="aside"` of a [ubc-stage](ubc-stage.md). It has the picture, then two paragraphs.

### One line across the bottom

[Example: One line across the bottom](examples/join/during.html)

[during.html](code/join/during.html.txt): the whole file, 4,151 characters.

### A small picture in the corner

[Example: A small picture in the corner](examples/join/corner.html)

[corner.html](code/join/corner.html.txt): the whole file, 4,175 characters.

For a column at the side, put the same block in `slot="side"`. When there is no room, the picture goes and the words stay.

Below a clock, the picture is beside the words, and smaller. A phone can read it from about 5 m.

In this column, keep each part of the address to 15 letters. Below a clock, keep it to 10. A longer part breaks in the middle.

These sizes are for the column as it is. With another `--ubc-stage-side-width`, the picture can go, so try your page.

### A column at the side

[Example: A column at the side](examples/join/side.html)

[side.html](code/join/side.html.txt): the whole file, 4,166 characters.

### A long address in a dark room

[Example: A long address in a dark room](examples/join/during-long.html)

[during-long.html](code/join/during-long.html.txt): the whole file, 5,155 characters.

## The phone {#phone}

The form posts the field `code` to `/join`. It is one box, so a person can paste the code.

Set `size` to the length of your codes. With `size="4"` the letters are larger.

Let `maxlength` be more, such as `12`, so that a code with spaces still fits.

### Type the code

[Example: Type the code](examples/join/type.html)

type.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join the poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main class="join-large">
    <form method="post" action="/join">
      <h1><label for="code">Type the code on the wall</label></h1>
      <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" size="4" maxlength="12" required>
      <button>Join</button>
    </form>
  </main>
</body>
</html>
```

### A wrong code

[Example: A wrong code](examples/join/wrong.html)

wrong.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Wrong code, Join the poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="wrong.js"></script>
</head>
<body>
  <main class="join-large">
    <form method="post" action="/join">
      <h1><label for="code">Type the code on the wall</label></h1>
      <p id="wrong" class="join-wrong">No open poll has the code KMPF. Check the letters on the wall. If they are right, the class may have ended.</p>
      <input id="code" name="code" value="KMPF" autocomplete="off" autocapitalize="characters" spellcheck="false" size="4" maxlength="12" required aria-invalid="true" aria-describedby="wrong">
      <button>Join</button>
    </form>
  </main>
</body>
</html>
```

wrong.js:

```js
// After a wrong code, the box has the focus, so that a screen reader says what was wrong. The letters are selected: the
// next letter replaces them, and they stay until then. The attribute autofocus puts the cursor before them instead.
// Without this script the box has no focus, and the title of the page says that the code was wrong.
const box = document.querySelector('input[aria-invalid="true"]')
box?.focus()
box?.select()
```

The message of a wrong code is tied to the box with `aria-describedby`. The letters that the person typed stay.

After joining, the page asks `/question.json`. The answer is `{ "open": false, "joined": true }` until the presenter starts.

Then `open` is `true`, and the page opens `/question`.

When `joined` is `false`, the browser is no longer in the class, and the page opens `/`. With no `joined`, the page stays.

### After joining

[Example: After joining](examples/join/in.html)

in.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>You are in, Class poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="in.js"></script>
</head>
<body>
  <main class="join-large join-in">
    <h1>You are in</h1>
    <p>Wait for the question. It appears here by itself.</p>
    <p id="now"><a href="/question">Look for the question</a></p>
  </main>
</body>
</html>
```

in.js:

```js
// Asks the app if the question is open. When it is, this page opens it. When the browser is no longer in the class, this
// page opens `/?ended`. An app that does not send `joined` keeps the page as it is.
// It asks nothing while the page is hidden, and one thing at a time. When the page is shown again, it asks at once.
// The page has a link to the question for when this script does not run. Here it runs, so the link goes.
document.getElementById('now')?.setAttribute('hidden', '')

let next
let isAsking = false

async function ask() {
  clearTimeout(next)
  if (isAsking || document.hidden) return
  isAsking = true
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('question.json', { cache: 'no-store', signal: limit.signal })
    if (answer.ok) {
      const { open, joined = true } = await answer.json()
      if (!joined) return location.assign('/?ended')
      if (open) return location.assign('/question')
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  isAsking = false
  if (!document.hidden) next = setTimeout(ask, 3000)
}

document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(next) : ask()))
// A person who comes back with the Back button can get this page as it was, with nothing running.
addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  isAsking = false
  ask()
})
ask()
```

### An ordinary page {#plain}

With no class, the two pages are ordinary pages of your app, with room for help.

### Join, in an ordinary page

[Example: Join, in an ordinary page](examples/join/plain.html)

plain.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join your class, Class poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Class poll">
    <h1>Join your class</h1>
    <p>The code is on the wall, near the address. Capital and small letters both work.</p>
    <form method="post" action="/join">
      <label for="code">Code from the wall</label>
      <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" required>
      <button>Join</button>
    </form>
  </ubc-app>
</body>
</html>
```

### After joining, in an ordinary page

[Example: After joining, in an ordinary page](examples/join/plain-in.html)

plain-in.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>You are in, Class poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="in.js"></script>
</head>
<body>
  <ubc-app name="Class poll">
    <h1>You are in</h1>
    <p>Wait for the question. It appears here when your instructor starts.</p>
    <p>Keep this page open. If your phone goes to sleep, open it again: you are still in.</p>
    <p id="now"><a href="/question">Look for the question</a></p>
  </ubc-app>
</body>
</html>
```

in.js:

```js
// Asks the app if the question is open. When it is, this page opens it. When the browser is no longer in the class, this
// page opens `/?ended`. An app that does not send `joined` keeps the page as it is.
// It asks nothing while the page is hidden, and one thing at a time. When the page is shown again, it asks at once.
// The page has a link to the question for when this script does not run. Here it runs, so the link goes.
document.getElementById('now')?.setAttribute('hidden', '')

let next
let isAsking = false

async function ask() {
  clearTimeout(next)
  if (isAsking || document.hidden) return
  isAsking = true
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('question.json', { cache: 'no-store', signal: limit.signal })
    if (answer.ok) {
      const { open, joined = true } = await answer.json()
      if (!joined) return location.assign('/?ended')
      if (open) return location.assign('/question')
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  isAsking = false
  if (!document.hidden) next = setTimeout(ask, 3000)
}

document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(next) : ask()))
// A person who comes back with the Back button can get this page as it was, with nothing running.
addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  isAsking = false
  ask()
})
ask()
```

A person with no phone types the address on a laptop, or answers with a neighbour.

## Change the look {#look}

An ordinary rule with one class in your stylesheet wins, such as a rule for `.join-code`.

The colours follow your theme, but the picture stays black and white. [The look](look.md) tells about named values.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-join-panel-background` | The panel behind the words of join-picture, on ubc-stage. | `light-dark(var(--ubc-color-text), var(--ubc-color-page))` |
| `--ubc-join-panel-text` | The words on that panel. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-join-code-text` | The large code of join-letters, on ubc-stage. | `light-dark(var(--ubc-color-action), var(--ubc-color-text))` |
| `--ubc-join-line-background` | The band of join-line, the code at the bottom of a question. It reaches the edges of the window. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-join-line-text` | The words on that band. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |

## The server {#server}

This server runs one class at a time, and keeps everything in memory. Copy it, then use your sign-in and your database.

1. Install the packages: `npm install express ubc-web-components`.
2. Write `"type": "module"` in `package.json`.
3. Put `server.js` in the folder of the app, and `in.js`, `wall.js` and `wrong.js` in `pages`.
4. Set `PUBLIC_ADDRESS` to the address that phones open, with no path.
5. Start the server: `node server.js`. It prints the presenter link.
6. Open that link before you connect the projector. Then open a class and its wall page.

[server.js](code/join/server.js.txt): the whole file, 11,004 characters.

wall.js:

```js
// These words are for an app in English. Write your own in the two texts after the number.
// The wall. It shows how many have joined, and loads the page again when the presenter opens, starts or ends a class.
const stage = document.querySelector('ubc-stage')

async function ask() {
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('/wall.json', { signal: limit.signal })
    // The sign-in ended, or the server started again. The page that loads then says so, in place of an old code.
    if (answer.status === 403) return location.reload()
    if (answer.ok) {
      const { count, page } = await answer.json()
      if (page !== stage.dataset.page) return location.reload()
      const shown = stage.querySelector('.join-count strong')
      if (shown) {
        shown.textContent = count
        shown.parentElement.replaceChildren(shown, count === 1 ? ' has joined' : ' have joined')
      }
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  setTimeout(ask, 3000)
}
ask()
```

## What the server checks {#checks}

- A code has 4 letters, and can have 5 or 6. It has no `0`, `O`, `1`, `I` or `L`.
- Capital and small letters both work, and spaces do not count.
- The code is open. It ends when the presenter ends the class, or after 3 hours. Each app decides this time.
- One browser has 8 wrong codes in one minute. Then it waits, also with a right code.
- The browser sends its own id in a cookie. The server keeps only an id with the form of a UUID.
- A browser that blocks cookies is told to allow them. Each right code from it still adds one to the count.
- Only staff see the wall page, because it shows the code.
- Words from a person go through `escape` in HTML. Cookies are `HttpOnly` and `SameSite=Lax`.

### What the limit of guesses stops {#guesses}

The limit is for each browser, with a cookie. It is never for each network address, because a whole room can share one.

- It stops a person who guesses in a browser, and a page that sends again and again.
- It does not stop a script that throws the cookie away. Such a script can try every code.
- 4 letters give 279,841 codes. At 100 tries each second, half of them take 23 minutes.
- 6 letters give about 148 million codes, so the same search takes much longer.
- Such a script can also join many times, so the count on the wall can be wrong.
- A request with `HEAD`, as some link previews send, does not join. A request with `GET` does.
- A script with new cookies makes the server keep more in memory. This server has no limit on that.

A code is not a secret. Anyone who sees a photo of the wall has it. Do not give anything private for a code alone.

When it matters who joins, ask each person to sign in.

### What your app must add {#yours}

- Use your sign-in for the presenter. The printed link is only for this example.
- A public app needs a limit on requests in front of it, such as in a proxy. A whole room can share one network address.
- `SameSite=Lax` does not stop a form from another app on a related domain. Check where each presenter form comes from.
- The count on the wall changes by itself, with no Pause button. If that is a problem, leave out the count.

## Who sees what {#who}

| Who | What they see of joining |
|---|---|
| The person | That they joined. |
| Classmates | Nothing. |
| Staff | What the app needs. |
| The projector | A count, and never names. |

## What is not measured {#not-measured}

The distances here are worked out, not measured. No one has tried these pages with a real phone and a real projector.

The sum is for a picture 4 m wide on the wall, and an address as short as `poll.example.ca/KMPT`.

| Layout | Height of the picture | A phone can read it from about |
|---|---|---|
| `join-picture` | All of it | 21 m, or farther when the phone zooms |
| `join-both` | 57% | 12 m |
| `join-letters` | 33% | 7 m |
| `join-side` | 34% | 7 m |
| `join-corner` | About 20% | 4 m |
| `join-line` | About 15% | 3 m |

Try it in your room before a class. Scan from the back row and from the middle, with an iPhone and an Android phone.

In a large hall, tell people the address and the code, and keep them on the wall.

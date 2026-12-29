# Writing: build with it `ubc-writing`

## The smallest example {#smallest}

### An answer with a limit

[Example: An answer with a limit](examples/writing/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <form method="post" action="sent.html">
      <ubc-writing name="explain" max="200">
        <h1><label for="explain">Explain the greenhouse effect in one sentence.</label></h1>
        <textarea id="explain" name="explain" required></textarea>
      </ubc-writing>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

You write the `<textarea>`, its `<label>`, the form and the button. The element has no `value`: read the words from the form.

- An answer can be optional. Write `required` on the textarea only when the person must write something.
- Write `max`, and not `maxlength`. The person can then paste a long text and make it shorter.
- Check the length on the server too, and refuse a longer text. Anyone can send words without your page.

## Layouts {#layouts}

`layout` says where the tools of your app stand. With no tools, it does nothing.

### Put tools in the box {#tools}

An app can have tools for the words, such as “Add a file”. Write each one in the element, after the textarea. Then one frame holds the words and the tools.

### A tool of the app, and the count

[Example: A tool of the app, and the count](examples/writing/toolbar.html)

toolbar.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="toolbar.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>Explain the greenhouse effect in your own words</h1>
    <form method="post" action="sent.html">
      <ubc-writing name="explain" max="600">
        <label for="explain">Your answer</label>
        <textarea id="explain" name="explain" required></textarea>
        <button slot="tools" type="button" id="outline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg> Add an outline</button>
      </ubc-writing>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

toolbar.js:

```js
// The tool puts three short lines after the caret, or after the words that are selected. It takes no words away. The `input` event tells the element that the words are new.
const box = document.querySelector('#explain')
document.querySelector('#outline').addEventListener('click', () => {
  const at = box.selectionEnd
  const isInLine = at > 0 && box.value[at - 1] !== '\n'
  box.setRangeText(`${isInLine ? '\n' : ''}What happens:\nWhy it happens:\nAn example:\n`, at, at, 'end')
  box.dispatchEvent(new Event('input', { bubbles: true }))
  box.focus()
})
```

- `slot="tools"` puts a tool at the start. `slot="tools-end"` puts it at the end, and Send stands well there.
- Write `type="button"` on each tool. Without it, the button sends the form.
- A tool shows words, an icon or both. When it has only an icon, write its name in `aria-label`. An icon is an `<svg>`.
- A `<select>` can be a tool too. Give it an `aria-label` and a `name`, and the form posts it.
- When a tool changes the words, send an `input` event from the textarea. The script of this example does that.
- Write your own words for `slot="below"`, such as a hint. They stand below the frame.

A person can add things to the words, such as files. They stand in the frame, above the words:

- Write `<ul slot="added"></ul>`. While it is empty, it takes no room.
- For each file, add a `<li>` with the name in a `<span>`, and then a button. Put the name in with `textContent`.
- The button has `type="button"` and `aria-label="Remove ice-core.csv"`. An empty button shows a cross.
- A screen reader hears “ice-core.csv added”. The element says it, so your script does not.
- Your script removes the line. Then it moves the focus to the next file, or to the box.

[Files with a chat message](ubc-chat-build.md#files) has the whole script.

Choose where the tools stand:

- With no `layout`, or with `layout="toolbar"`, the tools stand below the words.
- `layout="line"` is one row, for short messages. When the words are long, they take the whole row and the tools go below.

Write the `<textarea>` after its `<label>`, not inside it. With no script, the tools are ordinary buttons below the box.

The count of `max` stands beside the tools. In `line`, it shows only near the limit, or when the words are long.

## Data and events {#data}

The words are in the textarea, and the form posts them. The element has no event of its own.

- Give the textarea the `name` of the element. If it is different, the element changes it and warns.
- A script that changes the words must send an `input` event from the textarea. Else the count and the draft are old.
- `clear()`, `take()` and `clearAll()` are for a script. [The reference](ubc-writing-reference.md#methods) says what each one does.

In the examples, the form opens this page:

### The page after the answer

[Example: The page after the answer](examples/writing/sent.html)

sent.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sent, Class answers</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Class answers">
    <h1>We have your answer</h1>
    <p>Thank you. You can close this page.</p>
  </ubc-app>
</body>
</html>
```

### Keep a draft {#keep}

1. Write `keep="week-3"`, with another name for each question.
2. Write `autocomplete="off"` on the textarea. Without it, the browser can show the words to the next person.
3. Put the person in `keep` when people share a computer, such as `keep="week-3-4711"`.
4. Remove all drafts at sign-out. The second example below does this.

In an app with no sign-in, nothing tells the browser that another person sits there. Leave out `keep` when people share the computer.

### A draft that stays

[Example: A draft that stays](examples/writing/reflection.html)

reflection.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Week 3, Weekly reflection</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly reflection">
    <form method="post" action="sent.html">
      <ubc-writing name="reflection" max="500" keep="week-3">
        <h1><label for="reflection">What changed your mind this week?</label></h1>
        <p id="reflection-help">Write three or four sentences about one idea from class. We keep a draft in this browser until you send it.</p>
        <textarea id="reflection" name="reflection" aria-describedby="reflection-help" autocomplete="off" required></textarea>
      </ubc-writing>
      <button>Send reflection</button>
      <button type="reset" class="quiet">Delete my draft</button>
    </form>
  </ubc-app>
</body>
</html>
```

### The page after sign-out removes every draft

[Example: The page after sign-out removes every draft](examples/writing/signed-out.html)

signed-out.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Signed out, Weekly reflection</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="signed-out.js"></script>
</head>
<body>
  <ubc-app name="Weekly reflection" sign-in="reflection.html">
    <h1>You are signed out</h1>
    <p>We removed your drafts from this browser.</p>
  </ubc-app>
</body>
</html>
```

signed-out.js:

```js
// Removes every draft of ubc-writing from this browser, for the next person who uses it.
customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())
```

### The offer to put words back {#offer}

A person can see a button with the words “Put back the words you sent”. This is not an error.

A browser cannot tell if sent words arrived. So the element keeps a copy in this tab for one hour, and offers it.

The offer has this limit to protect the person. On a shared computer, the next person must not find the words.

- When the page opens again, show the words that your server has. Write them in the textarea, and there is no offer. Escape them first: [the server of the whole app](app.md#escape) shows how.
- When a script sends the words, call `clear()` after the server has them.

## What your server does {#server}

The server takes the words from the post of the form, as from any textarea.

- Check the length, and refuse a longer text.
- A form posts a new line as two characters. So change `\r\n` to `\n` before you count.
- Count as `text.length` does. An emoji is then two or more characters, as in the count of the page.
- When the page opens again, write the words that you have in the textarea. Escape them first.
- With `keep`, load the script on the page after sign-out, and call `clearAll()` there. [Keep a draft](#keep) has that page.

## When things go wrong {#wrong}

- **The words are too long.** A long paste keeps every word. The count says how many are too many, and the form says why it stays.
- **A required box is empty.** The page says so in words.
- **The send fails.** With `keep`, the page offers the words when it opens again.
- **The person leaves without a send.** With `keep`, the draft is in the box when the page opens again.
- **The storage of the browser is blocked, absent or full.** The page does not break.
- **The HTML has a mistake.** The console warns about a textarea with another name, an unknown `layout`, and a textarea inside its label when there are tools.
- **`keep` has no `autocomplete="off"`.** The console warns, and the element sets it.

[The offer to put words back](#offer) is not an error.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- The count is visible, and says how many are too many.
- A screen reader hears the count near the limit, and not at each key.
- A required box that is empty says so in words.
- The box grows and shrinks with its words, and the page does not jump. The last line that a person types stays on the screen.
- The offer is said, and is in the description of the box.
- When an offer ends while its button has the focus, the focus goes to the box.
- Three tools fit at 320 px with text of 200%, in each layout.
- A person removes files with the keyboard, and a screen reader hears each new file once.
- A press on the empty part of the toolbar goes to the words.
- In forced colours, each edge of the frame and of a tool shows.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The textarea is ordinary HTML. So the form posts the words when the script does not load.

- The element is not there to count, or to keep a draft. So the server checks the length.
- The tools are ordinary buttons below the box.
- The box keeps its height when the script comes.

## Limits {#limits}

- It is plain text. It has no bold words, lists or pictures.
- It is not for a name, a number or a date.
- A character is what `text.length` counts. So an emoji is two or more.
- The draft is in this browser only. The copy of sent words is in this tab, for one hour.
- In an app with no sign-in, `keep` is not for a computer that people share.
- The element has no `value`, and no event of its own.
- The words that the element adds are in English.

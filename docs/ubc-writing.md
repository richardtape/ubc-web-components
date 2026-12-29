# Writing `ubc-writing`

An answer in the words of the person. It counts the characters, gives more room when needed, and can keep a draft.

## When not to use it

- For a name, a number or a date, use an `<input>` in a `<label>`.
- For bold words, lists or pictures, use something else. This is plain text.

## The smallest example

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

## Put tools in the box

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

[Files with a chat message](ubc-chat.md#tools) has the whole script.

Choose where the tools stand:

- With no `layout`, or with `layout="toolbar"`, the tools stand below the words.
- `layout="line"` is one row, for short messages. When the words are long, they take the whole row and the tools go below.

Write the `<textarea>` after its `<label>`, not inside it. With no script, the tools are ordinary buttons below the box.

## Keep a draft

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

## The offer to put words back

A person can see a button with the words “Put back the words you sent”. This is not an error.

A browser cannot tell if sent words arrived. So the element keeps a copy in this tab for one hour, and offers it.

The offer has this limit to protect the person. On a shared computer, the next person must not find the words.

- When the page opens again, show the words that your server has. Write them in the textarea, and there is no offer. Escape them first: [the server of the whole app](app.md#escape) shows how.
- When a script sends the words, call `clear()` after the server has them.

## More examples

### Sent, Class answers

[Example: Sent, Class answers](examples/writing/sent.html)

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

## How it works

An answer in a person's own words. It adds a count and a draft to the textarea inside it. That stays an ordinary textarea: the form posts it, with the script and without it.

**The count.** A character is what `maxlength` and `text.length` count, so an emoji is two or more. A form posts a new line as two characters, so a server changes `\r\n` to `\n` before it counts. The element removes `maxlength`: it cuts a long paste, and the person does not see that. All the words stay, and the form waits until they fit.

**The draft.** `keep` keeps two things, for this address with its query, this `keep` and this `name`:

- the *draft*, in this browser: words that were not sent;
- one *copy*, in this tab, for one hour: the words that were sent, or an earlier draft. A newer copy replaces it. While the box has other words, two buttons offer to put the copy back or to remove it. The offer does not show the words.

| When | The box | The draft | The copy |
|---|---|---|---|
| a person writes |  | is saved | stays, or is the earlier draft that was on offer |
| a person puts words back | gets them | is these words | is the words that were in the box |
| the form is sent, and the page closes |  | is removed, if only white space changed after that | is the sent words |
| the box was empty or not changed when the form was sent |  | an earlier draft on offer is removed | stays, or is that draft |
| a script or the browser stops the form |  | stays | stays |
| the page opens again | gets the draft | stays | is offered |
| the server sends other words | stays | stays, and is offered | stays |
| a person writes before the script loads | stays | is these words | is the old draft |
| `clear()` | stays | is removed | is removed |
| the form is reset | gets the server's words | is removed | is removed |
| `keep`, `name` or the address changes | gets the other draft, if it is empty | stays with its own key | stays with its own key |
| the back button shows the page after sign-out | opens again, with nothing of the first person |  |  |

- The copy and its offer end after one hour, because other people can use the same computer. The words on offer are private. When the offer ends while one of its buttons has the focus, the focus goes to the box.
- A browser does not tell if sent words arrived. So the copy is offered after a good send too, if the box is empty. Show the words that the server has, and there is no offer.
- The sent words are worth more than an earlier draft, because the person chose to send them.
- A script that sends the words itself calls `clear()` after its server has them. `form.submit()` sends no event, so use `requestSubmit()`.

**Sign-out on a computer that people share.** Write `autocomplete="off"` on the textarea, or the browser puts the words back by itself when a person goes back. Load ubc.js on the page that the person sees after sign-out, and add the script below. It removes every draft and copy of this site, and the page needs no box.

`customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`

As a second protection, put the person in `keep`, such as `keep="week-3-4711"`. Then the next person has other drafts.

**The tools.** Put a button of your app in `slot="tools"` or `slot="tools-end"`. Then one frame holds the words and the tools. Write `type="button"` on each tool that does not send the form. A tool has words, or an icon with an `aria-label`.

**What a person adds,** such as files, stands above the words in `<ul slot="added">`. Each line is `<li><span>ice-core.csv</span><button type="button" aria-label="Remove ice-core.csv"></button></li>`. An empty button shows a cross. When a line comes, a screen reader hears its first part, such as "ice-core.csv added". Your script removes a line, and then puts the focus on another part.

| `layout` | What a person sees |
|---|---|
| `toolbar` | The words, and the tools below them |
| `line` | One row: tools, words, tools. Long words take the whole first row, and the tools go below |

The count of `max` stands beside the tools. In `line`, it shows only near the limit, or when the words are long. An error, the offer and the slot `below` stand below the frame.

A script that changes the words must send an `input` event from the textarea, or the count and the draft are old.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.name = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name that the form posts. Give the textarea the same name. If it is different, the element changes it and warns. |
| `max` | `number` | The most characters. The person sees how many are left. |
| `keep` | `string` | Keeps a draft in this browser until the form is sent. Give each question its own `keep`. |
| `layout` | `"toolbar" \| "line"` | Where the tools stand. The default is "toolbar". With no tools, it does nothing. |

### Methods

| Name | What it does |
|---|---|
| `clear()` | Removes the draft and the copy of this box, for the present address and in this tab. The words stay in the box, and the next key press saves them again. It never puts words in the box. For sign-out, use `clearAll`. |
| `take()` | Takes the words out of the box, for a script that sends them, such as `ubc-chat`. The person can write the next words at once. It returns a function. Call that when your server has the words. Until then, `keep` keeps them in this tab for one hour, so a person who loads the page again can put them back. This page does not offer them, because your script has them. |
| `customElements.get('ubc-writing').clearAll()` | Removes every draft and every copy of this site from this browser. Call it when a person signs out, on any page. What a person said to a `ubc-speak` on this page goes too, and its microphone goes off. Words stay in a box that is open. An app that signs a person out without loading a page must empty its boxes too. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A label and its textarea. The textarea stands directly in the element when there are tools. |
| `box` | The element puts the textarea here when there are tools. You do not write it. |
| `added` | What a person added, such as files: a `<ul>` with a line for each. It stands in the frame, above the words. |
| `tools` | Tools of your app, at the start of the toolbar. |
| `tools-end` | Tools at the end of the toolbar, such as Send. |
| `below` | Words below the frame. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-text-s`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-focus`

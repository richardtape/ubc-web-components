# Message `ubc-message`

What the page says to a person: it is saved, it failed, or there is nothing here yet. A screen reader says it too.

## When not to use it

- Do not use it for an answer that is missing or too long. The form already says that beside the answer.
- Do not use it for the result of a quiz. [ubc-choice](ubc-choice-build.md#marked) shows if an answer is right.
- Do not use it for ordinary text. Write a paragraph.
- Do not use it to ask a question. Use a `<dialog>`.

## The smallest example

### It failed

[Example: It failed](examples/message/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Not sent, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <h1>Your answer</h1>
    <ubc-message kind="failed">We could not send your answer. Send it again.</ubc-message>
  </ubc-app>
</body>
</html>
```

## Show a message from a script

1. Write the message in the page, with its words inside it and with `hidden`.
2. If it has something new to say, change its text.
3. Remove `hidden`: `message.hidden = false`. The message shows, and a screen reader says it.

A `saved` message sets its own `hidden` when it goes. So set `message.hidden = false` each time something is saved.

When that message still shows, it gets 6 more seconds, and a screen reader does not say it again.

A `failed` message stays. Set `message.hidden = true` before each new try. Then `message.hidden = false` says it again, also when the try fails at once. [A whole app](app.md#fails) has an example for a send that fails.

## The four kinds

- `failed`: say what happened, and what to do now. It stays.
- `saved`: say what is saved. It stays for 6 seconds, and then until the person presses a key or the pointer. With a link or a button in it, it stays.
- `empty`: say what will be here, and give the button that starts it. It stays.
- `info`: say something that the person must know. It stays. This is the default.

### Nothing here yet

[Example: Nothing here yet](examples/message/empty.html)

empty.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Question sets, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-out="#signed-out">
    <a slot="nav" href="empty.html">Question sets</a>
    <a slot="nav" href="#reports">Reports</a>

    <h1>Question sets</h1>

    <ubc-message kind="empty">
      <h2>Write your first question</h2>
      <p>A set holds the questions for one class. You can change it until the class starts.</p>
      <p><button>New question set</button></p>
    </ubc-message>
  </ubc-app>
</body>
</html>
```

### It is saved, and a script says it again

[Example: It is saved, and a script says it again](examples/message/saved.html)

saved.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Question settings, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="saved.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-out="#signed-out">
    <a slot="nav" href="#sets">Question sets</a>

    <h1>Change this question</h1>
    <ubc-message kind="saved">We saved your question.</ubc-message>

    <form action="saved.html">
      <label>Question <input name="question" value="What did you find hard this week?"></label>
      <label>Minutes to answer <input name="minutes" type="number" value="5" min="1" max="60"></label>
      <button>Save</button>
    </form>
  </ubc-app>
</body>
</html>
```

saved.js:

```js
// Setting the words again shows the message again, also when they are the same words.
document.querySelector('form').addEventListener('submit', (event) => {
  event.preventDefault()
  document.querySelector('ubc-message').textContent = 'We saved your question.'
})
```

## More examples

### Your answer, Weekly quiz

[Example: Your answer, Weekly quiz](examples/message/failed.html)

failed.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Sam Okafor" sign-out="#signed-out">
    <h1>What did you find hard this week?</h1>

    <ubc-message kind="failed">
      <p>We could not send your answer. It is still here, so check your connection and send it again.</p>
    </ubc-message>

    <form action="failed.html">
      <label>Your answer <textarea name="answer">Why clouds can cool and warm at the same time</textarea></label>
      <button>Send again</button>
    </form>
  </ubc-app>
</body>
</html>
```

### Week 4, Weekly quiz

[Example: Week 4, Weekly quiz](examples/message/info.html)

info.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Week 4, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Sam Okafor" sign-out="#signed-out">
    <h1>Week 4: Oceans</h1>

    <ubc-message kind="info">
      This quiz closes on Friday at 5 pm. <a href="#late">Ask for more time</a>
    </ubc-message>

    <p>Six questions about how the ocean stores heat. You can stop and come back.</p>
    <p><button>Start the quiz</button></p>
  </ubc-app>
</body>
</html>
```

## How it works

What the page says to a person: it is saved, it failed, or there is nothing here yet.

To say something new, change the words. The same words again count as new: `message.textContent = 'Saved.'`. Or write the words in the page once, with `hidden`, and set `message.hidden = false` each time something is saved.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.kind = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `kind` | `"empty" \| "saved" \| "failed" \| "info"` | The default is "info". "saved" stays for 6 s, and then until the person next presses a key or the pointer, anywhere in the page. So a person has the time to read it. The time stops while the pointer or the focus is on it. It does not go when it holds a link, a button or another control. It then sets its own `hidden`. New words, or `hidden = false`, show it again. "failed" stays until the page changes it, and a screen reader says it at once. "empty" is for a place with nothing in it. Put a heading first, then one sentence, then the button that starts. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `hidden` | `boolean \| 'until-found'` | Whether the message is hidden. A "saved" message sets this when it goes, at the first press after 6 s. Set it to `false` each time something is saved. A message that went shows again, and a screen reader says it. A "saved" message that still shows has all of its 6 s again, and is not said again. After `true`, `false` always shows a new message, also when both are in one task. Do this before each try that can fail. Do not set it in a function that draws the page again and again. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The words. With no words, the message does not show. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-message

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-message-background` | The background of ubc-message. The kind "failed" has the page colour and an edge. The kind "empty" has no box. | `var(--ubc-color-surface)` |
| `--ubc-message-padding` | The space inside it. | `var(--ubc-space-3)` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-heading-letter-spacing` | The letter spacing of h1. | `-0.028em` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-bad`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-focus`

### Parts

Use a part only when no named value does what you need. Write `ubc-message::part(box)` in your stylesheet.

| Part | What it is |
|---|---|
| `box` | The box around the words. |

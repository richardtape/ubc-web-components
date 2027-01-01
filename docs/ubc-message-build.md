# Message: build with it `ubc-message`

## The smallest example {#smallest}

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

The words inside the element are the message. With no words, the message does not show.

## Layouts {#layouts}

This element has one layout. Each of its four kinds has a look of its own.

### The four kinds {#kinds}

- `failed`: say what happened, and what to do now. It stays.
- `saved`: say what is saved. It stays for 6 seconds, and then until the person presses a key or the pointer. With a link or a button in it, it stays.
- `empty`: say what will be here, and give the button that starts it. It stays.
- `info`: say something that the person must know. It stays. This is the default.

In `empty`, put a heading first, then one sentence, then the button that starts.

### It failed, and the answer is still here

[Example: It failed, and the answer is still here](examples/message/failed.html)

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

### Something that the person must know

[Example: Something that the person must know](examples/message/info.html)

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

## Data and events {#data}

This element has no data and no event. Your script changes its words, its `kind` or its `hidden`.

### Show a message from a script {#show}

1. Write the message in the page, with its words inside it and with `hidden`.
2. If it has something new to say, change its text.
3. Remove `hidden`: `message.hidden = false`. The message shows, and a screen reader says it.

A `saved` message sets its own `hidden` when it goes. So set `message.hidden = false` each time something is saved.

When that message still shows, it gets 6 more seconds, and a screen reader does not say it again.

A `failed` message stays. Set `message.hidden = true` before each new try. Then `message.hidden = false` says it again, also when the try fails at once. [A whole app](app.md#fails) has an example for a send that fails.

New words show a message again too, also when they are the same words. The example below does that.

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

## What your server does {#server}

This element sends nothing, so it needs no server.

Your server can write a message in the page that it makes. The element then gives a `failed` or a `saved` message to a screen reader when the page opens.

## When things go wrong {#wrong}

- **The `kind` is a word that the element does not know.** The console warns, and the message shows as `info`.
- **The message has no words.** It does not show. It shows when words come.
- **Your app hid the message.** New words do not show it. Set `message.hidden = false`.
- **A try fails again.** A `failed` message that still shows is not said again. So hide it before each new try, as [above](#show).

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- When a page opens with it, a screen reader gets `failed` at once, and `saved` politely.
- `info` and `empty` are part of a page that opens, so they are not said then.
- A message is said when it is added later, and when it gets new words or a new kind.
- A message that was hidden is said when it shows.
- A message is said once. A page that changes its width does not say it again.
- The 6 seconds of `saved` stop while the pointer or the focus is on it. They do not run in a tab in the background.
- A `saved` message never goes when it holds a link, a button or another control.
- Each kind has a shape of its own, or no box, as well as its colour. The shapes stay in forced colours.
- A problem is named for a person who cannot see the shape.
- It holds 2,000 characters with no space at 320 px, also in a language from the right.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The words are ordinary HTML inside the element. So a person can read them when the script does not load.

But then a screen reader does not say a new message by itself. So write the message in the page from the start, with `hidden`. Its script then comes with the page, and is there when a later try finds no network.

## Limits {#limits}

- It does not ask a question. Use a `<dialog>`.
- It is not for an answer that is missing or too long. The form says that beside the answer.
- It is not for the result of a quiz, and not for ordinary text.
- A `saved` message stays for 6 seconds, and then until the next press. The element has no setting for that time.

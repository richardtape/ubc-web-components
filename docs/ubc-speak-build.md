# Dictation: build with it `ubc-speak`

## The smallest example {#smallest}

### A longer answer, with the word on the button

[Example: A longer answer, with the word on the button](examples/speak/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="speak.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>Explain the greenhouse effect in your own words</h1>
    <form method="post" action="/answers">
      <ubc-writing name="explain" max="600">
        <label for="explain">Your answer</label>
        <textarea id="explain" name="explain" required></textarea>
        <ubc-speak slot="tools" look="word"></ubc-speak>
        <p slot="below">No service hears you here. The words are made up.</p>
      </ubc-writing>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

speak.js:

```js
// The element gives the sound to your app. Your app sends it to your own server, which answers with { "text": "…", "unsure": ["…"] }.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
const writeDown = async ({ recording, signal }) => {
  const { file } = await recording // after Stop
  const body = new FormData()
  body.append('sound', file)
  const response = await fetch('/words', { method: 'POST', body, signal })
  if (!response.ok) throw new Error('no words')
  return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

Write it in [ubc-writing](ubc-writing.md), after the textarea. The examples on this page have no server. A script answers in its place, and the sound goes nowhere.

- `slot="tools-end"` puts it beside Send. `slot="tools"` puts it at the start.
- With no `look`, the button is a microphone. `look="word"` also shows the word “Speak”. Use it where people meet the box for the first time.
- With no script, the element shows nothing, and the box works as before.

## Layouts {#layouts}

The element is one button, so it has no `layout`. `look` says what the button shows: a microphone, or a microphone and the word “Speak”.

### In a conversation {#chat}

### The microphone in the toolbar of ubc-chat

[Example: The microphone in the toolbar of ubc-chat](examples/speak/toolbar.html)

toolbar.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Questions about climate, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="speak.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="toolbar">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<select slot="tools" name="notes" aria-label="Which notes to use">
<option value="3">Week 3 notes</option>
<option value="all">All weeks</option>
</select>
<ubc-speak slot="tools-end"></ubc-speak>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
<p slot="below">No service hears you here. The words are made up.</p>
</ubc-writing>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

speak.js:

```js
// The element gives the sound to your app. Your app sends it to your own server, which answers with { "text": "…", "unsure": ["…"] }.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
const writeDown = async ({ recording, signal }) => {
  const { file } = await recording // after Stop
  const body = new FormData()
  body.append('sound', file)
  const response = await fetch('/words', { method: 'POST', body, signal })
  if (!response.ok) throw new Error('no words')
  return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

### The microphone in one line

[Example: The microphone in one line](examples/speak/line.html)

line.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Questions about climate, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="speak.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="line">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<ubc-speak slot="tools-end"></ubc-speak>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
<p slot="below">No service hears you here. The words are made up.</p>
</ubc-writing>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

speak.js:

```js
// The element gives the sound to your app. Your app sends it to your own server, which answers with { "text": "…", "unsure": ["…"] }.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
const writeDown = async ({ recording, signal }) => {
  const { file } = await recording // after Stop
  const body = new FormData()
  body.append('sound', file)
  const response = await fetch('/words', { method: 'POST', body, signal })
  if (!response.ok) throw new Error('no words')
  return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

In the second one, the first answer fails, so that you see “Try again”. In `layout="line"`, the level of the sound takes the place of the box while the person speaks.

### What a person sees {#person}

- One button starts and stops. Another button drops the sound. Escape drops nothing.
- In a `<dialog>`, Escape closes the dialog. While it listens, the sound is then gone.
- While it listens, the person sees the time and the level of the sound. Nobody can type in the box until the words are there.
- Send waits for that time. Then the words are in the box, and the person is in it too.
- A line below asks the person to check the words, and names the ones that are not sure. “Take out what I said” gives back the text from before.
- The microphone goes off when the person leaves the page, and when your app hides the box or takes it away.

## Data and events {#data}

The element has one event, `ubc-speak`. It gives the sound to your app, and your app answers with the words.

### What your app does {#app}

The element sends the sound nowhere. When a person starts, your app gets the event `ubc-speak`. Your app sends the sound to your own server, and gives the words back:

```
const writeDown = async ({ recording, signal }) => {
const { file } = await recording // after Stop
const body = new FormData()
body.append('sound', file)
const response = await fetch('/words', { method: 'POST', body, signal })
if (!response.ok) throw new Error('no words')
return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

1. Listen for `ubc-speak` on the element, or on the page.
2. Call `detail.answer(…)` in the listener at once, before any `await`. Give it a promise of `{ text, unsure }`, or [a list that goes on](#while).
3. `unsure` is a list of the words that your service is not sure of. The person reads them below the box. You can leave it out.
4. Wait for `detail.recording`. It gives `{ file, seconds }` after the person stops.
5. Give `detail.signal` to `fetch`. It aborts when the person drops the sound or leaves, and when the element waits no more.

The form waits for the words. A `type="button"` that sends with your own script does not. So in its listener, send nothing while the textarea is `readOnly`.

When nobody calls `answer`, the console warns, and the microphone goes off.

### More than one box {#more}

Listen on the `document`, as the examples do. Then one listener answers each `ubc-speak` of the page. `event.target` says which one it is.

A person speaks in one box at a time. When a person starts in another box, the first recording ends as with Stop, and its words come into the first box.

### Where the words go {#words}

- They go in where the caret was, with a space where it is needed. After selected words, they go behind them. Nothing that was typed goes.
- The textarea sends an `input` event, so the count, the draft and your app know the words.
- With more words than `max`, all of them stay. The count says how many characters are too many.
- The element changes no words. It adds no capital letters and no full stops.
- When your app makes the box `readonly` or `disabled` while a person speaks, it stays closed. Then no words go in, and a sentence says so. The sound stays, with “Try again”.

### Words while a person speaks {#while}

### The words come while the person speaks

[Example: The words come while the person speaks](examples/speak/while.html)

while.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Questions about climate, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="while.js"></script>
  <script type="module" src="ask.js"></script>
</head>
<body>
<ubc-app name="Climate course" person="Sam Rivera">
<ubc-chat name="Questions about climate" by="Climate tutor">
<div slot="top">
<h1>Questions about climate</h1>
<p>Ask about weeks 1 to 4. The tutor answers from the course notes.</p>
</div>
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat" layout="toolbar">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
<ubc-speak slot="tools-end"></ubc-speak>
<button slot="tools-end" aria-label="Send" title="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
<p slot="below">No service hears you here. The words are made up.</p>
</ubc-writing>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
</ubc-chat>
</ubc-app>
</body>
</html>
```

while.js:

```js
// Words while the person speaks. Your own server sends the pieces to the service. It answers with { "text": "…", "unsure": ["…"] }: the whole text until now.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
async function* listen({ pieces, signal }) {
  const socket = new WebSocket('/words')
  const answers = new ReadableStream({
    start(list) {
      const lost = () => {
        socket.onclose = socket.onmessage = null // this is the end of it
        socket.close()
        list.error(new Error('the connection is lost'))
      }
      socket.onmessage = ({ data }) => list.enqueue(JSON.parse(data))
      socket.onclose = ({ code }) => (code === 1000 ? list.close() : lost()) // your server closes with 1000 after the last words
      socket.onopen = () => pieces.pipeTo(new WritableStream({
        write: (piece) => socket.send(piece),
        close: () => socket.send('end'), // the person stopped
      })).catch(lost)
    },
  }).getReader()
  signal.addEventListener('abort', () => socket.close()) // also when the server is silent for too long
  for (;;) {
    const { done, value } = await answers.read()
    if (done) return
    yield value
  }
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(listen(detail)))
```

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

Some services write the words down as they hear them. Then give `answer` a list that goes on, such as an async generator. The words show in the box as they come, and the service can still change the last ones.

while.js:

```js
// Words while the person speaks. Your own server sends the pieces to the service. It answers with { "text": "…", "unsure": ["…"] }: the whole text until now.
// The document hears each ubc-speak of the page. With more than one box, `target` in the event says which one it is.
async function* listen({ pieces, signal }) {
  const socket = new WebSocket('/words')
  const answers = new ReadableStream({
    start(list) {
      const lost = () => {
        socket.onclose = socket.onmessage = null // this is the end of it
        socket.close()
        list.error(new Error('the connection is lost'))
      }
      socket.onmessage = ({ data }) => list.enqueue(JSON.parse(data))
      socket.onclose = ({ code }) => (code === 1000 ? list.close() : lost()) // your server closes with 1000 after the last words
      socket.onopen = () => pieces.pipeTo(new WritableStream({
        write: (piece) => socket.send(piece),
        close: () => socket.send('end'), // the person stopped
      })).catch(lost)
    },
  }).getReader()
  signal.addEventListener('abort', () => socket.close()) // also when the server is silent for too long
  for (;;) {
    const { done, value } = await answers.read()
    if (done) return
    yield value
  }
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(listen(detail)))
```

- Each text in your list is the whole text until now, and not only the new words.
- After Stop, `pieces` closes. Send the last words, and then end the list. The box waits for the end.
- The person cannot type before the end of the list. After 15 silent seconds, the element waits no more, and `signal` aborts. The words that came stay, with “Try again”. Then the whole sound goes to your server first, so the element waits 60 seconds.
- So send the words as they come. When your service gives all of them at the end, answer with a promise: that has no limit.
- The textarea sends one `input` event, at the end. So the count and the draft do not change while the words come.
- A screen reader says “Listening” at the start and “Check the words” at the end. It does not say the words as they come.
- In `layout="line"`, the newest words take the place of the box.

### The sound in pieces {#pieces}

- `detail.pieces` is the sound while the person speaks. It is a `ReadableStream` of `ArrayBuffer`.
- A piece has 100 ms of sound: 16-bit little endian, one channel, 24,000 samples a second. It has no header. The last piece can be shorter.
- Read `pieces` in the listener at once, before any `await`. Or the first words are not in it. It waits until your socket is open.
- Read `pieces` with `pipeTo` or `getReader`. Not every Safari can read it with `for await`.

The browser loads `speak-pieces.js` for this, from the folder of `ubc.js`. So serve the whole folder. An app that does not read `pieces` does not load it.

## What your server does {#server}

The page connects to your own server, and your server connects to the service. Never put the key of the service in a page. On your server, check who opens the socket, and set a limit for its time.

This element sends nothing. So your app decides the address, and what your server answers. In the examples, the server answers with `text` and `unsure`.

### The voice of a person is private {#safe}

Always ask before a voice goes to another service, such as one that writes the words. Do not send the name of the person with it.

Tell the person where the voice goes, before the first press. Write one short sentence near the box, with `slot="below"`:

- Name who gets the sound, such as “UBC sends your voice to Example Speech, which writes it down.”
- When the words come while the person speaks, say that the sound goes out at once: “Your voice goes out while you speak.” To drop it later does not call it back.
- In the examples here, no service hears the person, and that is what they say.

Also look after the sound:

- Ask which service your data level allows, before you send a voice to it.
- The element does not use the speech recognition of the browser. That can send the voice to a company that UBC did not choose.
- On your server, check who sends the sound, and set a limit for its size. Do not keep the sound longer than you need it.
- Serve the page over HTTPS. Without it, the browser gives no microphone.
- Do not refuse `microphone` in the header `Permissions-Policy`. Write `microphone=(self)`, or leave it out.
- In a frame of another site, such as a course page, the frame needs `allow="microphone"`.

### A server to copy {#example}

This server takes the sound in both ways. It needs only Node and this package. Its words are made up, so you can try your page before you have a service.

1. Put `server.js` and `socket.js` in one folder, with the pages and scripts of the examples above.
2. Start it with `node server.js`. It prints its address, and only your computer can open it.
3. Put your service in `writeDown` or `writeDownLive`. Take away the notice that the words are made up.
4. Put your sign-in in `personOf`. The stand-in there proves nothing.

- It keeps the sound only in memory, until the words are there.
- It refuses a person who is not signed in, a page of another site, a sound that is too large, and too many recordings.
- A page of any site can open a socket, and the browser sends the cookie too. So the server looks at `origin`.

[server.js](code/speak/server.js.txt): the whole file, 8,954 characters.

[socket.js](code/speak/socket.js.txt): the whole file, 3,242 characters.

## When things go wrong {#wrong}

When something fails, what the person typed stays. [The reference](ubc-speak-reference.md#how) has a table of what happens to the sound and to the microphone.

- When there is no microphone, a sentence says why, and what to do. The person can always type.
- A recording ends after 5 minutes. It also ends when the phone is locked, or when the microphone goes away. The sound is kept, and a sentence says why it ended.
- When nobody calls `answer`, the microphone goes off. [What your app does](#app) says more.
- When your app closes the box while a person speaks, no words go in, and the sound stays. [Where the words go](#words) says more.

### When it fails {#fails}

When your promise rejects, what the person typed stays. The sound stays too, only in the memory of the page. The person can try again, drop the sound, or type.

- “Try again” sends `ubc-speak` again. Its `recording` is there at once, and its `signal` is new. Your listener needs nothing more.
- The sound goes when the person sends the form, resets it, speaks again or leaves the page.
- When your script stops the form with `preventDefault`, the sound stays. After your server has the words, call `clear()` of `ubc-writing`, and the sound goes.
- When words come after a dialog closed, they do not go in. The sound stays, with “Try again”.
- When a person signs out and no page loads, call `clearAll` of [ubc-writing](ubc-writing-build.md#keep). Then the sound and the words on their way go too.
- So reject the promise when your server fails. Do not answer with a text such as “Error”: it goes into the box.

### When the connection goes {#connection}

When the connection goes, throw an error. The words that came stay, and the sound is kept. A list that ends before the person stops counts as an error too. “Try again” sends `ubc-speak` again. Then `pieces` has the whole kept sound at once, and the new words take the place of the old ones.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

<a id="tested"></a>

The program has a pretend microphone and made-up words.

- A person speaks with the keyboard: one button starts and stops.
- Escape drops nothing, and only the drop button drops.
- Nobody types while it listens, and words say why.
- After the words come, the focus is in the box.
- Words that come while the person speaks do not flicker. A screen reader hears a notice, and not each word as it comes.
- With words over the limit, the person hears how many are too many.
- Without a microphone, words say why and what to do. The person can type, and try again.
- Each state fits a phone of 320 px with large text.
- The newest words and the button to stop stay in view on a phone, with a long text.

One person tried it with a real microphone on a laptop. We did not test it with a real service, or with a real voice on a phone.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The element shows nothing, and the box of `ubc-writing` works as before. So the person types.

## Limits {#limits}

- It has no service that writes the words down, and it sends the sound nowhere.
- The sound is only for the words. Nobody hands it in.
- A recording ends after 5 minutes.
- A person speaks in one box at a time.
- It changes no words. It adds no capital letters and no full stops.
- It does not use the speech recognition of the browser.
- A kept sound is only in the memory of the page. It goes when the person leaves the page.
- When your app closes the box, a kept sound stays. The person can press “Try again” when the box is open again.
- For words that come while a person speaks, it waits 15 silent seconds, and 60 seconds after “Try again”.
- We did not test it with a real service, a real voice on a phone, or a real screen reader.
- The words that the element adds are in English.

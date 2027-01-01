# Spoken answer: build with it `ubc-record`

## The smallest example {#smallest}

### A question with a spoken answer

[Example: A question with a spoken answer](examples/record/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Speaking 3, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your morning</h1>
    <p>Say when you get up, what you eat and how you come to campus.</p>
    <form method="post" action="/answers" enctype="multipart/form-data">
      <ubc-record max-seconds="60" required>
        <label for="morning">Describe your morning in French</label>
        <input id="morning" type="file" name="morning" accept="audio/*">
      </ubc-record>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

- Write the form, the label, the input and the button yourself.
- Write `enctype="multipart/form-data"` on the form. Without it, the form posts only the name of the file.
- Give the input a `name`. The form posts the recording under it.
- `max-seconds` is the longest recording. It stops there, and keeps what it has. The default is 300.
- Write `required` when the form needs a recording. An empty form then does not go. The words beside the button say why.

You can record in the examples on this page when its address begins with https. They have no server, so nothing is sent.

### What your page needs {#page}

- **HTTPS.** Without it, no browser gives the microphone. On your own computer, `http://localhost` works too.
- **The policy.** If your server sends `Permissions-Policy`, it must not refuse `microphone`. Write `microphone=(self)`.
- **A frame**, such as in Canvas, needs `allow="microphone"`. The page around the frame writes it, and your app cannot. Give people a link that opens your page in its own tab.

## Layouts {#layouts}

Write `layout` on `ubc-record`. The HTML inside stays the same, so you can change your mind with one word. When you change it after a person has recorded, the form keeps its recording. The other takes show again when `takes` comes back.

- `layout="line"`: one line of a form. This is the default. Use it beside other questions.
- `layout="button"`: one large button in the middle. Use it when the page has only this task.
- `layout="takes"`: a list of recordings. Use it when people practise, and send the best one.

### One large button

[Example: One large button](examples/record/button.html)

button.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Speaking test, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your morning</h1>
    <p>Say when you get up, what you eat and how you come to campus.</p>
    <form method="post" action="/answers" enctype="multipart/form-data">
      <ubc-record layout="button" max-seconds="60" required>
        <label for="morning">Describe your morning in French</label>
        <input id="morning" type="file" name="morning" accept="audio/*">
      </ubc-record>
      <button>Send the recording</button>
    </form>
  </ubc-app>
</body>
</html>
```

### Several takes

[Example: Several takes](examples/record/takes.html)

takes.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Speaking 3, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your morning</h1>
    <p>Say when you get up, what you eat and how you come to campus.</p>
    <form method="post" action="/answers" enctype="multipart/form-data">
      <ubc-record layout="takes" max-seconds="60" required>
        <label for="morning">Describe your morning in French</label>
        <input id="morning" type="file" name="morning" accept="audio/*">
      </ubc-record>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

With `button`, your own buttons after the element are in the middle too. An ordinary rule in your stylesheet undoes it, such as `form button { display: inline-block; margin: 0 }`.

With `takes`, the form posts only the take that is chosen. A new take is chosen by itself, unless the person chose one while it recorded. `max-takes` is the most that a person can keep, and the default is 5. A take that a person removed can come back until the next recording.

### What a person sees {#states}

- **Before:** the button *Record*, and the longest time.
- **While it records:** the word “Recording”, the time, *Stop*, and bars that move with the voice. After 4 seconds with no sound, it asks if the microphone is on. It also says when 10 seconds are left.
- **After:** *Listen*, the length, and “Nothing is sent yet.” In `line` and `button`, *Record again* keeps the old recording until the new one is there.
- **Less than 1 second:** the page says that it was too short, and does not keep it.
- **No microphone:** the page says why, and what to do. For example, the person refused it, or another app uses it.

With no microphone, a wide button *Choose a file* also shows. So a person can record with another app or a phone. The page then shows the name of the file, with *Listen* and *Remove*. *Listen* is not there for a file of more than 20 MB, or when the browser cannot play it. The next good recording takes the place of the file.

## Data and events {#data}

The recording is a file in the input of your form. One event, `ubc-recorded`, says that there is a new recording.

### What the form posts {#post}

- **The file**, under the name of the input. For `name="morning"`, it is `morning.m4a`, `morning.webm` or `morning.ogg`. The browser decides which.
- **Its length in seconds**, in `<name>-seconds`, such as `morning-seconds` with `47.2`. Some browsers write no length in the file.

A file that a person chose has no length. It can also be longer than `max-seconds`, and of another kind.

### When your script sends the form {#script}

1. Listen for `submit`, call `preventDefault()`, and send `new FormData(form)`.
2. When your server has the answer, call `form.reset()`. That takes the recording away. Until then, the page asks before it closes. To go to another page after it, use `setTimeout`, as the script below does.
3. When it fails, do not reset. The recording is still there, and the person can send it again.

### When the time is up {#time}

Your script can send the form when a quiz ends. Call `form.requestSubmit()`, and never `form.submit()`. `form.submit()` sends no `submit` event, so the element does not hear of it. A recording that goes on is then not in the form: it posts the old one, or none.

- `requestSubmit()` stops the recording, puts it in the form, and then sends.
- When a `required` answer is missing, the browser holds the form. So first write `form.noValidate = true`. Then the form goes with what there is, and your server must take a form with no recording.
- Do not disable the field before you send. A disabled field is not posted.
- Your server closes the work itself. A page can be closed, or have no connection, at the end.

### When sending fails {#failed}

An ordinary form can lose the recording when the connection breaks or your server fails. This script of the example prevents that. It works with the [server below](#example), and the form also works without it.

[send.js](code/record/send.js.txt): the whole file, 2,437 characters.

`ubc-recorded` says that there is a new recording, before it is sent. With `takes`, the form can have another one. So read the file from the form, and not from the event. For a file that a person chose, listen for `change` on the input.

### Your own words {#words}

Set `words` in a script to change what the element says, also in another language. Write only the ones that you change, such as `record.words = { record: 'Enregistrer', stop: 'Arrêter' }`.

These parts are filled in:

- `{time}` is a length. In your words it is figures, such as 1:05, so it is right in each language.
- `{number}` is the number of a take, or the most takes.
- `{button}` is what the button there says, such as “Try again”.

A name that does not exist gives a warning in the console. These are all the names:

- `record`, `stop`, `again`, `listen`, `pause` and `retry` are the buttons.
- `limit` and `none` show before the first recording, and `recording` shows while it records.
- `start`, `left`, `silent` and `back` are said while it records. `back` comes when it hears the person again.
- `stopped`, `full`, `lost`, `short` and `kept` are said after it. `noSound` is for a browser that cannot play the recording.
- `missing` and `missingFile` hold a form that needs an answer. The second one is for when there is no microphone.
- `chooseFile`, `anotherFile`, `noFile`, `notSent` and `remove` are for a file that a person chooses.
- `takes` has `noTakes`, `takes`, `take`, `another`, `most`, `remove`, `removed`, `chosen`, `putBack` and `isBack`. A screen reader hears `listenTake`, `pauseTake` and `removeTake`.
- `button` has `of`, `recordHelp` and `stopHelp`.
- `heardTitle`, `computer` and `unsure` are for the page after it is sent.
- `refused`, `noMicrophone`, `busy`, `cannot`, `insecure` and `frame` say why there is no microphone. Each has a second name that says what to do: `refusedHelp`, `noMicrophoneHelp`, `busyHelp`, `cannotHelp`, `insecureHelp` and `frameHelp`. `file` comes after them.

[The reference](ubc-record-reference.md#word-names) has each name with our words.

## What your server does {#server}

The page helps the person. It protects nothing, because anyone can send a post without it. So the server checks again.

- **The person** is signed in. Take the person from your sign-in, and never from a field. Refuse a post from another site.
- **The kind.** Take `audio/mp4`, `audio/webm` and `audio/ogg`. Look at the first bytes, because the name and the type are only words. Take WAV and MP3 too, for files from other apps.
- **The size.** Stop at a limit while the file arrives. One minute is about 1 MB.
- **The length** is only a number that the page sends. Show it, and never use it for a mark.
- **Who hears it.** Give the file only to its person and the staff of this class. For all others, answer 404, as for a file that does not exist.
- **Range requests.** Safari asks for parts of a sound, and plays nothing without them. Answer 206 with that part.
- Send `X-Content-Type-Options: nosniff` with the file, and the type that you found.

An ordinary form can lose the recording: when the connection breaks, or when your server refuses it or fails. The person must then record again. [The script of the example](#script) keeps it. Also say your limits before they record.

### After it is sent {#sent}

Your server writes the page again, with `<audio controls>` in place of the input:

### A recording that is sent, with its words

[Example: A recording that is sent, with its words](examples/record/heard.html)

heard.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sent, French 101</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="French 101">
    <h1>Your recording is sent</h1>
    <ubc-record>
      <p>Describe your morning in French</p>
      <audio controls preload="none" src="/answers/7/audio"></audio>
      <div data-heard lang="fr">Le matin, je me lève à sept heures. Je prends mon petit déjeuner avec ma sœur. Ensuite, je <mark data-unsure>prends</mark> le bus pour aller à l’université.</div>
    </ubc-record>
  </ubc-app>
</body>
</html>
```

- `data-heard` is for the words of the recording. You can leave it out, or add it later. Write it on a `<div>` that is a child of the element, with its `lang`.
- The element adds the heading “What we heard”. It also says that a computer wrote the words, and that they can be wrong.
- `<mark data-unsure>` is for a word that the computer was not sure of. It gets a line of dots.
- Escape the words, as you do for [the words of people](app.md#escape).

This example has no sound, because it has no server.

### A voice names a person {#privacy}

- Say on the page who hears the recording, and how long you keep it. Then remove it on that day.
- Ask for agreement when the course needs that.
- Always ask before a voice goes to another service, such as one that writes the words. Do not send the name of the person with it.
- Give another way to answer to a person who cannot speak, or does not want to be recorded.

### A server to copy {#example}

This one needs only Node. It has a page for each layout, and gives the recording back. Change three things before you use it:

- **The sign-in.** The example believes any name in a cookie. Put your own sign-in there, and let in the staff of the class.
- **The memory.** The recordings are gone when the server stops. Use your database.
- **The words.** `transcribe` always gives the same sample. Put your own service there, or take it out.

[server.js](code/record/server.js.txt): the whole file, 16,367 characters.

## When things go wrong {#wrong}

- **There is no microphone.** The page says why, and *Choose a file* shows. [What a person sees](#states) says more.
- **The recording is too short.** The page says so, and does not keep it. The recording before it stays.
- **A required answer is missing.** The form does not go, and the words beside the button say why.
- **Sending fails.** An ordinary form can lose the recording. [When sending fails](#failed) has a script that keeps it.
- **The time of a quiz is up.** [When the time is up](#time) says how to send what there is.

### When a recording stops by itself {#stops}

What is recorded is kept, in each of these cases:

- The time is at `max-seconds`.
- The microphone goes away, or a phone call takes it.
- On a phone, the person locks it, or the page is hidden. On a laptop, the recording goes on in another tab.
- The person presses the button of your form. The recording stops, and then goes with the form.
- Another `ubc-record` on the page starts to record or play. Only one does so at a time.
- Your app disables the field, or the `<fieldset>` around it. A form does not post a disabled field, so enable it again before you send.

### When a person leaves the page {#leave}

The browser asks before the page closes with a recording that is not sent. We think that an iPhone does not ask, and we did not test it.

A recording is not kept over a reload. A voice on a shared computer is private.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

<a id="tested"></a>

The program tests the three layouts with a pretend microphone. It uses the keyboard, light and dark, large text, and the window of a phone and a laptop. It runs the axe checker on each state.

- A keyboard records, listens and sends, and the focus is on the next thing to press.
- A keyboard is enough in each layout, and the focus is never lost. A key that is held down is one press.
- A screen reader hears the time only at the start, near the end and at the end. Silence is said too.
- A required answer stops an empty form in words, and the focus goes to *Record*.
- With no microphone, a keyboard is enough to choose a file, and the form posts it.
- At the most takes, words say to remove one.
- In `takes`, *Listen*, *Pause* and *Remove* name their take for a screen reader.
- Each state fits and is clear at 390 px and at 1280 px, in light and in dark.

One person tried it with a real microphone on a laptop. We did not test a real voice on a phone, the real Safari, or a real screen reader. A locked phone and a phone call were only pretend too. Try your page on a phone before a class depends on it.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The input is an ordinary file field. So a person can choose a file, and the form posts it.

- Such a file has no length. It can be longer than `max-seconds`, and of another kind.
- The page does not jump when the script comes.

## Limits {#limits}

- It records no video, and cannot cut a recording.
- The recording goes with the form. So it has no progress bar, and no *Try again* for sending.
- A recording has at most `max-seconds`, and at least 1 second.
- `takes` keeps at most `max-takes` recordings, and the form posts one.
- Only one `ubc-record` on a page records or plays at a time.
- A recording is not kept over a reload.
- *Listen* is not there for a chosen file of more than 20 MB.
- The words that the element adds are in English. [Your own words](#words) change them.

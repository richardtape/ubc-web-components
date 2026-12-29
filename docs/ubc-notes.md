# Notes on a text `ubc-notes`

Notes that belong to exact words of a text, such as the comments of a reader on an essay. When the text changes, a note finds its words again, or says that they are gone.

Take it for comments on an essay, for peer review, for close reading, and for notes on an interview.

## When not to use it

- For one comment on a whole piece of work, use ordinary paragraphs.
- For a conversation, use [ubc-chat](ubc-chat.md). Nobody can answer a note.
- For the source of a sentence, use [ubc-cite](ubc-cite.md).
- For notes on a picture, it does not work. It knows only words.

## The smallest example

### One note

[Example: One note](examples/notes/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Notes on your essay, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Why do cities stay warm at night?</h1>
    <ubc-notes>
      <article>
        <p>Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight.</p>
      </article>
      <ol>
        <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
          <blockquote>store heat</blockquote>
          <p><b>Question</b> from Dr. Okafor</p>
          <p>Which property of the material matters here? Name it.</p>
        </li>
      </ol>
    </ubc-notes>
  </ubc-app>
</body>
</html>
```

- Write the text in an `<article>`. After it, write an `<ol>` with one `<li>` for each note.
- `data-note` is the id of the note. Each note has its own.
- The `<blockquote>` has the words that the note is about, exactly as they are in the text.
- After it, write who wrote the note and what it says, in paragraphs. Other HTML can stand there too, such as a [ubc-menu](ubc-menu.md) with “Edit” and “Delete”.
- `data-before`, `data-after` and `data-at` say which place it is. [How a note keeps its words](#keep) tells more.
- Escape the words of people in the HTML that your server writes, also in `data-before` and `data-after`. [The server of the whole app](app.md#escape) shows how.

The element marks the words, and puts a button with a number after them. The numbers follow the text, so your list can have any order. Where a note has its place, its quotation is hidden, because the text shows the words.

## Choose a layout

Write `layout` on `ubc-notes`. All other HTML stays the same, so you can change your mind with one word.

- `layout="margin"` is the default. All notes stand beside the text, so a person reads both. In a narrow place, such as a phone, the open note is in a panel at the bottom. Use it for most texts, with a few notes in each paragraph.
- `layout="between"` opens a note below its paragraph. Several can be open, and a button opens all of them. Use it for many notes, and when people compare notes.
- `layout="one"` shows one note at a time, in a panel at the bottom, with “Before” and “Next note”. Use it when a person goes through all the notes in order.

**For a text with many notes in one paragraph, use `between` or `one`.** Beside the text, each note stands below the last one. So a note can stand far below its words.

### Margin, on a laptop

[Example: Margin, on a laptop](examples/notes/margin.html)

margin.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Notes on your essay, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Why do cities stay warm at night?</h1>
    <ubc-notes layout="margin">
      <article>
        <p>Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.</p>
        <p>After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.</p>
        <p>In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.</p>
      </article>
      <ol>
        <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
          <blockquote>store heat</blockquote>
          <p><b>Question</b> from Dr. Okafor</p>
          <p>Which property of the material matters here? Name it.</p>
        </li>
        <li data-note="n2" data-at="101" data-before="ads and roofs take in sunlight. " data-after=" After sunset this heat comes ou">
          <blockquote>Dark materials such as asphalt reflect only a small part of it, so they become very hot.</blockquote>
          <p><b>Well done</b> from Dr. Okafor</p>
          <p>A clear link from cause to effect. This is your strongest sentence.</p>
        </li>
        <li data-note="n3" data-at="132" data-before=" Dark materials such as asphalt " data-after=" of it, so they become very hot.">
          <blockquote>reflect only a small part</blockquote>
          <p><b>Change</b> from Priya</p>
          <p>The word for this is albedo. Look up the number for fresh asphalt.</p>
        </li>
        <li data-note="n4" data-at="310" data-before="they block the view of the sky. " data-after=" In the countryside the ground c">
          <blockquote>Everybody knows that trees fix this.</blockquote>
          <p><b>Change</b> from Dr. Okafor</p>
          <p>This needs a source. How much cooler is a street with trees?</p>
        </li>
      </ol>
    </ubc-notes>
  </ubc-app>
</body>
</html>
```

### Between

[Example: Between](examples/notes/between.html)

between.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Notes on your essay, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Why do cities stay warm at night?</h1>
    <ubc-notes layout="between">
      <article>
        <p>Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.</p>
        <p>After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.</p>
        <p>In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.</p>
      </article>
      <ol>
        <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
          <blockquote>store heat</blockquote>
          <p><b>Question</b> from Dr. Okafor</p>
          <p>Which property of the material matters here? Name it.</p>
        </li>
        <li data-note="n2" data-at="101" data-before="ads and roofs take in sunlight. " data-after=" After sunset this heat comes ou">
          <blockquote>Dark materials such as asphalt reflect only a small part of it, so they become very hot.</blockquote>
          <p><b>Well done</b> from Dr. Okafor</p>
          <p>A clear link from cause to effect. This is your strongest sentence.</p>
        </li>
        <li data-note="n3" data-at="132" data-before=" Dark materials such as asphalt " data-after=" of it, so they become very hot.">
          <blockquote>reflect only a small part</blockquote>
          <p><b>Change</b> from Priya</p>
          <p>The word for this is albedo. Look up the number for fresh asphalt.</p>
        </li>
        <li data-note="n4" data-at="310" data-before="they block the view of the sky. " data-after=" In the countryside the ground c">
          <blockquote>Everybody knows that trees fix this.</blockquote>
          <p><b>Change</b> from Dr. Okafor</p>
          <p>This needs a source. How much cooler is a street with trees?</p>
        </li>
      </ol>
    </ubc-notes>
  </ubc-app>
</body>
</html>
```

### One

[Example: One](examples/notes/one.html)

one.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Notes on your essay, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Why do cities stay warm at night?</h1>
    <ubc-notes layout="one">
      <article>
        <p>Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.</p>
        <p>After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.</p>
        <p>In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.</p>
      </article>
      <ol>
        <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
          <blockquote>store heat</blockquote>
          <p><b>Question</b> from Dr. Okafor</p>
          <p>Which property of the material matters here? Name it.</p>
        </li>
        <li data-note="n2" data-at="101" data-before="ads and roofs take in sunlight. " data-after=" After sunset this heat comes ou">
          <blockquote>Dark materials such as asphalt reflect only a small part of it, so they become very hot.</blockquote>
          <p><b>Well done</b> from Dr. Okafor</p>
          <p>A clear link from cause to effect. This is your strongest sentence.</p>
        </li>
        <li data-note="n3" data-at="132" data-before=" Dark materials such as asphalt " data-after=" of it, so they become very hot.">
          <blockquote>reflect only a small part</blockquote>
          <p><b>Change</b> from Priya</p>
          <p>The word for this is albedo. Look up the number for fresh asphalt.</p>
        </li>
        <li data-note="n4" data-at="310" data-before="they block the view of the sky. " data-after=" In the countryside the ground c">
          <blockquote>Everybody knows that trees fix this.</blockquote>
          <p><b>Change</b> from Dr. Okafor</p>
          <p>This needs a source. How much cooler is a street with trees?</p>
        </li>
      </ol>
    </ubc-notes>
  </ubc-app>
</body>
</html>
```

The width of the element decides about `margin`, and not the width of the window. With ordinary text size, it needs about 820 px to show the notes beside the text.

## How a note keeps its words

A person can change the text after somebody wrote a note. So your app stores these four things with each note:

| In the HTML | In `notes` and in the form | What it is |
|---|---|---|
| `<blockquote>` | `quote` | The words of the note |
| `data-before` | `before` | Up to 32 characters before them. An empty one says that the text starts there. |
| `data-after` | `after` | Up to 32 characters after them. An empty one says that the text ends there. |
| `data-at` | `at` | The place of the first character, from 0 |

When a person [adds a note](#add), the element fills all four. You only store them, and give them back. For a note that your own program makes, `quote` alone is enough when those words stand once in the text.

In all of them, a new line or several spaces count as one space. Between two paragraphs there is one space too.

### How the words are found again

- When the quotation has the same words before and after it as in the note, it is there. If there are several such places, `at` decides.
- When the words beside it changed, the quotation must stand only once in the text. Also, some words beside it must still be the same. The element counts them outward from the quotation, and needs three on the two sides together.
- When the quotation itself changed, also by one letter, the note is lost.

**When the element is not sure, the note is lost.** It then stands at the end, under “Words that are gone”, with its quotation. The person can still read it. When the words come back, the note goes back to them.

### The writer changed the text

[Example: The writer changed the text](examples/notes/gone.html)

gone.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Notes on your essay, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Why do cities stay warm at night?</h1>
    <ubc-notes>
      <article>
        <p>Large cities stay warm at night because they store heat in stone and concrete. During the day, roads and roofs take in sunlight.</p>
        <p>After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. A street with trees is cooler on a summer night.</p>
      </article>
      <ol>
        <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
          <blockquote>store heat</blockquote>
          <p><b>Question</b> from Dr. Okafor</p>
          <p>Which property of the material matters here? Name it.</p>
        </li>
        <li data-note="n4" data-at="310" data-before="they block the view of the sky. " data-after=" In the countryside the ground c">
          <blockquote>Everybody knows that trees fix this.</blockquote>
          <p><b>Change</b> from Dr. Okafor</p>
          <p>This needs a source. How much cooler is a street with trees?</p>
        </li>
      </ol>
    </ubc-notes>
  </ubc-app>
</body>
</html>
```

In rare cases, a note stands on the same words in another place. This happens mostly when the writer removed the sentence of the note, and the same words stand somewhere else.

## Let people add a note

Put a form with `slot="write"` in the element, after the list. Without a form, nobody can add a note.

```html
<form slot="write" method="post" action="/essays/7/notes">
<label>The words that your note is about <input name="quote" required></label>
<ubc-writing name="note" max="500"><label for="note">Your note</label><textarea id="note" name="note" required></textarea></ubc-writing>
<button>Save the note</button>
</form>
```

### With a form

[Example: With a form](examples/notes/write.html)

write.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Notes on your essay, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Why do cities stay warm at night?</h1>
    <ubc-notes layout="margin">
      <article>
        <p>Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.</p>
        <p>After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.</p>
        <p>In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.</p>
      </article>
      <ol>
        <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
          <blockquote>store heat</blockquote>
          <p><b>Question</b> from Dr. Okafor</p>
          <p>Which property of the material matters here? Name it.</p>
        </li>
        <li data-note="n2" data-at="101" data-before="ads and roofs take in sunlight. " data-after=" After sunset this heat comes ou">
          <blockquote>Dark materials such as asphalt reflect only a small part of it, so they become very hot.</blockquote>
          <p><b>Well done</b> from Dr. Okafor</p>
          <p>A clear link from cause to effect. This is your strongest sentence.</p>
        </li>
        <li data-note="n3" data-at="132" data-before=" Dark materials such as asphalt " data-after=" of it, so they become very hot.">
          <blockquote>reflect only a small part</blockquote>
          <p><b>Change</b> from Priya</p>
          <p>The word for this is albedo. Look up the number for fresh asphalt.</p>
        </li>
        <li data-note="n4" data-at="310" data-before="they block the view of the sky. " data-after=" In the countryside the ground c">
          <blockquote>Everybody knows that trees fix this.</blockquote>
          <p><b>Change</b> from Dr. Okafor</p>
          <p>This needs a source. How much cooler is a street with trees?</p>
        </li>
      </ol>
      <form slot="write" method="post" action="/essays/7/notes">
        <label>The words that your note is about <input name="quote" required></label>
        <ubc-writing name="note" max="500"><label for="note">Your note</label><textarea id="note" name="note" required></textarea></ubc-writing>
        <button>Save the note</button>
      </form>
    </ubc-notes>
  </ubc-app>
</body>
</html>
```

This example has no server, so *Save the note* sends nothing.

- **`quote`** is the name of the field for the words. The element fills it and hides it with its label, because the words show above the form.
- **`before`, `after` and `at`** are hidden fields that the element adds and fills. Do not use these names for other fields.
- All other fields are yours, such as `note` here, or a `<select>` for the kind of note. You choose their names.
- The form is hidden until a person chose words. The element also adds “Do not add it” to it.
- The form posts as any form. Your server stores the note, and sends the page again.

### What a person does

- **With a mouse:** select words, then press “Add a note to these words”. Selecting alone opens nothing, because people also select to copy.
- **On a phone:** the same, with a finger. The button stands at the bottom of the window, or at the top when the words are at the bottom.
- **With a keyboard:** press “Add a note”. Go to a sentence with “Next sentence” and “Sentence before”, then press “Choose this sentence”.

After “Add a note”, a press on a sentence takes it too. Half a word at the end of a selection becomes a whole one. In the form, “Start one word later” and “End one word earlier” make the words shorter.

When a person opens another note, the form closes and keeps its words. “Go on with your note” opens it again. A press on “Add a note to these words” opens it again too. The note keeps its first words, and the form says that it is not finished. Escape on a button of the form closes it in the same way. When your app changes the text at that moment, the form keeps its words too.

## What your server must do

**Your app decides who sees which note. The element shows every note that it gets.** A note that you hide with a style or a script is still in the page. So leave it out on the server.

This is the rule of the example server. Change it for your class:

```
function maySee(person, note) {
return person === essay.writer || person === note.by || !!people.get(person)?.isInstructor || !!people.get(note.by)?.isInstructor
```

For each new note, check in this order:

1. The post comes from a page of your app. Without this check, a page on another site can post as the person.
2. The person is signed in. Take the writer of the note from your sign-in, and never from a field.
3. The person may write notes on this text.
4. The quotation is in the text, with each run of white space as one space.
5. The note is not empty, and not too long.
6. `before` and `after` have at most 32 characters, and `at` is a number.

When step 6 fails, store the note without that part. A person cannot mend a hidden field. With no script, these three fields are not there at all.

Store an empty `before` or `after` as an empty text, and not as nothing. Keep the spaces at their ends if you can.

### When you refuse a note

Send the page again, with the words of the person in the fields and the reason beside each one. When `quote` has a value, the element opens the form by itself. If only the note is wrong, write `before`, `after` and `at` as hidden fields too.

### A server to copy

This one needs only Node, and also deletes a note. Change two things before you use it:

- **The sign-in.** The example believes any name in a cookie. Put your own sign-in there.
- **The memory.** The notes are gone when the server stops. Use your database.

server.js:

```js
// An essay, and the notes that people write on its words. Each page of this server works with no script.
// It holds the notes in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'

// The people of this class. Your app has them in its database.
const people = new Map([
  ['sam', { name: 'Sam', isInstructor: false }],
  ['priya', { name: 'Priya', isInstructor: false }],
  ['leo', { name: 'Leo', isInstructor: false }],
  ['okafor', { name: 'Dr. Okafor', isInstructor: true }],
])

const essay = {
  path: '/essays/7',
  writer: 'sam',
  title: 'Why do cities stay warm at night?',
  paragraphs: [
    'Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.',
    'After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.',
    'In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.',
  ],
}

const firstNotes = [
  { id: 'n1', by: 'okafor', kind: 'Question', quote: 'store heat', at: 39, before: 'stay warm at night because they ', after: '. During the day, roads and roof', text: 'Which property of the material matters here? Name it.' },
  { id: 'n2', by: 'okafor', kind: 'Well done', quote: 'Dark materials such as asphalt reflect only a small part of it, so they become very hot.', at: 101, before: 'ads and roofs take in sunlight. ', after: ' After sunset this heat comes ou', text: 'A clear link from cause to effect. This is your strongest sentence.' },
  { id: 'n3', by: 'priya', kind: 'Change', quote: 'reflect only a small part', at: 132, before: ' Dark materials such as asphalt ', after: ' of it, so they become very hot.', text: 'The word for this is albedo. Look up the number for fresh asphalt.' },
  { id: 'n4', by: 'okafor', kind: 'Change', quote: 'Everybody knows that trees fix this.', at: 310, before: 'they block the view of the sky. ', after: ' In the countryside the ground c', text: 'This needs a source. How much cooler is a street with trees?' },
]

/**
 * Who sees a note. This is the rule of this class: change it here for yours.
 * The writer of the essay and an instructor see all notes. Another student sees their own notes, and those of an instructor.
 * Use it before a note goes in a page. A note that you hide with a style or a script is still in the page.
 */
function maySee(person, note) {
  return person === essay.writer || person === note.by || !!people.get(person)?.isInstructor || !!people.get(note.by)?.isInstructor
}

/** A person deletes only their own note. */
const mayDelete = (person, note) => person === note.by

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

// Signs that nobody sees. A note of only these would be empty.
const unseen = /[\p{Default_Ignorable_Code_Point}\p{White_Space}\p{C}\u2800]/gu

/** Each run of white space is one space, as the element reads the text. So a new line in a copied quotation changes nothing. */
const inOneLine = (text) => text.replace(/\s+/g, ' ').trim()
const essayText = inOneLine(essay.paragraphs.join(' '))

const maxQuote = 1000
const maxNote = 500 // the `max` of the box says the same
const maxSide = 32 // the element keeps so many characters on each side of the words

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
function isFromHere({ 'sec-fetch-site': site, origin, host }) {
  return site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app
}

/**
 * The place of the words, from the three hidden fields that the element fills. With no script they are not there.
 * It leaves out what has another form: the note is still good, and the element looks for the only place with its words.
 * An empty side says that the text starts or ends there, so it is not the same as no side.
 */
function placeOf({ before, after, at }) {
  const place = {}
  if (/^\d{1,7}$/.test(at ?? '')) place.at = Number(at)
  if (before !== undefined && before.length <= maxSide) place.before = before
  if (after !== undefined && after.length <= maxSide) place.after = after
  return place
}

/** What is wrong with a note, for each field. The words say what to do. */
function problemsOf(quote, text) {
  const problems = {}
  if (!quote) problems.quote = 'Write the words that your note is about.'
  else if (quote.length > maxQuote) problems.quote = `Choose ${maxQuote.toLocaleString('en')} characters or fewer.`
  // Two computers can write one accent in two ways. NFC makes them equal.
  else if (!essayText.normalize('NFC').includes(quote.normalize('NFC'))) problems.quote = 'These words are not in the essay. Copy them from it, with each comma and full stop.'
  if (!text.replace(unseen, '')) problems.note = 'Write your note.'
  else if (text.length > maxNote) problems.note = `Shorten your note to ${maxNote} characters or fewer.`
  return problems
}

const page = (title, main) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>${title}</h1>
${main}
  </ubc-app>
</body>
</html>`

const back = `<p><a href="${essay.path}">Back to the essay</a></p>`
const problem = (status, title, words, more = back) => ({ status, html: page(title, `<p>${words}</p>\n${more}`) })

const deletePath = (note) => `${essay.path}/notes/${escape(note.id)}/delete`
const nameOf = (id) => escape(people.get(id)?.name ?? 'a person who left')
const linesOf = (note) => note.text.split('\n').filter((line) => line.trim()).map((line) => `<p>${escape(line)}</p>`).join('\n')

function noteItem(person, note) {
  const place = ['at', 'before', 'after'].filter((name) => note[name] !== undefined).map((name) => ` data-${name}="${escape(note[name])}"`).join('')
  return `<li data-note="${escape(note.id)}"${place}>
  <blockquote>${escape(note.quote)}</blockquote>
  <p><b>${escape(note.kind)}</b> from ${nameOf(note.by)}</p>
  ${linesOf(note)}${mayDelete(person, note) ? `\n  <div><a href="${deletePath(note)}" aria-label="Delete your note on: ${escape(note.quote)}">Delete your note</a></div>` : ''}
</li>`
}

/** The form. `typed` is a note that we refused: `{ quote, note, place, problems }`. The fields keep its words, so the person can mend them. */
function writeForm({ quote = '', note = '', place = {}, problems = {} } = {}) {
  const wrong = (name) => (problems[name] ? ` aria-invalid="true" aria-describedby="${name}-problem"` : '')
  const words = (name) => (problems[name] ? `\n  <p class="ubc-error" id="${name}-problem">${problems[name]}</p>` : '')
  const hidden = Object.entries(place).map(([name, value]) => `\n  <input type="hidden" name="${name}" value="${escape(value)}">`).join('')
  // A browser drops the first new line in a textarea. So we write one, and the person keeps theirs.
  return `<form slot="write" method="post" action="${essay.path}/notes">
  <label>The words that your note is about <input name="quote" value="${escape(quote)}" required${wrong('quote')}></label>${words('quote')}
  <ubc-writing name="note" max="${maxNote}"><label for="note">Your note</label><textarea id="note" name="note" required${wrong('note')}>\n${escape(note)}</textarea></ubc-writing>${words('note')}${hidden}
  <button>Save the note</button>
</form>`
}

/** The page of one person: the essay, the notes that this person may see, and the form. */
function essayPage(person, notes, typed) {
  return page(escape(essay.title), `<p>An essay by ${nameOf(essay.writer)}. You are ${nameOf(person)}. <a href="/">Be another person</a></p>
${typed ? '<ubc-message kind="failed">We did not save your note. Your words are still in the form.</ubc-message>\n' : ''}<ubc-notes layout="margin">
<article>
${essay.paragraphs.map((words) => `<p>${escape(words)}</p>`).join('\n')}
</article>
<ol>
${notes.filter((note) => maySee(person, note)).map((note) => noteItem(person, note)).join('\n')}
</ol>
${writeForm(typed)}
</ubc-notes>`)
}

/** The page that asks before a note is gone. */
const deletePage = (note) => page('Delete your note?', `<blockquote>${escape(note.quote)}</blockquote>
${linesOf(note)}
<form method="post" action="${deletePath(note)}">
  <button class="danger">Delete</button>
</form>
<form action="${essay.path}">
  <button class="quiet">Keep it</button>
</form>`)

/** The answer to a person who is not signed in. The sign-in can end while a person writes, so the page gives back the note, and the words that it is about. */
function signInFirst({ quote, note }) {
  const kept = (id, label, words) => (words ? `<label for="${id}">${label}</label>\n<textarea id="${id}" readonly>\n${escape(words)}</textarea>\n` : '')
  const typed = kept('kept-quote', 'The words that your note is about', quote) + kept('kept-note', 'Your note', note)
  return problem(401, 'Sign in first', 'Nothing has changed.', `${typed && '<p>Copy your words, and write the note again after you sign in.</p>\n'}${typed}<p><a href="/">Sign in</a></p>`)
}

/** `list` has the first notes. The person who wrote a note is `by`: it comes from the sign-in, and never from a field of the form. */
export function makeNotes(list = firstNotes) {
  const notes = new Map(list.map((note) => [note.id, { ...note }]))

  function add(person, fields) {
    const quote = inOneLine(fields.quote ?? '')
    const text = (fields.note ?? '').replace(/\r\n?/g, '\n') // a form sends each new line as two characters, and the page counts one
    const problems = problemsOf(quote, text)
    const place = placeOf(fields)
    if (Object.keys(problems).length) {
      // The place belongs to the words. When the words are wrong, the person chooses them again.
      return { status: 422, html: essayPage(person, [...notes.values()], { quote: fields.quote, note: text, place: problems.quote ? {} : place, problems }) }
    }
    const id = randomUUID()
    notes.set(id, { id, by: person, kind: 'Note', quote, text, ...place })
    return { status: 303, location: essay.path }
  }

  return {
    all: () => [...notes.values()],

    /** `person` is who is signed in. It gives `{ status, html, location }`. */
    answer(person, { method, path, headers, fields }) {
      // First where a post comes from, then who the person is, then what they may do.
      if (method === 'POST' && !isFromHere(headers)) return problem(403, 'This did not come from our page', 'Nothing has changed.')
      if (!people.has(person)) return signInFirst(fields)
      if (method !== 'GET' && method !== 'POST') return problem(405, 'We cannot do that here', 'Nothing has changed.')

      if (path === essay.path && method === 'GET') return { status: 200, html: essayPage(person, [...notes.values()]) }
      // A refused note has this address. So a person can come here with no post, as from the address bar.
      if (path === `${essay.path}/notes`) return method === 'POST' ? add(person, fields) : { status: 303, location: essay.path }

      const id = path.startsWith(`${essay.path}/notes/`) && /\/([\w-]+)\/delete$/.exec(path)?.[1]
      const note = notes.get(id)
      // The same answer for a note of another person as for no note. So nobody learns which notes there are.
      if (!note || !mayDelete(person, note)) return problem(404, 'There is no such page', 'Perhaps the note is already deleted.')
      if (method === 'GET') return { status: 200, html: deletePage(note) }
      notes.delete(id)
      return { status: 303, location: essay.path }
    },
  }
}

/** Reads an ordinary form. A form of this app is short, so a very long one is refused: then it gives undefined.
 * It reads a long one to its end, and keeps none of it, because a browser shows the answer only after it has sent everything. Node ends a request after 5 minutes. */
async function readForm(request) {
  let body = ''
  let isLong = false
  for await (const piece of request.setEncoding('utf8')) {
    if (!isLong) body += piece
    if (body.length > 100_000) [isLong, body] = [true, '']
  }
  return isLong ? undefined : Object.fromEntries(new URLSearchParams(body))
}

// Put the sign-in of your app in place of these two. This stand-in believes any name, and proves nothing.
const personOf = (request) => /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
const signInPage = page('Who are you?', `<form method="post" action="/sign-in">
${[...people].map(([id, { name }]) => `<button class="quiet" name="person" value="${escape(id)}">${escape(name)}</button>`).join('\n')}
</form>`)

/** The server, with the rules of `makeNotes`. */
export function makeServer(notes) {
  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))

  return createServer(async (request, response) => {
    // All of the work is in this `try`, the sign-in too. A fault outside it, as when the database is away, ends the server for everyone.
    try {
      // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
      // No page of another address can show this one in a frame, so nobody can lead a person to press Delete there.
      response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
      const url = URL.parse(request.url, 'http://localhost')
      if (!url) return response.writeHead(400).end()
      const { pathname: path } = url
      const { method, headers } = request
      if (ui.has(path)) return response.writeHead(200, { 'content-type': `${kinds[extname(path)]}; charset=utf-8` }).end(ui.get(path))

      let fields = {}
      try {
        if (method === 'POST') fields = await readForm(request)
      } catch {
        return response.destroy() // the browser went away while it sent the form
      }

      let answer
      if (!fields) answer = problem(413, 'This is too long', 'We did not save it. Go back, and make it shorter.')
      else if (path === '/' && method === 'GET') answer = { status: 200, html: signInPage }
      else if (path === '/sign-in' && method === 'POST' && isFromHere(headers)) {
        if (people.has(fields.person)) response.setHeader('set-cookie', `person=${fields.person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
        answer = { status: 303, location: people.has(fields.person) ? essay.path : '/' }
      } else answer = notes.answer(personOf(request), { method, path, headers, fields })

      const { status, html = '', location } = answer
      // `no-store`: the page is for one person, and Back must not show it to the next one.
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...(location && { location }) }).end(html)
    } catch (error) {
      // A fault of our own. The log has all of it, and the person learns only that it went wrong.
      console.error(error)
      if (response.headersSent) return response.destroy() // a part of the answer is on its way, so there can be no other
      const { status, html } = problem(500, 'Something went wrong', 'Go back, and look at the essay.')
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html)
    }
  })
}

function start() {
  const server = makeServer(makeNotes())
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}`))
}

// Only `node server.js` starts it. An import, as in a test, gets the rules alone.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) start()
```

## With a script

Set `notes` to show notes from a script. It is the whole list each time:

- `id`, `quote` and `text` must be there. A new line in `text` starts a new paragraph.
- `before`, `after` and `at` keep the place.
- `by` is who wrote it, and `kind` is a word such as “Question”. `lang` is the language of `text`.

All of these show as words, and never as HTML. A note that is not in the new list goes away. When the list is wrong, the console says so, and the last notes stay.

In the `<li>` of a note that is there already, `notes` writes only the `<blockquote>` and the `<p>` that are its direct children. Your other parts stay, such as a form or a menu. So do not put a `<p>` of your own there. Put it in a `<div>`.

For a part of your own in a new note, such as a menu, make its `<li>` first. Give it `data-note` with the id, put your part in it, and append it to the `<ol>`. Then set `notes`.

**Do not draw the `<li>` with a framework, such as React.** A layout moves an `<li>` out of the `<ol>`, and then the framework cannot remove it. Set `notes`.

After a script deletes a note, move the focus, for example to a message that says so. If you do not, a person with a keyboard loses their place.

### Send a new note with a script

Listen for `submit`, as for any form. Do these things in order:

1. Keep what the form holds now. Say that you are saving, and take no second press on *Save*.
2. When your server saved the note, compare the form with what you sent. A person can write more while they wait.
3. Set `notes` to the new list.
4. **If the form still holds what you sent, call `form.reset()`.** The form then closes and is empty. If it holds something else, do not call it, or those words are gone. Say that they are not saved yet.
5. When it failed, do not call it. Say so, and the words stay.

### Sent with a script

[Example: Sent with a script](examples/notes/send.html)

send.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Notes on your essay, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="send.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Why do cities stay warm at night?</h1>
    <ubc-message id="saved" kind="saved" hidden>Your note is saved.</ubc-message>
    <ubc-notes layout="between">
      <article>
        <p>Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.</p>
        <p>After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.</p>
        <p>In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.</p>
      </article>
      <ol>
        <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
          <blockquote>store heat</blockquote>
          <p><b>Question</b> from Dr. Okafor</p>
          <p>Which property of the material matters here? Name it.</p>
        </li>
        <li data-note="n2" data-at="101" data-before="ads and roofs take in sunlight. " data-after=" After sunset this heat comes ou">
          <blockquote>Dark materials such as asphalt reflect only a small part of it, so they become very hot.</blockquote>
          <p><b>Well done</b> from Dr. Okafor</p>
          <p>A clear link from cause to effect. This is your strongest sentence.</p>
        </li>
        <li data-note="n3" data-at="132" data-before=" Dark materials such as asphalt " data-after=" of it, so they become very hot.">
          <blockquote>reflect only a small part</blockquote>
          <p><b>Change</b> from Priya</p>
          <p>The word for this is albedo. Look up the number for fresh asphalt.</p>
        </li>
        <li data-note="n4" data-at="310" data-before="they block the view of the sky. " data-after=" In the countryside the ground c">
          <blockquote>Everybody knows that trees fix this.</blockquote>
          <p><b>Change</b> from Dr. Okafor</p>
          <p>This needs a source. How much cooler is a street with trees?</p>
        </li>
      </ol>
      <form slot="write" method="post" action="/essays/7/notes">
        <label>The words that your note is about <input name="quote" required></label>
        <ubc-writing name="note" max="500"><label for="note">Your note</label><textarea id="note" name="note" required></textarea></ubc-writing>
        <ubc-message id="failed" kind="failed" hidden>We could not save your note. Your words are still here. Try once more.</ubc-message>
        <ubc-message id="newer" kind="info" hidden>Your note is saved. You wrote more after that, and it is not saved yet.</ubc-message>
        <button>Save the note</button>
        <p id="sending" role="status"></p>
      </form>
    </ubc-notes>
  </ubc-app>
</body>
</html>
```

send.js:

```js
// The script of an app. It sends a new note with no new page. Then it shows the list of notes that the server gives back.
const notes = document.querySelector('ubc-notes')
const form = notes.querySelector('form[slot="write"]') // a menu in a note has a form too
const save = form.querySelector('button:not([type="button"])')
const sending = document.getElementById('sending')
const saved = document.getElementById('saved')
const newer = document.getElementById('newer')
const failed = document.getElementById('failed')
const read = () => new URLSearchParams(new FormData(form)).toString()

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (save.ariaDisabled) return // it is on its way
  save.ariaDisabled = 'true'
  sending.textContent = 'Saving your note…'
  saved.hidden = newer.hidden = failed.hidden = true
  const sent = read()
  let list
  try {
    const answer = await fetch(form.getAttribute('action'), { method: 'POST', headers: { accept: 'application/json' }, body: new URLSearchParams(sent) })
    // Only 201 says that it is saved. A sign-in page, for example, comes with 200.
    if (answer.status === 201) list = await answer.json()
  } catch {
    // The connection broke. There is no list, so the person learns that it failed.
  }
  save.ariaDisabled = null
  sending.textContent = ''
  if (!list) {
    failed.hidden = false
    return
  }
  // A person can write more, or begin another note, while this one is on its way. Those words must stay.
  const isSame = read() === sent
  notes.notes = list // all the notes that this person may see
  if (isSame) form.reset() // the form closes, and its words go
  saved.hidden = !isSame
  newer.hidden = isSame
})
```

This example acts as if a server had saved the note. Its script needs a server that answers 201, with the list of notes as JSON. The server above answers only with pages.

### Know which note a person opens

The event `ubc-note-open` says that a person opened a note, for example to mark it as read. Its `event.detail.id` is the id as text, also when you gave a number. “Open all notes” sends no event.

### When your script changes the text

Change the text in the `<article>` at any time. The element then looks for the words again. Write whole paragraphs again, and not a part of one. [Limits](#limits) says why.

## Change the words

The words of the element are in English. Give your own with `words`, such as `element.words = { add: 'Ajouter une note' }`. A name that you leave out keeps its English words.

The count of characters in the form comes from [ubc-writing](ubc-writing.md), and it is in English.

| Name | Without a change |
|---|---|
| `add` | Add a note |
| `goOn` | Go on with your note |
| `openAll` | Open all notes |
| `closeAll` | Close all notes |
| `count` | {count} notes, or 1 note |
| `none` | No notes yet |
| `number` | Note {number}, on: {quote} |
| `from` | from {by}, or From {by} |
| `close` | Close |
| `gone` | Words that are gone |
| `whyGone` | The text changed. These notes stay, but they have no place now. |
| `step` | Note {number} of {count} |
| `before` | Before |
| `next` | Next note |
| `finish` | Finish |
| `addHere` | Add a note to these words |
| `choose` | Choose the sentence that your note is about. You can make it shorter next. |
| `sentenceBefore` | Sentence before |
| `nextSentence` | Next sentence |
| `chooseThis` | Choose this sentence |
| `stop` | Stop |
| `about` | Your note on |
| `unfinished` | This note is not finished. |
| `startLater` | Start one word later |
| `endEarlier` | End one word earlier |
| `cancel` | Do not add it |
| `notThere` | These words are not in the text now. Choose them again. |
| `chooseAgain` | Choose the words again |

The element fills in a name in `{}`. Your own `count` is the same for one note and for many, so write words that fit both.

## With no script

A person sees the text, and then all the notes with their quotations. There are no numbers and no marks in the text. The form shows below the notes, with a field for the words. The person copies the words into it, and the form posts.

Then your server gets no place. If those words stand more than once in the text, the note is later under “Words that are gone”.

On paper, all notes print: below the text, or below their paragraphs with `between`.

## Limits

- When a script writes a shorter text into the same text node, the old end can still show after a number. So write the whole paragraph again: `paragraph.replaceWith(newParagraph)`.
- The numbers are in the `<article>`. If your app saves the HTML of the article, it saves the numbers too. Save your own text.
- In the form, a person can make the words shorter and not longer. To get more words, they select again.
- “Add a note” takes a point for the end of a sentence, also after “Dr.”. A selection has no such limit.
- While a person writes, a selection in the text gives no button. So a person can copy words into their note.
- In `margin`, the form stands at its words, and covers the notes there until it closes.
- When the text is in a shadow root of your app, a selection gives no button.
- There are no answers to a note, and no notes on a picture.
- It does not show the new notes of other people by itself. Your app sets `notes` again.

## Keyboard and screen reader

- Each number is a button with a name, such as “Note 3, on: reflect only a small part”.
- A press on it opens the note, and the focus goes there. Escape or *Close* closes it, and the focus goes back to the number.
- In `one`, the focus stays on “Next note”, and a screen reader gets the words of the note.
- In a field with words, Escape closes nothing, also in a field of your own in a note. So nobody loses sight of their work by habit.
- In a browser that cannot mark the words, the numbers alone show the places.

### What we tested, and what not

Our tests use Chromium, Firefox and WebKit. They cover the keyboard, the mouse, large text, light and dark, forced colours and paper. They cover the width of a phone and of a laptop, and run the axe checker. In the tests of a phone, a script selects the words, and only in Chromium and WebKit.

One person tried it on a real phone. Nobody has tried it with a real screen reader. We also did not test it on a projector, with React, or with a page that reads from right to left. Try your page there before a class depends on it.

## How it works

Notes that belong to exact words of a text, such as the comments of a reader.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.layout = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `layout` | `'margin' \| 'between' \| 'one'` | Where the notes show. "margin": beside the words. "between": below the paragraph. "one": one at a time. The default is "margin". |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `notes` | `{ id: string \| number; quote: string; text: string; before?: string \| null; after?: string \| null; at?: number \| null; by?: string \| null; kind?: string \| null; lang?: string \| null }[]` | All the notes, for an app that draws with a script. They take the place of the list in the HTML. Each one is `{ id, quote, text }`. It can have `before` and `after` (the words around the quotation), `at` (its place in the text), `by`, `kind` and `lang`. An item that is in the HTML too keeps its `<li>`. Only the `<blockquote>` and the `<p>` that are its children change. Its other parts, such as a form or a menu, stay. When the list or a note in it is not right, it warns, and the last notes stay. |
| `words` | `NoteWords` | The app's own words, by name. Without a name, the English words stay. A name in `{}`, such as `{count}`, is filled in. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-note-open` | `CustomEvent<{ id: string }>` | A person opened a note. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The text in an `<article>`, then an `<ol>` with an `<li data-note="…">` for each note. |
| `write` | A `<form>` with a field `quote`, so people can add a note. The element fills `quote`, `before`, `after` and `at`. After a script sent the words, call `form.reset()`. |

### Words

Set `words` in a script, with only the names that you change. These are the names, and what we say.

A second one is for one note, or for a note with no `kind`. A name in `{}` is filled in.

| Name | Our words |
|---|---|
| `add` | Add a note |
| `goOn` | Go on with your note |
| `openAll` | Open all notes |
| `closeAll` | Close all notes |
| `count` | {count} notes<br>1 note |
| `none` | No notes yet |
| `number` | Note {number}, on: {quote} |
| `from` | from {by}<br>From {by} |
| `close` | Close |
| `gone` | Words that are gone |
| `whyGone` | The text changed. These notes stay, but they have no place now. |
| `step` | Note {number} of {count} |
| `before` | Before |
| `next` | Next note |
| `finish` | Finish |
| `addHere` | Add a note to these words |
| `choose` | Choose the sentence that your note is about. You can make it shorter next. |
| `sentenceBefore` | Sentence before |
| `nextSentence` | Next sentence |
| `chooseThis` | Choose this sentence |
| `stop` | Stop |
| `about` | Your note on |
| `unfinished` | This note is not finished. |
| `startLater` | Start one word later |
| `endEarlier` | End one word earlier |
| `cancel` | Do not add it |
| `notThere` | These words are not in the text now. Choose them again. |
| `chooseAgain` | Choose the words again |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

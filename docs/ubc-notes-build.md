# Notes on a text: build with it `ubc-notes`

## The smallest example {#smallest}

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

## Layouts {#layouts}

Write `layout` on `ubc-notes`. All other HTML stays the same, so you can change your mind with one word.

- `layout="margin"` is the default. All notes stand beside the text, so a person reads both. In a narrow place, such as a phone, the open note is in a panel at the bottom. Use it for most texts, with a few notes in each paragraph.
- `layout="between"` opens a note below its paragraph. Several can be open, and a button opens all of them. Use it for many notes, and when people compare notes.
- `layout="one"` shows one note at a time, in a panel at the bottom, with “Before” and “Next note”. Use it when a person goes through all the notes in order.

**For a text with many notes in one paragraph, use `between` or `one`.** Beside the text, each note stands below the last one. So a note can stand far below its words.

### Margin, on a laptop

[Example: Margin, on a laptop](examples/notes/margin.html)

[margin.html](code/notes/margin.html.txt): the whole file, 2,458 characters.

### Between

[Example: Between](examples/notes/between.html)

[between.html](code/notes/between.html.txt): the whole file, 2,459 characters.

### One

[Example: One](examples/notes/one.html)

[one.html](code/notes/one.html.txt): the whole file, 2,455 characters.

The width of the element decides about `margin`, and not the width of the window. With ordinary text size, it needs about 820 px to show the notes beside the text.

On paper, all notes print: below the text, or below their paragraphs with `between`.

## Data and events {#data}

The notes are in the HTML that your server writes, or a script sets them in `notes`. Each note has four things that say where its words are.

The element has one event, `ubc-note-open`. It says [which note a person opens](#open).

### How a note keeps its words {#keep}

A person can change the text after somebody wrote a note. So your app stores these four things with each note:

| In the HTML | In `notes` and in the form | What it is |
|---|---|---|
| `<blockquote>` | `quote` | The words of the note |
| `data-before` | `before` | Up to 32 characters before them. An empty one says that the text starts there. |
| `data-after` | `after` | Up to 32 characters after them. An empty one says that the text ends there. |
| `data-at` | `at` | The place of the first character, from 0 |

When a person [adds a note](#add), the element fills all four. You only store them, and give them back. For a note that your own program makes, `quote` alone is enough when those words stand once in the text.

In all of them, a new line or several spaces count as one space. Between two paragraphs there is one space too.

[How the words are found again](#find) says what the element does after a change.

### Let people add a note {#add}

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

[write.html](code/notes/write.html.txt): the whole file, 2,808 characters.

This example has no server, so *Save the note* sends nothing.

- **`quote`** is the name of the field for the words. The element fills it and hides it with its label, because the words show above the form.
- **`before`, `after` and `at`** are hidden fields that the element adds and fills. Do not use these names for other fields.
- All other fields are yours, such as `note` here, or a `<select>` for the kind of note. You choose their names.
- The form is hidden until a person chose words. The element also adds “Do not add it” to it.
- The form posts as any form. Your server stores the note, and sends the page again.

### What a person does {#person}

- **With a mouse:** select words, then press “Add a note to these words”. Selecting alone opens nothing, because people also select to copy.
- **On a phone:** the same, with a finger. The button stands at the bottom of the window, or at the top when the words are at the bottom.
- **With a keyboard:** press “Add a note”. Go to a sentence with “Next sentence” and “Sentence before”, then press “Choose this sentence”.

After “Add a note”, a press on a sentence takes it too. Half a word at the end of a selection becomes a whole one. In the form, “Start one word later” and “End one word earlier” make the words shorter.

When a person opens another note, the form closes and keeps its words. “Go on with your note” opens it again. A press on “Add a note to these words” opens it again too. The note keeps its first words, and the form says that it is not finished. Escape on a button of the form closes it in the same way. When your app changes the text at that moment, the form keeps its words too.

### With a script {#script}

Set `notes` to show notes from a script. It is the whole list each time:

- `id`, `quote` and `text` must be there. A new line in `text` starts a new paragraph.
- `before`, `after` and `at` keep the place.
- `by` is who wrote it, and `kind` is a word such as “Question”. `lang` is the language of `text`.

All of these show as words, and never as HTML. A note that is not in the new list goes away. When the list is wrong, the console warns, and the last notes stay.

In the `<li>` of a note that is there already, `notes` writes only the `<blockquote>` and the `<p>` that are its direct children. Your other parts stay, such as a form or a menu. So do not put a `<p>` of your own there. Put it in a `<div>`.

For a part of your own in a new note, such as a menu, make its `<li>` first. Give it `data-note` with the id, put your part in it, and append it to the `<ol>`. Then set `notes`.

**Do not draw the `<li>` with a framework, such as React.** A layout moves an `<li>` out of the `<ol>`, and then the framework cannot remove it. Set `notes`.

After a script deletes a note, move the focus, for example to a message that says so. If you do not, a person with a keyboard loses their place.

### Send a new note with a script {#send}

Listen for `submit`, as for any form. Do these things in order:

1. Keep what the form holds now. Say that you are saving, and take no second press on *Save*.
2. When your server saved the note, compare the form with what you sent. A person can write more while they wait.
3. Set `notes` to the new list.
4. **If the form still holds what you sent, call `form.reset()`.** The form then closes and is empty. If it holds something else, do not call it, or those words are gone. Say that they are not saved yet.
5. When it failed, do not call it. Say so, and the words stay.

### Sent with a script

[Example: Sent with a script](examples/notes/send.html)

[send.html](code/notes/send.html.txt): the whole file, 3,258 characters.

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

This example acts as if a server had saved the note. Its script needs a server that answers 201, with the list of notes as JSON. [The server to copy](#example) answers only with pages.

### Know which note a person opens {#open}

The event `ubc-note-open` says that a person opened a note, for example to mark it as read. Its `event.detail.id` is the id as text, also when you gave a number. “Open all notes” sends no event.

### When your script changes the text {#change}

Change the text in the `<article>` at any time. The element then looks for the words again. Write whole paragraphs again, and not a part of one. [Limits](#limits) says why.

### Change the words {#words}

The words of the element are in English. Give your own with `words`, such as `element.words = { add: 'Ajouter une note' }`. A name that you leave out keeps its English words.

The count of characters in the form comes from [ubc-writing](ubc-writing.md), and it is in English.

The element fills in a name in `{}`. Your own `count` is the same for one note and for many, so write words that fit both.

[The reference](ubc-notes-reference.md#word-names) has each name with our words.

## What your server does {#server}

**Your app decides who sees which note. The element shows every note that it gets.** A note that you hide with a style or a script is still in the page. So leave it out on the server.

Escape the words of people in the HTML that your server writes. [The smallest example](#smallest) says where.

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

### When you refuse a note {#refused}

Send the page again, with the words of the person in the fields and the reason beside each one. When `quote` has a value, the element opens the form by itself. If only the note is wrong, write `before`, `after` and `at` as hidden fields too.

### A server to copy {#example}

This one needs only Node, and also deletes a note. Change two things before you use it:

- **The sign-in.** The example believes any name in a cookie. Put your own sign-in there.
- **The memory.** The notes are gone when the server stops. Use your database.

[server.js](code/notes/server.js.txt): the whole file, 16,589 characters.

## When things go wrong {#wrong}

- **The text changes.** A note finds its words again, or it stands under “Words that are gone”. [How the words are found again](#find) has the rules.
- **Your server refuses a note.** [When you refuse a note](#refused) says what to send.
- **A script cannot save a note.** [Send a new note with a script](#send) says how the words of the person stay.
- **The list in `notes` is wrong.** The console warns, and the last notes stay.
- **The HTML has a mistake.** An unknown `layout` warns, and gives `margin`. A note with no `data-note` warns, and still has its place.
- **A name in `words` is wrong.** The console warns.
- **The script does not load.** [Without the script](#no-script) says what a person sees, and what your server gets.

### How the words are found again {#find}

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

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

<a id="tested"></a>

The tests cover the keyboard, the mouse, large text, light and dark, forced colours and paper. They cover the width of a phone and of a laptop, and run the axe checker. In the tests of a phone, a script selects the words, and only in Chromium and WebKit.

<a id="access"></a>

- Each number is a button with a name, such as “Note 3, on: reflect only a small part”.
- A press on it opens the note, and the focus goes there. Escape or *Close* closes it, and the focus goes back to the number.
- In `one`, the focus stays on “Next note”, and a screen reader gets the words of the note.
- In a field with words, Escape closes nothing, also in a field of your own in a note. So nobody loses sight of their work by habit.
- In a browser that cannot mark the words, the numbers alone show the places.
- With the keyboard alone, a person chooses a sentence, makes it shorter and posts it, in each layout.
- Escape and “Stop” end choosing, and the focus goes back.
- A person can reach the button of a selection with the keyboard.
- “Open all notes” opens each one, and then closes each one, by keyboard.
- In forced colours, the words have an underline, and the open number differs from the others.
- With text of 200% at 320 px, nothing goes off the side.

One person tried it on a real phone. We also did not test it on a projector, with React, or with a page that reads from right to left. Try your page there before a class depends on it.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

A person sees the text, and then all the notes with their quotations. There are no numbers and no marks in the text. The form shows below the notes, with a field for the words. The person copies the words into it, and the form posts.

Then your server gets no place. If those words stand more than once in the text, the note is later under “Words that are gone”.

## Limits {#limits}

- When a script writes a shorter text into the same text node, the old end can still show after a number. So write the whole paragraph again: `paragraph.replaceWith(newParagraph)`.
- The numbers are in the `<article>`. If your app saves the HTML of the article, it saves the numbers too. Save your own text.
- In the form, a person can make the words shorter and not longer. To get more words, they select again.
- “Add a note” takes a point for the end of a sentence, also after “Dr.”. A selection has no such limit.
- While a person writes, a selection in the text gives no button. So a person can copy words into their note.
- In `margin`, the form stands at its words, and covers the notes there until it closes.
- When the text is in a shadow root of your app, a selection gives no button.
- There are no answers to a note, and no notes on a picture.
- It does not show the new notes of other people by itself. Your app sets `notes` again.

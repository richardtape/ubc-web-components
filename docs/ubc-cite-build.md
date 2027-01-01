# Citation: build with it `ubc-cite`

## The smallest example {#smallest}

This is an answer with sources.

Tell the AI to write `[^week3]` after a sentence, or `[^week3:2]` for the second place in that source. Give the sources to `ubc-prose` or to `markdownToHtml`. Always write [ubc-sources](ubc-sources.md) after the text.

### Press a number

[Example: Press a number](examples/cite/notes-answer.html)

[notes-answer.html](code/cite/notes-answer.html.txt): the whole file, 4,393 characters.

You do not write `ubc-cite`. [Sources in ubc-prose](ubc-prose-build.md#sources) says which marks become a number.

## Layouts {#layouts}

This element has one layout. The number stands in the line, and the card opens beside it.

## Data and events {#data}

This element has no event. Its data are the sources that you give to `ubc-prose` or to `markdownToHtml`. [The reference of ubc-prose](ubc-prose-reference.md#properties) says what a source has.

### While a reply arrives {#arrives}

Send the sources first when you can. A mark whose source is not there yet is a plain number, and nothing moves when the source comes. When the reply ends without that source, the card says that it was not found.

### A reply that arrives, with one source that comes late

[Example: A reply that arrives, with one source that comes late](examples/cite/streaming.html)

streaming.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A reply that arrives, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="streaming.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>Ask about the notes</h1>
    <p>Why does the ice on a lake melt faster at the end of winter?</p>
    <p><button type="button" id="ask">Ask</button></p>
    <ubc-prose links="/notes" heading="2"><p>The answer comes here. It needs JavaScript.</p></ubc-prose>
    <ubc-sources></ubc-sources>
  </ubc-app>
</body>
</html>
```

streaming.js:

```js
const prose = document.querySelector('ubc-prose')
const ask = document.querySelector('#ask')

// The words and the sources are in the script only for the example. In your app, both come from your server.
const words = `The ice gets darker, and dark things keep more sunlight.[^week3] Puddles on the ice are dark too, so the melting makes itself faster.[^week3:2]

Wind and rain also break up thin ice.[^week5]`
const week3 = { id: 'week3', title: 'Week 3 notes: Ice and light', by: 'Dr. Lee', href: '/notes/3', known: true, places: [{ page: '14' }, { page: '16', quote: 'Ponds of meltwater are darker than the ice around them.', checked: true }] }
const week5 = { id: 'week5', title: 'Week 5 notes: Weather and lakes', by: 'Dr. Lee', href: '/notes/5', known: true, places: [{ page: '3' }] }

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

ask.addEventListener('click', async () => {
  ask.disabled = true
  await customElements.whenDefined('ubc-prose')
  prose.writing = true
  prose.text = ''
  // Send the sources first when you can. Then a mark opens as soon as it is there.
  prose.sources = [week3]
  for (const piece of words.match(/\S+\s*/g)) {
    prose.add(piece)
    await wait(40)
  }
  // This one comes late. Until now its mark is a plain number, and nothing moves when the source is there.
  await wait(600)
  prose.sources = [week3, week5]
  prose.writing = false
  ask.disabled = false
})
```

### The notes of a person {#person}

With `from="person"`, a mark opens the note of that person. The card says nothing about what was checked.

### A draft with notes

[Example: A draft with notes](examples/cite/footnotes.html)

[footnotes.html](code/cite/footnotes.html.txt): the whole file, 2,171 characters.

## What your server does {#server}

This element sends nothing. Your server gives the sources, and says what it checked.

Give a `key` when the page must work without the script. Give one too when a page has more than one answer, and a different one to each.

### What the card says {#trust}

The card has the same words as the list. They come from your app and never from the text, so an AI cannot write them. [See what each sentence means](ubc-sources-build.md#trust).

Before you set `checked`, look for the quotation in the source on your server: `quoteIsIn(quote, sourceText)`. It ignores only spaces, the ends of lines, the style of quotation marks and dashes, and signs that nobody sees. When it is not sure, the answer is `false`.

- The quotation starts and ends where a word or a number does. So “The model can” is not in “The model can’t”, and “5%” is not in “0.5%”.
- It does not know what the words mean. A “not” can stand just before or after the quotation. Ask the AI for whole sentences.
- Capitals count: “5 mW” is not “5 MW”. Only the first letter of the quotation can have another size.
- One “…” at the start or the end of the quotation is left out.
- In Chinese, Japanese, Thai and other writings with no spaces, nobody can see where a word ends. There, the quotation must start and end at a sign such as “。”, or in Thai at a space.
- Beside a sign that it does not know, such as “¬”, the answer is `false`.
- A word that the source splits with a hyphen at the end of a line is not found. This happens in the text of a PDF.
- A quotation of more than 2,000 characters is never found.

## When things go wrong {#wrong}

- **A source is not there yet.** The mark is a plain number. Nothing moves when the source comes.
- **The reply ends without the source.** The card says that it was not found.
- **A source has `checked` and no quotation.** The console warns, and the source is not checked.
- **Two answers have one `key` by mistake.** No mark opens the source of the other answer.
- **The source of an open card goes.** The card closes, and the focus stays at the number.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

This is how the card opens and closes:

<a id="press"></a>

- A press, Enter or Space opens the card. Hover and focus open nothing, so it works the same on a phone.
- The focus stays on the number. Tab goes into the card.
- Escape, the Close button and a second press close the card. Then the focus is on the number.
- Tab past the end of the card closes it, and so does a press elsewhere.
- In the list, “Back” brings the focus to the number.
- A source opens in a new tab, and the link says so. The place of the reader stays.

The program tests these things too:

- The name of a mark begins with its number, and then has its source. The mark says if its card is open.
- Escape closes only the card, and not a dialog around it.
- A mark is 24 by 24 px at 320 px, and two marks do not touch.
- Lines with marks are as far apart as lines without.
- The card is inside the window, and never on its mark.
- With text of 200%, the card fits and scrolls inside, and the Close button stays.
- In forced colours, the mark and the card have an edge.
- The edge of a mark is at 3 to 1, in light, in dark and in a band.
- New words in an open card take no focus away.
- Paper has the numbers and the list, and no open card.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

Without the script, the number is a link to the list. The server must then give a `key`.

- In the list, “Back” returns to the mark.
- When the script comes, it moves no line and no mark.

## Limits {#limits}

- You do not write this tag yourself.
- It is not for a help text or a definition.
- `quoteIsIn` does not know what the words mean. [What the card says](#trust) has all that it cannot find.
- With `from="person"`, the card says nothing about what was checked.

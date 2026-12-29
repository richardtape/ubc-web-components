# Citation `ubc-cite`

The number after a sentence that has a source. A press opens a card with the source and what your app checked.

## When not to use it

- Do not write this tag yourself. [ubc-prose](ubc-prose.md) and `markdownToHtml` write it for each mark in a text.
- Do not use it for a help text or a definition. Write those in the page.

## An answer with sources

Tell the AI to write `[^week3]` after a sentence, or `[^week3:2]` for the second place in that source. Give the sources to `ubc-prose` or to `markdownToHtml`. Always write [ubc-sources](ubc-sources.md) after the text.

### Press a number

[Example: Press a number](examples/cite/notes-answer.html)

notes-answer.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Why ice matters, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>Why does the Arctic warm so fast?</h1>
    <!-- The server wrote these two with the same text and the same options: markdownToHtml(answer, options), then notesToHtml(answer, options). -->
    <ubc-prose><p dir="ltr">Fresh snow sends back most of the sunlight that falls on it.<ubc-cite source="week3"><a id="cite-m12-1" href="#source-m12-1">[1]</a></ubc-cite> The open sea does the opposite: it is dark, so it keeps almost all of that light and warms.<ubc-cite source="week3" place="2"><a id="cite-m12-2" href="#source-m12-1">[1]</a></ubc-cite></p><p dir="ltr">So when the ice melts, more of it melts. Climate scientists call this loop the ice-albedo feedback.<ubc-cite source="reading4"><a id="cite-m12-3" href="#source-m12-2">[2]</a></ubc-cite> It is one reason why the Arctic warms faster than the rest of the world. One page says that it warms four times faster.<ubc-cite source="blog1"><a id="cite-m12-4" href="#source-m12-3">[3]</a></ubc-cite></p><ul dir="ltr"><li>In winter there is little sunlight, so the loop is weak.<ubc-cite source="week3" place="3"><a id="cite-m12-5" href="#source-m12-1">[1]</a></ubc-cite></li><li>Clouds change how much light arrives. That part is harder to measure.<ubc-cite source="week9"><a id="cite-m12-6" href="#source-m12-4">[4]</a></ubc-cite></li></ul></ubc-prose>
    <ubc-sources><section class="ubc-notes" aria-label="About this text, from this app"><h2 lang="en">Sources</h2><ol><li id="source-m12-1" data-source="week3"><p dir="ltr">“<bdi dir="ltr"><a href="/notes/3" rel="noopener noreferrer nofollow" target="_blank">Week 3 notes: Ice and light</a></bdi>” <span lang="en">(opens in a new tab)</span></p><p><span lang="en">By</span> “<bdi dir="ltr">Dr. Lee</bdi>”</p><div class="ubc-place" data-place="1"><p><span lang="en">Page</span> <bdi dir="ltr">14</bdi></p><blockquote dir="ltr">Fresh snow reflects 80 to 90% of the light that reaches it.</blockquote><p class="ubc-trust" lang="en">This quotation is in the source. Check that it supports the sentence.</p><p><a href="#cite-m12-1" aria-label="Back to mark 1, first" lang="en">Back</a></p></div><div class="ubc-place" data-place="2"><p><span lang="en">Page</span> <bdi dir="ltr">15</bdi></p><blockquote dir="ltr">Open water reflects about 6% of sunlight, and takes in the rest.</blockquote><p class="ubc-trust" lang="en">This quotation is in the source. Check that it supports the sentence.</p><p><a href="#cite-m12-2" aria-label="Back to mark 1, second" lang="en">Back</a></p></div><div class="ubc-place" data-place="3"><p><span lang="en">Page</span> <bdi dir="ltr">17</bdi></p><p class="ubc-trust" lang="en">From this app&#39;s own sources. We have not checked that it says this.</p><p><a href="#cite-m12-5" aria-label="Back to mark 1, third" lang="en">Back</a></p></div></li><li id="source-m12-2" data-source="reading4"><p dir="ltr">“<bdi dir="ltr"><a href="/readings/4" rel="noopener noreferrer nofollow" target="_blank">Reading 4: Loops in the climate</a></bdi>” <span lang="en">(opens in a new tab)</span></p><p><span lang="en">By</span> “<bdi dir="ltr">Mei Tanaka and Sam Okafor</bdi>”</p><div class="ubc-place" data-place="1"><p><span lang="en">Page</span> <bdi dir="ltr">2 to 3</bdi></p><p class="ubc-trust" lang="en">From this app&#39;s own sources. We have not checked that it says this.</p><p><a href="#cite-m12-3" aria-label="Back to mark 2" lang="en">Back</a></p></div></li><li id="source-m12-3" data-source="blog1"><p dir="ltr">“<bdi dir="ltr">The fast Arctic</bdi>” <small dir="ltr">(https://example.com/arctic)</small></p><div class="ubc-place" data-place="1"><p class="ubc-trust" lang="en">The AI named this source. Nobody has checked it.</p><p><a href="#cite-m12-4" aria-label="Back to mark 3" lang="en">Back</a></p></div></li><li id="source-m12-4" data-source="week9"><div class="ubc-place" data-place="1"><p class="ubc-trust" lang="en">Source not found. The AI named &quot;week9&quot;.</p><p><a href="#cite-m12-6" aria-label="Back to mark 4" lang="en">Back</a></p></div></li></ol></section></ubc-sources>
  </ubc-app>
</body>
</html>
```

## How it opens and closes

- A press, Enter or Space opens the card. Hover and focus open nothing, so it works the same on a phone.
- The focus stays on the number. Tab goes into the card.
- Escape, the Close button and a second press close the card. Then the focus is on the number.
- Tab past the end of the card closes it, and so does a press elsewhere.
- In the list, “Back” brings the focus to the number.
- A source opens in a new tab, and the link says so. The place of the reader stays.

Without the script, the number is a link to the list. The server must then give a `key`. Give one too when a page has more than one answer, and a different one to each.

## What the card says

The card has the same words as the list. They come from your app and never from the text, so an AI cannot write them. [See what each sentence means](ubc-sources.md#trust).

Before you set `checked`, look for the quotation in the source on your server: `quoteIsIn(quote, sourceText)`. It ignores only spaces, the ends of lines, the style of quotation marks and dashes, and signs that nobody sees. When it is not sure, the answer is `false`.

- The quotation starts and ends where a word or a number does. So “The model can” is not in “The model can’t”, and “5%” is not in “0.5%”.
- It does not know what the words mean. A “not” can stand just before or after the quotation. Ask the AI for whole sentences.
- Capitals count: “5 mW” is not “5 MW”. Only the first letter of the quotation can have another size.
- One “…” at the start or the end of the quotation is left out.
- In Chinese, Japanese, Thai and other writings with no spaces, nobody can see where a word ends. There, the quotation must start and end at a sign such as “。”, or in Thai at a space.
- Beside a sign that it does not know, such as “¬”, the answer is `false`.
- A word that the source splits with a hyphen at the end of a line is not found. This happens in the text of a PDF.
- A quotation of more than 2,000 characters is never found.

## While a reply arrives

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

## The notes of a person

With `from="person"`, a mark opens the note of that person. The card says nothing about what was checked.

### A draft with notes

[Example: A draft with notes](examples/cite/footnotes.html)

footnotes.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>First draft, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>The lake behind the house</h1>
    <p>A first draft by Mei. She wrote the notes.</p>
    <!-- The server wrote this with { from: 'person' }: markdownToHtml(essay, options), then notesToHtml(essay, options). The second gave nothing, because the notes are hers. -->
    <ubc-prose from="person"><p dir="ltr">My grandmother’s house stands beside a lake that freezes each December.<ubc-cite source="lake"><a id="cite-essay-1" href="#source-essay-1">[1]</a></ubc-cite> When the ice goes, dark water takes in the sun, and the lake warms because it is melting.<ubc-cite source="loop"><a id="cite-essay-2" href="#source-essay-2">[2]</a></ubc-cite></p><p dir="ltr">I left out the clouds.<ubc-cite source="clouds"><a id="cite-essay-3" href="#source-essay-3">[3]</a></ubc-cite> They matter, but I could not find a number that I trust.</p><h2 lang="en">Notes</h2><ol><li id="source-essay-1" data-source="lake"><p dir="ltr"><bdi dir="ltr">It froze on 9 December in 2025. My uncle writes the date on the wall of the shed.</bdi></p><div class="ubc-place" data-place="1"><p><a href="#cite-essay-1" aria-label="Back to mark 1" lang="en">Back</a></p></div></li><li id="source-essay-2" data-source="loop"><p dir="ltr"><bdi dir="ltr">Week 3 notes: Ice and light</bdi></p><p><span lang="en">By</span> <bdi dir="ltr">Dr. Lee</bdi></p><div class="ubc-place" data-place="1"><p><span lang="en">Page</span> <bdi dir="ltr">15</bdi></p><p><a href="#cite-essay-2" aria-label="Back to mark 2" lang="en">Back</a></p></div></li><li id="source-essay-3" data-source="clouds"><p dir="ltr"><bdi dir="ltr">Dr. Lee said in class that this is the hardest part.</bdi></p><div class="ubc-place" data-place="1"><p><a href="#cite-essay-3" aria-label="Back to mark 3" lang="en">Back</a></p></div></li></ol></ubc-prose>
    <ubc-sources></ubc-sources>
  </ubc-app>
</body>
</html>
```

## How it works

The mark of a source in a text. `ubc-prose` and `markdownToHtml` write it for `[^week3]`: do not write it yourself.

A press opens a card beside the mark, with the source, the one place that the mark names, and what your app checked. The words are the same as in `ubc-sources`. Hover and focus open nothing. Escape, the Close button and the mark close the card.

While a reply arrives, a mark whose source is not there yet is a plain number. Without the script, a mark is a link to the list.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.source = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `source` | `string` | The id of the source, such as "week3". |
| `place` | `number` | Which place in the source, from 1. The default is 1. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | What `ubc-prose` or the server wrote: the number, as a link to the list. It shows when there is no source to open. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-cite

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-cite-text` | The number in a source mark. | `var(--ubc-color-action)` |
| `--ubc-cite-edge` | The edge of a source mark. Keep it 3 to 1 on the page. | `var(--ubc-color-control)` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-font`, `--ubc-text-m`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts

Use a part only when no named value does what you need. Write `ubc-cite::part(mark)` in your stylesheet.

| Part | What it is |
|---|---|
| `mark` | The button with the number. |
| `card` | The card. |

# AI text: build with it `ubc-prose`

## The smallest example {#smallest}

Here, the server writes the text. Use this way for text that is complete. It works when the script does not load.

1. On the server, write `import { markdownToHtml, notesToHtml } from 'ubc-web-components'`.
2. Put `markdownToHtml(text, options)` inside `ubc-prose`, and nowhere else. Do not escape the HTML again.
3. Put `notesToHtml(text, options)` inside `ubc-sources`, after `ubc-prose`. Give it the same text and the same options.
4. Give the sites and pages that a link can go to: `{ links: ['/notes'] }`.

Do not put `ubc-prose` inside a `p`. The browser then moves the text out of it.

### The server wrote it

[Example: The server wrote it](examples/prose/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Feedback on your essay, Writing course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Writing course">
    <h1>Feedback on your essay</h1>
    <!-- The server wrote what is in ubc-prose, with markdownToHtml(feedback, { heading: 2 }). notesToHtml gave nothing to write. -->
    <ubc-prose><h2 dir="ltr">What works</h2><p dir="ltr">Your first paragraph says <strong>what you will show</strong>. Each part then keeps to it.</p><h2 dir="ltr">What to change</h2><ol dir="ltr"><li>Give the year of the study.</li><li>Say who took part in it.</li></ol></ubc-prose>
    <ubc-sources></ubc-sources>
  </ubc-app>
</body>
</html>
```

The options of `markdownToHtml` are `links`, `heading`, `from`, `sources` and `key`. The first four are the same as on the element: [the reference](ubc-prose-reference.md) has them. In the options, `links` is a list.

The `key` makes the ids unique on the page, such as the id of a message. It has at most 64 letters, digits, `_` and `-`. Without it, a source mark is a number with no link.

[The reference](ubc-prose-reference.md#how) says which parts of Markdown it reads.

## Layouts {#layouts}

This element has one layout. `--ubc-prose-width` sets the widest that a line of text becomes.

For text that you wrote yourself, write ordinary HTML. These two pages do so, and have no `ubc-prose`. [Long text](look.md#text) says how.

### A weekly reading, in ordinary HTML

[Example: A weekly reading, in ordinary HTML](examples/prose/reading.html)

[reading.html](code/prose/reading.html.txt): the whole file, 7,302 characters.

page.css:

```css
/* A page that is only for reading: one column in the middle, larger words, and more space between the lines.
   A line of 32em has about 68 letters. */
:root {
  --ubc-text-s: 1rem;
  --ubc-text-m: 1.125rem;
  --ubc-text-l: 1.625rem;
  --ubc-line-height: 1.6;
  --ubc-prose-width: 32em;
  --ubc-page-width: 32em;
}
```

### Comments on an assignment, in ordinary HTML

[Example: Comments on an assignment, in ordinary HTML](examples/prose/feedback.html)

[feedback.html](code/prose/feedback.html.txt): the whole file, 3,520 characters.

page.css:

```css
/* A page that is only for reading: one column in the middle, larger words, and more space between the lines.
   A line of 32em has about 68 letters. */
:root {
  --ubc-text-s: 1rem;
  --ubc-text-m: 1.125rem;
  --ubc-text-l: 1.625rem;
  --ubc-line-height: 1.6;
  --ubc-prose-width: 32em;
  --ubc-page-width: 32em;
}
```

## Data and events {#data}

This element has no event. A script gives it the text and the sources. The setting `links` says where a link can go.

### A script gives the text {#text}

1. Set `text` to the Markdown.
2. For a text that arrives in pieces, set `writing` first. Call `add(words)` for each piece. Remove `writing` at the end.
3. Do not call `add` on a text that the server wrote. The first call removes that text. Set `text` to all of it first.

### Markdown from a script

[Example: Markdown from a script](examples/prose/from-markdown.html)

from-markdown.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>An answer, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="from-markdown.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>Why does ice matter?</h1>
    <ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
    <ubc-sources></ubc-sources>
  </ubc-app>
</body>
</html>
```

from-markdown.js:

```js
const prose = document.querySelector('ubc-prose')

// Set known only for a source that your app found itself. Set checked only when your server found the quotation in it.
prose.sources = [{ id: 'week3', title: 'Week 3: Ice and light', known: true, places: [{ page: '14' }] }]

// This text is in the script only for the example. In your app, it comes from your server.
prose.text = `# Ice reflects sunlight

Fresh snow sends back *most* of the light that falls on it. Open water keeps it.[^week3] The notes for [week 3](/notes/3) say more.

| Surface | Light that it sends back |
|---|---|
| Fresh snow | 80 to 90% |
| Open water | 6% |

This address is not in \`links\`, so it is words: [a report](https://example.com/report).`
```

### Maths, diagrams and molecules {#maths}

When they are in the text, they are drawn. Put this line in the `head` of the page, beside the line for `theme.css`. Without it, the console warns, and the page can jump.

```html
<link rel="stylesheet" href="/ui/content/content.css">
```

Tell the AI to write them in this way:

- Maths in a line of words: `$x^2$` or `\(x^2\)`. Write no space directly inside the `$` signs. So `$5 and $10` stays as it is.
- Maths on a line of its own: `$$x^2$$` or `\[x^2\]`. It can have more than one line, but no empty line.
- A diagram: a fence with `mermaid`. A molecule: a fence with `smiles`. Write a name after that word, in the same line. Without one, the console warns.

Until its end comes, a fence shows as code. An AI can write a wrong molecule that looks right, so [take SMILES from a database](ubc-molecule-build.md#smallest).

For finished text, `await drawIn(markdownToHtml(text, options))` draws them on your server. [Where the maths is drawn](ubc-formula-build.md#draw) says how. Else the browser of the reader draws them.

### Links and pictures {#links}

A person can press a link only when its address starts with one that you list. This is because an AI can write a link that takes the words of a person to another site.

- List a site, such as `https://ubc.ca`, or a part of it, such as `https://ubc.ca/notes`. This allows that page and the pages below it.
- List the pages of your own app too, such as `/notes`. Do not list `/` when one of your pages does something when it opens, such as `/auth/logout`.
- Any other link shows as its words, and then its whole address.
- After a link to another site stands the name of that site, such as “Read the paper (ubc.ca)”. So a person sees where it goes. It is smaller than brackets in the text.
- A link whose words show another address, or have maths in them, is not a link either.
- Sometimes a link to a page of your own app and the words that touch it read as another address. Then it is not a link.
- A picture shows as its description. It is never loaded.

### Sources {#sources}

The text can cite a source with a mark: `[^week3]`, or `[^week3:2]` for the second place in it. The mark becomes a number, and a press on it opens the source. See [ubc-cite](ubc-cite.md).

Tell the AI to write each id as letters and then a number, or as a number alone. Another id is a mark only when `sources` has it. So `[^a-z]` in an answer about programs stays as it is.

Everything in `ubc-prose` is from the writer. The list of sources, with what your app checked, is in [ubc-sources](ubc-sources.md). Write both, or the marks lead nowhere.

### An answer and its sources

[Example: An answer and its sources](examples/prose/sources.html)

[sources.html](code/prose/sources.html.txt): the whole file, 2,531 characters.

For `from="person"`, the sources are the notes of that person. They stand at the end of the text, under “Notes”, and nothing says what your app checked.

## What your server does {#server}

This element sends nothing. Your server can write the text, and it sets the rules for the text.

- [The smallest example](#smallest) has the steps for `markdownToHtml` and `notesToHtml`.
- List only the addresses that a link can go to. [Links and pictures](#links) has the rules.
- Say what your app checked about a source. [What the list says](ubc-sources-build.md#trust) has the rule for `known` and for `checked`.
- If strangers can write in your app, limit the length of a text on your server. [Limits](#limits) says why.

## When things go wrong {#wrong}

- **The text has HTML.** It shows as words.
- **A link goes to an address that you did not list.** It shows as its words, and then its whole address.
- **The text is too long.** It ends with “…”, and `ubc-sources` says so. [Long texts](#length) has the numbers.
- **A piece cannot be judged yet**, such as half of a link. It waits while `writing` is on. So turn `writing` off at the end of the text.
- **The text has marks, and the page has no `ubc-sources`.** The console warns. Without the script, the marks lead nowhere.
- **A script gives wrong data.** The console warns, and nothing changes.
- **A script calls `add` on a text that the server wrote.** The first call removes that text.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- `#` makes a heading of the level that `heading` says.
- A picture is words, and makes no request.
- Arabic in an English page starts from the right, block by block.
- While words arrive, a selection stays, in the open paragraph and in a finished one.

[ubc-cite](ubc-cite-build.md#keyboard) says how a person opens a source with the keyboard.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

A text that the server wrote is ordinary HTML inside the element. So a person can read it when the script does not load.

- The element changes nothing inside it, until a script sets `text` or calls `add`.
- A source mark is a link to the list, when the server gave a `key`.
- Maths and drawings show when your server drew them. Else their source shows, in the code font.
- A text that a script gives does not show.

## Limits {#limits}

- A person can still write a text that stops a page for many seconds: thousands of pairs of characters that no language uses. Nothing leaks, and then the page works again. If strangers can write in your app, limit the length of a text on your server, and let a presenter remove a message.
- A page in XHTML is not supported. The HTML from `markdownToHtml` is for an ordinary HTML page.
- Do not use `<base href>` for another site in a page with this text. It sends the links to your own pages, and the source marks, to that site.

### Long texts {#length}

Both ways show at most 50,000 characters, about 8,000 words of English. The words of the sources count in it. There are also at most 4,000 different characters and 5,000 elements.

Put a longer reading in an ordinary page. A longer text ends with “…”. Then [ubc-sources](ubc-sources.md) says that the text is too long to show whole.

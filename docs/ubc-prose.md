# AI text `ubc-prose`

Long text that an AI or a person wrote in Markdown, made safe to show. HTML in the text shows as words.

## When not to use it

- Do not use it for text that you wrote yourself. Write ordinary HTML.
- Do not use it for short answers from many people. Use [ubc-cards](ubc-cards.md).
- Do not use another Markdown package for the words of an AI or of a person. Many of them let HTML, pictures and links through.

## The server writes the text

Use this way for text that is complete. It works when the script does not load.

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

The options of `markdownToHtml` are `links`, `heading`, `from`, `sources` and `key`. The first four are the same as below. In the options, `links` is a list.

The `key` makes the ids unique on the page, such as the id of a message. It has at most 64 letters, digits, `_` and `-`. Without it, a source mark is a number with no link.

## A script gives the text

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

## Long texts

Both ways show at most 50,000 characters, about 8,000 words of English. The words of the sources count in it. There are also at most 4,000 different characters and 5,000 elements.

Put a longer reading in an ordinary page. A longer text ends with “…”. Then [ubc-sources](ubc-sources.md) says that the text is too long to show whole.

## Links and pictures

A person can press a link only when its address starts with one that you list. This is because an AI can write a link that takes the words of a person to another site.

- List a site, such as `https://ubc.ca`, or a part of it, such as `https://ubc.ca/notes`. This allows that page and the pages below it.
- List the pages of your own app too, such as `/notes`. Do not list `/` when one of your pages does something when it opens, such as `/auth/logout`.
- Any other link shows as its words, and then its whole address.
- After a link to another site stands the name of that site, such as “Read the paper (ubc.ca)”. So a person sees where it goes. It is smaller than brackets in the text.
- A link whose words show another address, or have maths in them, is not a link either.
- Sometimes a link to a page of your own app and the words that touch it read as another address. Then it is not a link.
- A picture shows as its description. It is never loaded.

## Sources

The text can cite a source with a mark: `[^week3]`, or `[^week3:2]` for the second place in it. The mark becomes a number, and a press on it opens the source. See [ubc-cite](ubc-cite.md).

Tell the AI to write each id as letters and then a number, or as a number alone. Another id is a mark only when `sources` has it. So `[^a-z]` in an answer about programs stays as it is.

Everything in `ubc-prose` is from the writer. The list of sources, with what your app checked, is in [ubc-sources](ubc-sources.md). Write both, or the marks lead nowhere.

### An answer and its sources

[Example: An answer and its sources](examples/prose/sources.html)

sources.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>An answer with sources, Climate course</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate course">
    <h1>Why does ice matter?</h1>
    <!-- The server wrote these two with the same text and the same options: markdownToHtml(answer, options), then notesToHtml(answer, options). -->
    <ubc-prose><p dir="ltr">Ice reflects most of the light that falls on it.<ubc-cite source="week3"><a id="cite-a12-1" href="#source-a12-1">[1]</a></ubc-cite> When it melts, dark water takes its place and keeps the heat.<ubc-cite source="week3" place="2"><a id="cite-a12-2" href="#source-a12-1">[1]</a></ubc-cite></p><p dir="ltr">So a small change becomes larger. One blog says that this makes the Arctic warm four times faster.<ubc-cite source="blog1"><a id="cite-a12-3" href="#source-a12-2">[2]</a></ubc-cite></p></ubc-prose>
    <ubc-sources><section class="ubc-notes" aria-label="About this text, from this app"><h2 lang="en">Sources</h2><ol><li id="source-a12-1" data-source="week3"><p dir="ltr">“<bdi dir="ltr"><a href="/notes/3" rel="noopener noreferrer nofollow" target="_blank">Week 3: Ice and light</a></bdi>” <span lang="en">(opens in a new tab)</span></p><p><span lang="en">By</span> “<bdi dir="ltr">Dr. Lee</bdi>”</p><div class="ubc-place" data-place="1"><p><span lang="en">Page</span> <bdi dir="ltr">14</bdi></p><blockquote dir="ltr">Fresh snow reflects 80 to 90% of the light.</blockquote><p class="ubc-trust" lang="en">This quotation is in the source. Check that it supports the sentence.</p><p><a href="#cite-a12-1" aria-label="Back to mark 1, first" lang="en">Back</a></p></div><div class="ubc-place" data-place="2"><p><span lang="en">Page</span> <bdi dir="ltr">15</bdi></p><p class="ubc-trust" lang="en">From this app&#39;s own sources. We have not checked that it says this.</p><p><a href="#cite-a12-2" aria-label="Back to mark 1, second" lang="en">Back</a></p></div></li><li id="source-a12-2" data-source="blog1"><p dir="ltr">“<bdi dir="ltr">The fast Arctic</bdi>” <small dir="ltr">(https://example.com/arctic)</small></p><div class="ubc-place" data-place="1"><p class="ubc-trust" lang="en">The AI named this source. Nobody has checked it.</p><p><a href="#cite-a12-3" aria-label="Back to mark 2" lang="en">Back</a></p></div></li></ol></section></ubc-sources>
  </ubc-app>
</body>
</html>
```

For `from="person"`, the sources are the notes of that person. They stand at the end of the text, under “Notes”, and nothing says what your app checked.

## Limits

- A person can still write a text that stops a page for many seconds: thousands of pairs of characters that no language uses. Nothing leaks, and then the page works again. If strangers can write in your app, limit the length of a text on your server, and let a presenter remove a message.
- A page in XHTML is not supported. The HTML from `markdownToHtml` is for an ordinary HTML page.
- Do not use `<base href>` for another site in a page with this text. It sends the links to your own pages, and the source marks, to that site.

## More examples

### Comments on your first draft, Climate and society

[Example: Comments on your first draft, Climate and society](examples/prose/feedback.html)

feedback.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Comments on your first draft, Climate and society</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="page.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main>
    <h1>Comments on your first draft</h1>
    <p>For Mei Tanaka, from Dr. Lee. Assignment 1, <cite>Explain one feedback to a friend</cite>.</p>

    <p>Mei, this is a clear draft with a real idea in it. You chose the ice feedback, and you explain it with the frozen lake behind your grandmother’s house. I could see it. Keep that lake.</p>
    <p>The main thing to change is the order. Your best sentence is on the second page, and your reader needs it on the first.</p>

    <aside class="callout">
      <p><strong>What to do next</strong></p>
      <p>Change the three things below and send the second draft by Friday, January 29. You do not need to start again.</p>
    </aside>

    <h2>What works</h2>
    <ul>
      <li><strong>The example is yours.</strong> A friend who has never seen the Arctic can still picture dark water beside white ice.</li>
      <li><strong>You explain the word before you use it.</strong> Albedo arrives after the lake, when I already know why I need it.</li>
      <li><strong>You say what you left out.</strong> One honest line about clouds makes me trust the rest.</li>
    </ul>

    <h2>Three things to change</h2>

    <h3>Start with the loop</h3>
    <p>This is from your second page:</p>
    <blockquote>
      <p>The lake does not only melt because it is warm. It gets warm because it is melting.</p>
    </blockquote>
    <p>That is the whole assignment in two sentences. Move it to the top. Then use the lake to show that it is true.</p>

    <h3>Check what “positive” means</h3>
    <p>On page 3 you write that a positive feedback is <q>good news for the climate</q>. In everyday words that makes sense, but here <mark>positive means only that the change gets larger</mark>. A small edit is enough:</p>
    <blockquote>
      <p>This is a positive feedback, <del>so it is good news for the climate</del> which means that a little melting leads to more.</p>
    </blockquote>

    <h3>Show where the number comes from</h3>
    <p>You say that open water takes in <q>over 90%</q> of the sunlight. That is right, and a reader will want to check it. Do these in order:</p>
    <ol>
      <li>Find the number in the reading for week 3, or in a source of your own.</li>
      <li>Put the author and the year after the sentence, like this: <code>(Author, year)</code>.</li>
      <li>Add the full source to your list at the end.</li>
    </ol>

    <aside class="callout warn">
      <p><strong>One source is missing</strong></p>
      <p>The graph on page 2 has no source. Add one, or take the graph out. I cannot give a final grade to a draft with a picture that is not credited.</p>
    </aside>

    <h2>Where the draft is now</h2>
    <dl>
      <dt>The idea: strong</dt>
      <dd>The loop is correct, and it is complete.</dd>
      <dt>The explanation: nearly there</dt>
      <dd>It will be strong when the loop comes first.</dd>
      <dt>The sources: needs work</dt>
      <dd>Two numbers and one graph need a source.</dd>
    </dl>
    <p>If a comment here is not clear, come to my office hour on Tuesday at 14:00. Bring the draft, and we can move the paragraphs together.</p>
  </main>
</body>
</html>
```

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

### Why ice matters, Climate and society

[Example: Why ice matters, Climate and society](examples/prose/reading.html)

reading.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Why ice matters, Climate and society</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="page.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main>
    <h1>Why ice matters</h1>
    <p>Reading for week 3. It takes about ten minutes.</p>

    <p>Ice is bright, and the sea is dark. That one difference is a large part of why the Arctic warms faster than the rest of the planet. This week we follow the sunlight: where it lands, how much of it goes back to space, and what happens when the ice that sent it back is gone.</p>
    <p>You need two ideas from last week, the energy balance and the greenhouse effect. If either one feels unsure, <a href="#words">start with the words at the end</a>.</p>

    <aside class="callout">
      <p><strong>Before class</strong></p>
      <p>Bring one question that this reading did not answer. We start with those.</p>
    </aside>

    <h2>Bright ice, dark water</h2>
    <p>The share of sunlight that a surface reflects is its <strong>albedo</strong>. A perfect mirror has an albedo of 1. Fresh snow comes close to 0.9. The open sea is near 0.06, so it takes in almost all of the light that reaches it.</p>

    <figure>
      <img src="ice.svg" width="720" height="360" alt="Two equal beams of sunlight. One lands on snow and most of it goes back up. The other lands on open sea and only a thin line goes back.">
      <figcaption>The same sunlight on two surfaces. Each arrow is as wide as its share of the light.</figcaption>
    </figure>

    <p>So when sea ice melts, the surface does not change a little. It changes from one of the brightest on Earth to one of the darkest.</p>

    <div class="table-scroll" role="region" aria-label="How much light each surface reflects" tabindex="0">
      <table>
        <caption>Typical values. The height of the sun changes them too.</caption>
        <thead>
          <tr><th scope="col">Surface</th><th scope="col">Albedo</th><th scope="col">Light it reflects</th><th scope="col">What makes it darker</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Fresh snow</th><td>0.8 to 0.9</td><td>Most</td><td>Age, melting, dust and soot</td></tr>
          <tr><th scope="row">Bare sea ice</th><td>0.5 to 0.7</td><td>More than half</td><td>Ponds of meltwater</td></tr>
          <tr><th scope="row">Desert sand</th><td>0.4</td><td>Less than half</td><td>Rain</td></tr>
          <tr><th scope="row">Conifer forest</th><td>0.1</td><td>Little</td><td>It is dark already</td></tr>
          <tr><th scope="row">Open sea</th><td>0.06</td><td>Very little</td><td>It is dark already</td></tr>
        </tbody>
      </table>
    </div>

    <h2>The loop</h2>
    <p>A <strong>feedback</strong> is a change that comes back to its own cause. Ice gives us the clearest example:</p>
    <ol>
      <li>The air warms, and some sea ice melts.</li>
      <li>Dark water takes the place of bright ice.</li>
      <li>The water takes in more sunlight, and warms.</li>
      <li>Warm water melts more ice, so we are back at the start.</li>
    </ol>
    <p>We call this a positive feedback. <mark>Positive does not mean good. It means that the loop makes the first change larger.</mark> A negative feedback makes the first change smaller.</p>

    <h3>Other loops to know</h3>
    <ul>
      <li>Loops that make warming larger
        <ul>
          <li>Water vapour. Warm air can hold more of it, and it is a greenhouse gas.</li>
          <li>Frozen ground. When it thaws, microbes break down old plants, and that lets out two gases:
            <ul>
              <li>carbon dioxide, where the ground is dry</li>
              <li>methane, where it is wet</li>
            </ul>
          </li>
        </ul>
      </li>
      <li>Loops that make warming smaller
        <ul>
          <li>Heat to space. A warmer planet gives off more heat. This is the loop that keeps the climate stable.</li>
        </ul>
      </li>
    </ul>

    <h3>An old idea, well said</h3>
    <p>The physicist John Tyndall measured how water vapour holds heat in the 1860s. He wanted his readers to feel what it does for them every night:</p>
    <figure>
      <blockquote>Aqueous vapour is a blanket, more necessary to the vegetable life of England than clothing is to man. Remove for a single summer-night the aqueous vapour from the air which overspreads this country, and you would assuredly destroy every plant capable of being destroyed by a freezing temperature.</blockquote>
      <figcaption>John Tyndall, <cite>Heat Considered as a Mode of Motion</cite></figcaption>
    </figure>
    <p>When he writes <q>vegetable life</q>, he means all plants, and not only the ones that we eat.</p>

    <hr>

    <h2>Try it yourself</h2>
    <p>About 30% of all sunlight goes back to space, so the albedo of the whole Earth is 0.30. This short program finds the temperature that balances the rest. It leaves out the greenhouse effect.</p>
    <pre><code>sunlight = 1361   # watts per square metre
sigma = 5.67e-8   # the Stefan-Boltzmann constant

def temperature(albedo):
    absorbed = sunlight * (1 - albedo) / 4
    return (absorbed / sigma) ** 0.25

print(round(temperature(0.30), 1), "kelvin now, and", round(temperature(0.29), 1), "kelvin if the Earth were a little darker")</code></pre>
    <p>Paste it into a notebook and press <kbd>Shift</kbd> + <kbd>Enter</kbd>. Then change <code>0.29</code> to a value of your own. A change of only 0.01 in <code>albedo</code> moves the answer by almost one degree.</p>

    <aside class="callout warn">
      <p><strong>Take care with this number</strong></p>
      <p>The program says 254.6 kelvin, or about −19 °C. The real average is near 15 °C. The greenhouse effect makes the difference, so do not use this result as the temperature of the ground.</p>
    </aside>

    <h3>Questions for Thursday</h3>
    <p>We talk about these on <del>Tuesday</del> Thursday. The room is the same.</p>
    <h4>Question 1. Does melting sea ice raise the sea?</h4>
    <p>Say yes or no, and give your reason in two sentences.</p>
    <h5>A hint</h5>
    <p>Put an ice cube in a glass and fill the glass to the top. Watch what happens as the ice melts.</p>
    <h6>Still not sure?</h6>
    <p>Think about where the ice is before it melts. Floating ice already pushes water aside. Ice on land does not.</p>
    <h4>Question 2. Why is the effect small in winter?</h4>
    <p>Look again at the first step of the loop, and at what the Arctic does not have in December.</p>

    <h2 id="words">Words to know</h2>
    <dl>
      <dt>Albedo</dt>
      <dd>The share of sunlight that a surface reflects, from 0 to 1.</dd>
      <dt>Energy balance</dt>
      <dd>The state in which a planet gives off as much energy as it takes in. Its temperature then stays the same.</dd>
      <dt>Greenhouse effect</dt>
      <dd>Gases in the air take in heat from the ground and send part of it back. So the ground is warmer than sunlight alone would make it.</dd>
      <dt>Feedback</dt>
      <dd>A change that comes back to its own cause, and makes it larger or smaller.</dd>
    </dl>
  </main>
</body>
</html>
```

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

## How it works

Shows long text from an AI or from a person. The text is Markdown, and it is never read as HTML.

The server can write the finished text with `markdownToHtml`. The element leaves it as it is, until a script sets `text` or calls `add`. A script can also give the Markdown to the element. Both ways make the same page from the same text.

It reads paragraphs, headings with `#`, lists, quotes, code, **strong**, *emphasis*, deleted words, links, tables, rules, maths and source marks. HTML shows as words, and a picture shows as its description. Nothing in the text loads anything.

All in it is the text of the writer. What your app says about the text is in `ubc-sources`, after it: the list of sources with what your app checked. Write both.

It shows at most 50,000 characters, about 8,000 words of English, with 4,000 different ones, and 5,000 elements. The sources count in it. A longer text ends with “…”, and `ubc-sources` says so. Put a longer reading in an ordinary page.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.writing = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `links` | `string` | The addresses that a link in the text can start with, with a space between two: "https://ubc.ca/notes /files". The pages of your own app also need it. The default is none. Any other link shows as its words and its address. After a link to another site stands the name of that site. |
| `heading` | `number` | The level of the heading that `#` makes, from 1 to 6. The default is 3. |
| `from` | `"model" \| "person"` | Who wrote the text. For "person", the sources are the notes of the writer: they stand at the end of the text, and nothing says what was checked. The default is "model". |
| `writing` | `boolean` | More words will come. What the element cannot judge yet, such as half of a link, waits. Turn it off at the end of the text. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `text` | `string` | The whole text, as Markdown. When the new text starts with the old one, only the end is new, and a selection stays. |
| `sources` | `{ id: string; title: string; by?: string; href?: string; known?: boolean; places?: { page?: string; quote?: string; checked?: boolean }[] }[]` | The sources that the text can cite with a mark, such as `[^week3]`. Set `known` only for a source that your app found itself. |

### Methods

| Name | What it does |
|---|---|
| `add()` | Adds words at the end of the text. Call it for each piece of a reply that arrives. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The text, as the HTML that `markdownToHtml` made. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-control`, `--ubc-color-focus`

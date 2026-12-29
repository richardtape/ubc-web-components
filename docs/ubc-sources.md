# Sources `ubc-sources`

What your app says about a text from an AI: its sources, what you checked, and that a long text was cut.

## When not to use it

- Do not put it inside `ubc-prose`. A text can copy each of our words. Only the place shows a reader who says them.
- Do not use it for a list of links of your own. Write an ordinary list.

## After the text

Write it after [ubc-prose](ubc-prose.md), in the same parent. It finds that text by itself.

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

- When a script gives the text and its `sources` to `ubc-prose`, this element fills itself.
- When the server writes the text, it also writes `notesToHtml(text, options)` inside this element.
- When it stands in another part of the page, write `for` with the `id` of the `ubc-prose`.
- When there is nothing to say, it shows nothing. While a text arrives, there is no list yet.

## Show where the text ends

A page can have a text and nothing after it. Then a text that copies our list stands alone. In a chat, or in any page with text from an AI, draw an edge around the text. Put this element outside that edge.

## What the list says

| What your app gave | What the reader sees |
|---|---|
| A source, and nothing more | The AI named this source. Nobody has checked it. |
| `known` | From this app's own sources. We have not checked that it says this. |
| `known`, and a place with `quote` and `checked` | This quotation is in the source. Check that it supports the sentence. |
| `known`, and a quotation with no room | From this app's own sources. There is no room for the quotation. |
| No source with that id | Source not found. The AI named "week9". |

Set `known` only for a source that your app found itself, and never from what the AI wrote. Set `checked` only when your server found the quotation in the source: [`quoteIsIn`](ubc-cite.md#trust) looks for it.

When the address of a source is not a link, it shows only if it is a whole address, such as `https://ubc.ca/notes`. Else it is left out, and the console says so.

## When there is little room

The text and its sources have one limit: 50,000 characters. The text comes first, then the titles, then writers and pages, then the quotations.

- A quotation shows at most 500 characters, a title 300, a writer 200 and a page 40.
- When a quotation has no room, the list says: “From this app's own sources. There is no room for the quotation.”
- With no room for a title, a source keeps its number and our sentence about it.
- The list has at most 200 places. After that, it says that the rest is left out.
- When you replace the text, replace the list too, in the same task. An old list goes away with its text.

## Its look

With the script, the words are in a shadow root. Your stylesheet does not reach them. Without the script, your rules can change their size and their place, and not their colours.

## How it works

What your app says about the text of a `ubc-prose`. It is the list of sources with what your app checked. It also says when a text is too long to show whole.

It stands after the text and never in it. So a text that copies these words has them in the wrong place. The words are in the shadow root, where no text and no stylesheet of your app reaches them.

The server can write the words with `notesToHtml`. When a script gives the text to `ubc-prose`, they come by themselves. With nothing to say, it shows nothing.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.for = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `for` | `string` | The id of the `ubc-prose` that it is about. Without it, that is the last `ubc-prose` before it in the same parent. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The words, as the HTML that `notesToHtml` made. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-focus`

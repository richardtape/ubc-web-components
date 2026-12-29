# Sources: build with it `ubc-sources`

## The smallest example {#smallest}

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

## Layouts {#layouts}

This element has one layout: a list after the text.

### Show where the text ends {#edge}

A page can have a text and nothing after it. Then a text that copies our list stands alone. In a chat, or in any page with text from an AI, draw an edge around the text. Put this element outside that edge.

In a [ubc-chat](ubc-chat.md), [ubc-turn](ubc-turn.md) draws this edge. The text of an AI ends at its line, and the sources stand outside it.

### Its look {#its-look}

With the script, the words are in a shadow root. Your stylesheet does not reach them. Without the script, your rules can change their size and their place, and not their colours.

## Data and events {#data}

This element has no event, and no data of its own. Its words come from the `sources` of `ubc-prose`, or from `notesToHtml` on your server. [The reference of ubc-prose](ubc-prose-reference.md#properties) says what a source has.

### What the list says {#trust}

| What your app gave | What the reader sees |
|---|---|
| A source, and nothing more | The AI named this source. Nobody has checked it. |
| `known` | From this app's own sources. We have not checked that it says this. |
| `known`, and a place with `quote` and `checked` | This quotation is in the source. Check that it supports the sentence. |
| `known`, and a quotation with no room | From this app's own sources. There is no room for the quotation. |
| No source with that id | Source not found. The AI named "week9". |

Set `known` only for a source that your app found itself, and never from what the AI wrote. Set `checked` only when your server found the quotation in the source: [`quoteIsIn`](ubc-cite-build.md#trust) looks for it.

When the address of a source is not a link, it shows only if it is a whole address, such as `https://ubc.ca/notes`. Else it is left out, and the console says so.

### When there is little room {#room}

The text and its sources have one limit: 50,000 characters. The text comes first, then the titles, then writers and pages, then the quotations.

- A quotation shows at most 500 characters, a title 300, a writer 200 and a page 40.
- When a quotation has no room, the list says: “From this app's own sources. There is no room for the quotation.”
- With no room for a title, a source keeps its number and our sentence about it.
- The list has at most 200 places. After that, it says that the rest is left out.
- When you replace the text, replace the list too, in the same task. An old list goes away with its text.

## What your server does {#server}

This element sends nothing. Your server finds the sources, checks the quotations, and can write the words.

- Put `notesToHtml(text, options)` inside this element. Give it the same text and the same options as `markdownToHtml`.
- Set `known` and `checked` on the server. [What the list says](#trust) has the rule for each.

[The server of ubc-prose](ubc-prose-build.md#smallest) has each step.

## When things go wrong {#wrong}

- **The AI names a source that you did not give.** The list says “Source not found”, with the name from the AI.
- **The text is too long.** It ends with “…”. This element says that the text is too long to show whole, also while it arrives.
- **A quotation has no room.** The list says so. [When there is little room](#room) has the limits.
- **The address of a source is not whole.** It is left out, and the console says so.
- **The `ubc-prose` goes.** The words about its text go too.
- **The page has marks and no list.** `ubc-prose` warns in the console. Without the script, the marks lead nowhere.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- Each place in the list has a link “Back”, which brings the focus to its mark.
- Three marks to one source give one number, one item, and three ways back.
- Each row of [What the list says](#trust) shows its words, in the list and in the card of a mark.
- In a page from right to left, our English sentence keeps its full stop at its end.
- Paper has the numbers and the list.

[ubc-cite](ubc-cite-build.md#keyboard) says how a mark opens its source.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The words that your server wrote with `notesToHtml` are in the HTML. So a person can read the list when the script does not load.

- A mark goes to its source, and “Back” returns to the mark.
- Your rules can change the size and the place of the words, and not their colours.
- When the script comes, the words move into the shadow root, and the marks still lead to them.

## Limits {#limits}

- The text and its sources have one limit: 50,000 characters. The list has at most 200 places.
- It does not check a source. Your server does.
- Do not put it inside `ubc-prose`.
- It is not for a list of links of your own.
- The notes of a person are not in this element. They stand at the end of their text.

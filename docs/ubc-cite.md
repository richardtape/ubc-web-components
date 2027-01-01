# Citation `ubc-cite`

The number after a sentence that has a source. A press opens a card with the source and what your app checked.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-cite)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-cite)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-cite)
- [– **Phone** not yet](accessibility.md#check-ubc-cite)

[Example: Press a number](examples/prose/sources.html)

sources.html:

```html
<!-- The server wrote these two with the same text and the same options: markdownToHtml(answer, options), then notesToHtml(answer, options). -->
<ubc-prose><p dir="ltr">Ice reflects most of the light that falls on it.<ubc-cite source="week3"><a id="cite-a12-1" href="#source-a12-1">[1]</a></ubc-cite> When it melts, dark water takes its place and keeps the heat.<ubc-cite source="week3" place="2"><a id="cite-a12-2" href="#source-a12-1">[1]</a></ubc-cite></p><p dir="ltr">So a small change becomes larger. One blog says that this makes the Arctic warm four times faster.<ubc-cite source="blog1"><a id="cite-a12-3" href="#source-a12-2">[2]</a></ubc-cite></p></ubc-prose>
```

[ubc-prose](ubc-prose.md) and `markdownToHtml` write this tag for each mark in a text. The card has the same words as the list in [ubc-sources](ubc-sources.md).

## Use it when {#when}

- An AI answers, and names its sources.
- A reader must see what your app checked, at the sentence.
- A person writes a text with notes of their own.

## Use something else when {#not}

- You want to write this tag yourself. Do not. [ubc-prose](ubc-prose.md) and `markdownToHtml` write it for each mark in a text.
- You have a help text or a definition. Write those in the page.

## What your app must provide {#need}

- A text with a mark after each sentence that has a source. [The smallest example](ubc-cite-build.md#smallest) shows the mark.
- The sources, for `ubc-prose` or for `markdownToHtml`.
- A [ubc-sources](ubc-sources.md) after the text, always.
- A server that looks for each quotation in its source, before it says `checked`.
- A `key` from the server, for a page with no script, or with more than one answer.

## The other pages {#pages}

[Build with it](ubc-cite-build.md) has these parts:

- [The smallest example](ubc-cite-build.md#smallest)
- [Layouts](ubc-cite-build.md#layouts)
- [Data and events](ubc-cite-build.md#data)
- [What your server does](ubc-cite-build.md#server)
- [When things go wrong](ubc-cite-build.md#wrong)
- [Keyboard and screen reader](ubc-cite-build.md#keyboard)
- [Without the script](ubc-cite-build.md#no-script)
- [Limits](ubc-cite-build.md#limits)

[Reference](ubc-cite-reference.md) lists each setting, event, slot, part and named value.

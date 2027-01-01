# ubc-cite
The number of a source in a text. A press opens a card with the source and what you checked. Do not use it by hand: `ubc-prose` and `markdownToHtml` write it for `[^week3]`.

```html
<ubc-prose links="/notes" heading="2"><p>The answer comes here. It needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- `source`: the id. `place`: which place in the source, from 1. The text sets both.
- Send `sources` before the text. Until a source is there, its mark is a plain number.
- On your server, `quoteIsIn(quote, sourceText)` says whether a quotation is in the source. Set `checked` only then.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/prose.js` yourself.

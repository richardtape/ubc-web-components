# ubc-prose
Shows Markdown from an AI or a person, safely. Do not use it for your own text: write HTML. Always put `ubc-sources` after it.

```html
<ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- `text`: the Markdown. For a text that arrives, set `writing`, call `add` for each piece, then remove `writing`.
- `links`: the addresses that a link can start with, with spaces between. Your own pages too. The default is none.
- `heading`: the level of `#`. The default is 3. `from="person"`: a person wrote it.
- At most 50,000 characters, about 8,000 words, with the sources. Put a longer reading in an ordinary page.
- `sources`: `[{ id, title, by, href, known, places: [{ page, quote, checked }] }]`. The text names one with `[^week3]`, or `[^week3:2]` for its second place. Your app sets `known`.
- On a server, `markdownToHtml(text, { links, heading, from, sources, key })` gives what is inside. `key` is unique on the page.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- Before you call a method, write `await customElements.whenDefined('ubc-prose')`. If the script does not load, that line waits for ever. So do nothing after it that the page needs.
- In the shadow root of an element of your own, load `/ui/prose.js` yourself.

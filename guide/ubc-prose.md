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
- `sources`: `[{ id, title, by, href, known, places: [{ page, quote, checked }] }]`. The text names one with `[^week3]`, or `[^week3:2]` for its second place. Your app sets `known` for a source that it found itself: its `href` is then a link, also when `links` does not have it. Never take `known` from the words of the AI.
- On a server, `markdownToHtml(text, { links, heading, from, sources, key })` gives what is inside. `key` is unique on the page.

## More
- Its script is `/ui/prose.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Before you call a method, write `await customElements.whenDefined('ubc-prose')`.
- Its look: `guide/look/ubc-prose.md`.
- Long examples and details: `docs/ubc-prose-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

# ubc-prose
Shows Markdown from an AI or a person, safely. Do not use it for your own text: write HTML. Always put `ubc-sources` after it.

```html
<ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- `text`: the Markdown. For a text that arrives: set `writing`, `add` each piece, remove `writing`.
- Maths: `$…$` or `\(…\)`; on its own line `$$…$$` or `\[…\]`. And a fence `mermaid` or `smiles`, then a name. They are drawn: load `/ui/content/content.css` too.
- `links`: what a link can start with, with spaces between. Your own pages too. Default: none.
- `heading`: the level of `#`. The default is 3. `from="person"`: a person wrote it.
- At most 50,000 characters, with the sources. Longer: an ordinary page.
- `sources`: `[{ id, title, by, href, known, places: [{ page, quote, checked }] }]`. The text names one with `[^week3]`, or `[^week3:2]` for its second place. Set `known` when your app found a source itself: then its `href` is a link, also when not in `links`. Never take `known` from the AI.
- On a server, `markdownToHtml(text, { links, heading, from, sources, key })` gives the inside. `key` is unique on the page.

## More
- Its script is `/ui/prose.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Before you call a method, write `await customElements.whenDefined('ubc-prose')`.
- Its look: `guide/look/ubc-prose.md`.
- Long examples and details: `docs/ubc-prose-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

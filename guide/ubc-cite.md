# ubc-cite
The number of a source in a text. A press opens a card with the source and what you checked. Do not use it by hand: `ubc-prose` and `markdownToHtml` write it for `[^week3]`.

```html
<ubc-prose links="/notes" heading="2"><p>The answer comes here. It needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- `source`: the id. `place`: which place in the source, from 1. The text sets both.
- Send `sources` before the text. Until a source is there, its mark is a plain number.
- On your server, `quoteIsIn(quote, sourceText)` says whether a quotation is in the source. Set `checked` only then.

## More
- Its script is `/ui/prose.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-cite.md`.
- Long examples and details: `docs/ubc-cite-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

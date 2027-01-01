# ubc-cite
The number of a source in a text. A press opens a card with the source and what you checked. Do not use it by hand: `ubc-prose` and `markdownToHtml` write it for `[^week3]`.

<!-- part cite/streaming.html | <ubc-prose | </ubc-sources> -->

- `source`: the id. `place`: which place in the source, from 1. The text sets both.
- Send `sources` before the text. Until a source is there, its mark is a plain number.
- On your server, `quoteIsIn(quote, sourceText)` says whether a quotation is in the source. Set `checked` only then.

# ubc-sources
Shows what your app says about a text: its sources with what you checked, and that it was cut. Do not use it for words of the AI, and never put it in `ubc-prose`.

<!-- part prose/from-markdown.html | <ubc-prose | </ubc-sources> -->

- It fills itself from the `ubc-prose` before it. When it stands elsewhere, `for` is the `id` of that `ubc-prose`.
- On a server, `notesToHtml` gives what is inside. Give it the same text and options as `markdownToHtml`.

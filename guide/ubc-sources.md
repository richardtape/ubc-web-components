# ubc-sources
Shows what your app says about a text: its sources with what you checked, and that it was cut. Do not use it for words of the AI, and never put it in `ubc-prose`.

```html
<ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- It fills itself from the `ubc-prose` before it. When it stands elsewhere, `for` is the `id` of that `ubc-prose`.
- On a server, `notesToHtml` gives what is inside. Give it the same text and options as `markdownToHtml`.

## More
- Its script is `/ui/prose.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-sources.md`.
- Long examples and details: `docs/ubc-sources-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

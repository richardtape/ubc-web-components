# ubc-sources
Shows what your app says about a text: its sources with what you checked, and that it was cut. Do not use it for words of the AI, and never put it in `ubc-prose`.

```html
<ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

- It fills itself from the `ubc-prose` before it. When it stands elsewhere, `for` is the `id` of that `ubc-prose`.
- On a server, `notesToHtml` gives what is inside. Give it the same text and options as `markdownToHtml`.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/prose.js` yourself.

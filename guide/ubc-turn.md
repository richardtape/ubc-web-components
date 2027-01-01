# ubc-turn
One message of `ubc-chat`. On your server, `turnsToHtml(turns, { by, links })` writes it, and makes the words safe. Do not use it alone.

```html
<ubc-turn id="m1" from="me"><p>What is albedo?</p></ubc-turn>
```

- `from`: "me", "person" or "model". `by`: the name. After an AI stands “AI”. `heading`: the level.
- `state`: "done", "writing", "stopped", "cut" or "failed". `ubc-chat` listens for `ubc-again`.
- `prose` is its `ubc-prose`, or `null`. The slot `sources` fills itself. Put your buttons in `slot="actions"`.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/chat.js` yourself.

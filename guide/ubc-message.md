# ubc-message
What the page says to a person. Do not use it for an answer that is missing: the form says that. Write the words inside.

```html
<ubc-message kind="failed" hidden>We could not send your answer. It is still here, so send it again.</ubc-message>
```

- `kind="failed"`: say what happened and what to do.
- `kind="saved"`: say what is saved. After 6 seconds, it goes at the next key or press, unless it has a link or button.
- `kind="empty"`: a heading, one sentence, and the button that starts.
- `kind="info"`: the default.

Write it in the page from the start, with `hidden`. Then its script is there when the network is not. When a person tries something, set `message.hidden = true` before each try, and `false` to show and announce it. When the page gets data by itself, set `false` at each failure, and `true` when data comes. A message that still shows is not announced again. For other words, change its text first.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/message.js` yourself.

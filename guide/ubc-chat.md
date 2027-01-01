# ubc-chat
A conversation with an AI or between people. Do not use it for one text: use `ubc-prose`.

```html
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
</ubc-writing>
<button>Send</button>
</form>
```

- In `<ubc-chat name="…" by="Climate tutor">`: messages, and the slots `top` (heading), `starters`, `box` (forms), `note` (who reads it), `earlier` (link).
- `layout`: "transcript" (numbers), "study" (question as heading, long answers), "round" (group), "facing" (one exchange, large words). `sources="open"`, `history="last"`, `enter="line"`, `start`, `links`, `heading`.
- `ubc-send`: at once, `detail.answer(fetch('/chat', detail.request))`. Else the form posts.
- Stop and Try again are there. Read Chat server.
- `turns` = `[{ id, from, by, text, lang, state, sources }]`: all of them. `stop()`; `ubc-stop`.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- Before you call a method, write `await customElements.whenDefined('ubc-chat')`. If the script does not load, that line waits for ever. So do nothing after it that the page needs.
- In the shadow root of an element of your own, load `/ui/chat.js` yourself.

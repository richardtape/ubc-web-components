# ubc-writing
An answer in the words of the person. Put it in a `<form method="post">` with a button.

```html
<ubc-writing name="explain" max="200">
<h1><label for="explain">Explain the greenhouse effect in one sentence.</label></h1>
<textarea id="explain" name="explain" required></textarea>
</ubc-writing>
```

- `name`: the same on the element and on the textarea.
- `max`: the most characters. The server checks it too, and refuses a longer text. Do not write `maxlength`. Write `required` on the textarea only.
- `keep="answer-1"`: keeps a draft in this browser until the form is sent. Each question has its own value. Write `autocomplete="off"` on the textarea too.
- `slot="tools"`, `slot="tools-end"`: buttons of your app, at the start and end of one frame with the words. Write `type="button"` on each that does not send. Write the textarea after its label, not in it.
- `layout`: `toolbar` (the default) has the tools below the words. `line` has one row.
- `slot="below"`: your words below the frame. The element uses `slot="box"` itself.
- `slot="added"`: a `<ul>` for files that a person added, above the words. Each line is `<li><span>map.png</span><button type="button" aria-label="Remove map.png"></button></li>`.

When a script sends the words, call `clear()` after the server has them. That removes the draft.

On a shared computer, put the person in `keep`, and remove all drafts on the page after sign-out: `customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`.

## More
- Its look: `guide/look/ubc-writing.md`.
- Long examples and details: `docs/ubc-writing-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

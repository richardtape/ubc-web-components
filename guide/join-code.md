# Join code
A room joins from phones. On your server, import `joinCode` from `ubc-web-components`. `joinCode(address, label)` gives the text of an `<svg>`. The address is whole, with its `https`. In `<div class="join">`, put that `<svg>`, then `<div class="join-words">` with the address in `.join-address` and the code in `.join-code`.
- Add `join-letters` when people type, or `join-both` in a small room.
- During a question: `<div slot="aside" class="join">`, with the picture and two paragraphs. For a column at the side: `slot="side" class="join join-side"`.
- Phone: `<main class="join-large">`, with a form that posts `code`.
- A code is not a secret: give nothing private for a code alone. The server checks that it is open, and limits wrong codes for each browser.

```html
<div slot="side" class="join join-side">
…
<p>Join at <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></p>
<p>Code <strong class="join-code">KMPT</strong></p>
</div>
```

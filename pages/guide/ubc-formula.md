# ubc-formula
Shows maths and chemical equations, written in LaTeX. Do not use it to let a person write maths.

<!-- part formula/smallest.html | /ui/content/content.css | /ui/content/content.css | <p>The mean | <ubc-formula block> -->

- Each page with maths needs that stylesheet, also when your server draws it: `guide/content-server.md`.
- In HTML, write `&lt;` for each `<` in the LaTeX.
- `block`: on a line of its own. With `block`, `number="2.2"` lets a link to `#equation-2.2` find it. Use each number once.
- `look`, with `block`: "lines", "textbook" or "board". `data-formulas` on an element around them sets it for all.
- `describe`: your words, for a screen reader. Always write it in a label, a button or a link.
- Chemistry: `\ce{…}`. A unit: `\pu{…}`.
- For text that comes later, a script makes the element, sets `source`, and puts it in the page. Do not wait for `whenDefined` before the first one is in the page: nothing loads the script before.
- `ubc-drawn`: the browser drew it. Its `event.detail` is `{ ok, message }`. If `ok` is false, the reader sees the LaTeX, and `message` has the reason.

# ubc-diagram
Draws a flowchart, sequence, state, class or entity relationship diagram from Mermaid. Do not use it for numbers: use `ubc-chart`.

```html
<link rel="stylesheet" href="/ui/content/content.css">
…
<ubc-diagram name="How a request is answered">
flowchart TD
A([Request arrives]) --> B{Token valid?}
B -->|yes| C[Read the class list]
B -->|no| D[Send 401]
C --> E[(Database)]
E --> F[Send the page]
</ubc-diagram>
```

- Always load that stylesheet, also when your server draws: `guide/content-server.md`.
- Each needs a `name`. Never put it in a `<p>`. Write `&lt;` for each `<`.
- `describe`: what it means, and never the answer of a question.
- `look`: "figure", "key" with numbers and an open list, or "board". `data-diagrams` around them sets it for all.
- `current="B"`: the reader's box, by id. `direction`, for a flowchart: "down", "up", "right" or "left". `fit="scroll"`: a wide one scrolls.
- `brief`, for a button or `ubc-stage`: no list to open. Write `describe` too, or a screen reader gets the whole list.
- `open`: the list starts open. `words-first`: it comes first. `caption="false"`: no name shows.
- Later text: make the element, set `source`, add it. Do not wait for `whenDefined` before that.
- `ubc-drawn`: the browser drew it. `event.detail` is `{ ok, message }`.

## More
- Its script is `/ui/content/content.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-diagram.md`.
- Long examples and details: `docs/ubc-diagram-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

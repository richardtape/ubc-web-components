# ubc-molecule
Draws a molecule from SMILES. Do not use it for a reaction: use `ubc-formula`.

```html
<link rel="stylesheet" href="/ui/content/content.css">
…
<ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>
```

- Each page with one needs that stylesheet, also when your server draws it: `guide/content-server.md`.
- Each needs a `name`. Copy the SMILES from a database, never from memory.
- Never put it in a `<p>`. In a label, a button or `ubc-stage`, write `brief`: no list in words, and no caption.
- `describe`: what matters in the drawing. A screen reader always says it, so it must not hold the answer of a question. `name`, `mark`, `stereo` and the formula can tell it too.
- `look`: "figure", "board" or "beside". `data-molecules` on an element around them sets it for all.
- `mark="2-4 7"`: a band around these atoms, by their numbers in the list. `hydrogens`: each one. `stereo`: (R), (S), (E), (Z). `colors`: for each element.
- `caption`: what shows, any of "name formula describe", or "none". `open`: the list starts open.
- Later text: make the element, set `source`, add it. Do not wait for `whenDefined` before the first one is in the page.
- `ubc-drawn`: the browser drew it. `event.detail` is `{ ok, message }`.

## More
- Its script is `/ui/content/content.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-molecule.md`.
- Long examples and details: `docs/ubc-molecule-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

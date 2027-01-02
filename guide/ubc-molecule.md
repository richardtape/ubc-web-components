# ubc-molecule
Draws a molecule from SMILES. Do not use it for a reaction: use `ubc-formula`.

```html
<link rel="stylesheet" href="/ui/content/content.css">
…
<ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>
```

- Always load that stylesheet, also if a server draws: `guide/content-server.md`.
- Write a `name`. Copy SMILES from a database, never from memory.
- Never put it in a `<p>`. In a label, button or `ubc-stage`, write `brief` and `describe`. A full choice: `#choices` of the docs page.
- `brief`: no list to open, no caption. Without `describe`, a screen reader gets the whole list.
- `describe`: what matters in the drawing. In a question, never tell the answer. `name`, `mark`, `stereo`, `hydrogens`, `caption`, formula, list and SMILES can too. `molecule()` on a server keeps a SMILES that it draws out of the page.
- `look`: "figure", "board" or "beside". `data-molecules` around them: for all.
- `mark="2-4 7"`: a band around atoms of the list. `stereo`: (R), (S), (E), (Z). `hydrogens`: each one. `colors`: for elements.
- `caption`: any of "name formula describe", or "none". `open`: its list is open.
- Later text: make the element, set `source`, add it. Never wait for `whenDefined` first.
- `ubc-drawn`: the browser drew it. `detail` is `{ ok, message }`.

## More
- Its script is `/ui/content/content.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-molecule.md`.
- Long examples and details: `docs/ubc-molecule-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

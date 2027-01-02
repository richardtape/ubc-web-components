# ubc-molecule
Draws a molecule from SMILES. Do not use it for a reaction: use `ubc-formula`.

<!-- part molecule/smallest.html | /ui/content/content.css | /ui/content/content.css | <ubc-molecule | </ubc-molecule> -->

- Always load that stylesheet, also when your server draws: `guide/content-server.md`.
- Each needs a `name`. Copy the SMILES from a database, never from memory.
- Never put it in a `<p>`. In a label, a button or `ubc-stage`, write `brief` and `describe`.
- `brief`: no list to open, and no caption. Without `describe`, a screen reader gets the whole list.
- `describe`: what matters in the drawing. In a question, it must not tell the answer. `name`, `mark`, `stereo`, `hydrogens`, `caption`, formula, list and SMILES can too. `molecule()` on a server keeps a SMILES that it draws out of the page.
- `look`: "figure", "board" or "beside". `data-molecules` around them sets it for all.
- `mark="2-4 7"`: a band around these atoms of the list. `stereo`: (R), (S), (E), (Z). `hydrogens`: each one. `colors`: for elements.
- `caption`: any of "name formula describe", or "none". `open`: the list starts open.
- Later text: make the element, set `source`, add it. Do not wait for `whenDefined` before that.
- `ubc-drawn`: the browser drew it. `event.detail` is `{ ok, message }`.

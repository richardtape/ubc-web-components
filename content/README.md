# ubc-web-components-content

Maths, molecules and diagrams for a class app. It is an optional package beside [ubc-web-components](https://www.npmjs.com/package/ubc-web-components).

| Element | What it shows | From |
|---|---|---|
| `ubc-formula` | Maths and chemical equations | LaTeX |
| `ubc-molecule` | A molecule, with a list of its atoms and bonds in words | SMILES |
| `ubc-diagram` | A flowchart, a sequence, states, classes or a data model, with the same facts in words | Mermaid |

The words in a source can come from a student or an AI. They never run a script, and they never ask another site for a file.

## Install and serve

1. Install both packages.

```sh
npm install ubc-web-components ubc-web-components-content
```

2. Serve the first one at `/ui`, and this one at `/ui/content`. This is an Express server:

```js
import { assetsDir } from 'ubc-web-components'
import { contentDir } from 'ubc-web-components-content'

app.use('/ui/content', express.static(contentDir))
app.use('/ui', express.static(assetsDir))
```

3. Put these lines in the `head` of each page that needs them. Always load `content.css`.

```html
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
```

4. Write the source in the element. Give a molecule and a diagram a `name`.

```html
<p>The mean is <ubc-formula>\bar{x} = 6.8</ubc-formula> hours.</p>
<ubc-molecule name="Aspirin">CC(=O)Oc1ccccc1C(=O)O</ubc-molecule>
<ubc-diagram name="Signing in">flowchart TD
  A[Request arrives] --> B{Signed in?}
  B -- yes --> C[Show the page]
  B -- no --> D[Ask to sign in]</ubc-diagram>
```

In HTML, write `&lt;` for each `<` in a source, and `&amp;` for each `&`.

## Draw on the server

When your server has the text, draw it there. Then the page shows it with no script.

```js
import { drawIn } from 'ubc-web-components-content'

const html = await drawIn('<ubc-formula block>E = mc^2</ubc-formula>')
```

`formula()`, `molecule()` and `diagram()` give one drawing each.

## Read more

The documentation is in `ubc-web-components`: `docs/formula.html`, `docs/molecule.html` and `docs/diagrams.html`. They have every setting, the limits, and how to compress and keep the files.

## What is not tested

- **No chemist has checked the drawings of molecules yet.** A program compared them with their SMILES. Look at each molecule before you use it in a class.
- No person has tried this package with a real screen reader yet. We do not claim that it conforms to WCAG.

## Licence

MIT. The copyright holder is The University of British Columbia, Learning Technology Innovation Centre. `dist/content/THIRD_PARTY_NOTICES.txt` has the licences of Temml, OpenChemLib and Mermaid, and `stix-two-math-OFL.txt` has the one of the maths font. Keep both files with each copy.

This is not an official UBC site or product page.

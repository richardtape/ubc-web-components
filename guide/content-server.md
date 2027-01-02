# Content server
Your server draws maths, molecules and diagrams, and the page shows them without a script. Draw there when the server has the text.

```js
import { drawIn, formula } from 'ubc-web-components/content'
…
const interval = await formula('\\bar{x} \\pm t^{*} \\frac{s}{\\sqrt{n}}', { block: true, number: '2.2' })
…
const reading = await drawIn('<p>The mean is <ubc-formula>\\bar{x} = 6.8</ubc-formula> hours.</p>')
```

- `drawIn(html)` draws each `ubc-formula`, `ubc-molecule` and `ubc-diagram` in whole HTML, such as from `markdownToHtml`.
- `formula(latex, options)`, `molecule(smiles, { name })` and `diagram(mermaid, { name })` draw one. The options have the names of the settings, and `wordsFirst` is `words-first`.
- Always write `await`. Each gives HTML: put it in the page as it is, and do not escape it.
- The page needs `<link rel="stylesheet" href="/ui/content/content.css">`. With `ubc.js`, a keyboard can scroll a wide drawing.
- For `drawIn`, escape the source: `&lt;` for `<`, and `&amp;` for `&`. In an attribute from a person, such as `name`, write `&quot;` for `"` too.
- A wrong source does not throw: the reader sees it, with a message.
- For text from people, limit its length before `drawIn`. Give the text of each person a call of its own.

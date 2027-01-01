# ubc-question
Order, match, blanks, or a number with its unit. Do not use it to choose from your answers: `ubc-choice`.

```html
<ubc-question kind="order" required>
<fieldset>
<legend><h1>Water leaves the sea and comes back to it. Put the steps in order.</h1> <small>Start at the sea.</small></legend>
<ol>
<li><label for="condensation">Condensation</label>
<select id="condensation" name="condensation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
```

- More lines, then close all, in your form. `required`: a whole answer.
- `kind`: "order". "match": `<ul>`, each `<select>` has all partners. "blank": `<p>` with `<select>` or `<input>`, with aria-label. "number": `<p>` with `<input>`, then its unit.
- `layout`: "turns", "lines" (exams, long texts) or "pieces" (short). `shared`: one partner twice.
- Formulas, pictures: data-name="Graph A" on `<li>`. Partners: also `<ul>` with data-partners, `<li>` with data-value="2" (the option's).
- Never put the right answer in the page or an id. The server shuffles, checks, marks. readNumber reads numbers.
- Sent: `<fieldset disabled>`. Then marks: `<p data-mark="partly">` after the legend; after a field `<small data-mark="wrong">`, then `<small>` with data-answer="4".

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/question.js` yourself.

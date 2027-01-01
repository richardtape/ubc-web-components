# ubc-question
Order, match, blanks, or a number with its unit. Do not use it to choose from your answers: `ubc-choice`.

<!-- part question/order.html | <ubc-question | </select></li> -->

- More lines, then close all, in your form. `required`: a whole answer.
- `kind`: "order". "match": `<ul>`, each `<select>` has all partners. "blank": `<p>` with `<select>` or `<input>`, with aria-label. "number": `<p>` with `<input>`, then its unit in words. To let the person choose the unit, write a `<select>` after the `<input>`, with aria-label="Unit" and a name of its own.
- `layout`: "turns", "lines" (exams, long texts) or "pieces" (short). `shared`: one partner twice.
- Formulas, pictures: data-name="Graph A" on `<li>`. Partners: also `<ul>` with data-partners, `<li>` with data-value="2" (the option's).
- Never put the right answer in the page or an id. Your server shuffles, checks and marks: read `guide/question-server.md`.

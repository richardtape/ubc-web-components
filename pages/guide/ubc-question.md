# ubc-question
Order, match, blanks, or a number with its unit. Do not use it to choose from your answers: `ubc-choice`.

<!-- part question/order.html | <ubc-question | </select></li> -->

- More lines, then close all, in your form. `required`: a whole answer.
- `kind`: "order". "match": `<ul>`, each `<select>` has all partners. "blank": `<p>` with `<select>` or `<input>`, with aria-label. "number": `<p>` with `<input>`, then its unit in words. The person chooses the unit: `<p><input name="speed" aria-label="Your number" inputmode="decimal"> <select name="speed-unit" aria-label="Unit"><option value="">Unit</option>…</select></p>`.
- `layout`: "turns", "lines" (exams, long texts) or "pieces" (short). `shared`: one partner twice.
- Formulas, pictures: data-name="Graph A" on `<li>`. Partners: also `<ul>` with data-partners, `<li>` with data-value="2" (the option's).
- Never put the right answer in the page or an id. Your server shuffles, checks and marks: read `guide/question-server.md`.

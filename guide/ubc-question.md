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
- `kind`: "order". "match": `<ul>`, each `<select>` has all partners. "blank": `<p>` with `<select>` or `<input>`, with aria-label. "number": `<p>` with `<input>`, then its unit in words. The person chooses the unit: `<p><input name="speed" aria-label="Your number" inputmode="decimal"> <select name="speed-unit" aria-label="Unit"><option value="">Unit</option>…</select></p>`.
- `layout`: "turns", "lines" (exams, long texts) or "pieces" (short). `shared`: one partner twice.
- Formulas, pictures: data-name="Graph A" on `<li>`. Partners: also `<ul>` with data-partners, `<li>` with data-value="2" (the option's).
- Never put the right answer in the page or an id. Your server shuffles, checks and marks: read `guide/question-server.md`.

## More
- Its script is `/ui/question.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-question.md`.
- Long examples and details: `docs/ubc-question-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

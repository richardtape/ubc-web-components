# ubc-pick
Chooses one or several from a long list. Do not use it for up to 10 choices: use `ubc-choice`.

```html
<ubc-pick name="objective" max="5" required unit="objectives">
<fieldset>
<legend>Learning objectives of this activity</legend>
<fieldset>
<legend>Week 1. Energy</legend>
<label><input type="checkbox" name="objective" value="w1-1"> Balance the energy that Earth takes in and gives out</label>
…
<label><input type="checkbox" name="objective" value="w6-5"> Tell weather from climate</label>
</fieldset>
</fieldset>
</ubc-pick>
```

- Radio buttons mean one. `unit`: a plural. `name`: of each input.
- `layout`: "sheet", "list", "field".
- `max`, `required`. The element writes `slot="error"`.
- Same words: add `<small>`.
- Script: `choices()`, `chosen()`, `set(input, true)`.
- `checked disabled`: locked. It does not post: the server adds it.
- Over 300: write only the chosen. The server searches. On `ubc-pick-find`, call `detail.answer(…)` before any await, with a promise of [{value, label, note}] for detail.words. It must fail if the response is not ok. Several in a page: read target.name first.
- No script: a search field and button in a part with the slot find.
- Server: check the sign-in, then `max`. One rule says who may be found, for the search and each posted value.

## More
- Its script is `/ui/pick.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Before you call a method, write `await customElements.whenDefined('ubc-pick')`.
- Its look: `guide/look/ubc-pick.md`.
- Long examples and details: `docs/ubc-pick-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

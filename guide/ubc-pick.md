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

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- Before you call a method, write `await customElements.whenDefined('ubc-pick')`. If the script does not load, that line waits for ever. So do nothing after it that the page needs.
- In the shadow root of an element of your own, load `/ui/pick.js` yourself.

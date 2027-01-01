# ubc-pick
Chooses one or several from a long list. Do not use it for up to 10 choices: use `ubc-choice`.

<!-- part pick/smallest.html | <ubc-pick | w1-1 | w6-5 | </ubc-pick> -->

- Radio buttons mean one. `unit`: a plural. `name`: of each input.
- `layout`: "sheet", "list", "field".
- `max`, `required`. The element writes `slot="error"`.
- Same words: add `<small>`.
- Script: `choices()`, `chosen()`, `set(input, true)`.
- `checked disabled`: locked. It does not post: the server adds it.
- Over 300: write only the chosen. The server searches. On `ubc-pick-find`, call `detail.answer(…)` before any await, with a promise of [{value, label, note}] for detail.words. It must fail if the response is not ok. Several in a page: read target.name first.
- No script: a search field and button in a part with the slot find.
- Server: check the sign-in, then `max`. One rule says who may be found, for the search and each posted value.

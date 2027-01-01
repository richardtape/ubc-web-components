# ubc-turn
One message of `ubc-chat`. On your server, `turnsToHtml(turns, { by, links })` writes it, and makes the words safe. Do not use it alone.

```html
<ubc-turn id="m1" from="me"><p>What is albedo?</p></ubc-turn>
```

- `from`: "me", "person" or "model". `by`: the name. After an AI stands “AI”. `heading`: the level.
- `state`: "done", "writing", "stopped", "cut" or "failed". `ubc-chat` listens for `ubc-again`.
- `prose` is its `ubc-prose`, or `null`. The slot `sources` fills itself. Put your buttons in `slot="actions"`.

## More
- Its script is `/ui/chat.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-turn.md`.
- Long examples and details: `docs/ubc-turn-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

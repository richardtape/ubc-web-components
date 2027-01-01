# ubc-turn
One message of `ubc-chat`. On your server, `turnsToHtml(turns, { by, links })` writes it, and makes the words safe. Do not use it alone.

<!-- part chat/problems.html | <ubc-turn id="m1" | <ubc-turn id="m1" -->

- `from`: "me", "person" or "model". `by`: the name. After an AI stands “AI”. `heading`: the level.
- `state`: "done", "writing", "stopped", "cut" or "failed". `ubc-chat` listens for `ubc-again`.
- `prose` is its `ubc-prose`, or `null`. The slot `sources` fills itself. Put your buttons in `slot="actions"`.

# ubc-cards
What people wrote, as a list. Do not use it for cards that a person turns: `ubc-flashcards`. Set `items` in a script: all cards each time, first card first.

<!-- part cards/smallest.html | <ubc-cards | </ubc-cards> -->

<!-- part cards/smallest.js | document | ] -->

- `id`: a string or a number, its own for each card. Optional: `by`, a name, and `lang`, their language.
- `unit`: what people wrote, in the plural. The default is "answers".
- `slot="empty"`: what shows when there are no cards.

For a projector, send the newest 8. Cards that change by themselves need a Pause button.

To hide cards, write `<ubc-cards moderate>` on the presenter's page only. On `ubc-moderate`, save its `event.detail`, `{ id, hidden }`, on your server. Then set `items`: the card changes only then. The presenter's list keeps it, with `hidden: true`. Never send a hidden card to the class.

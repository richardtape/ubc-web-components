# ubc-flashcards
Cards that a person turns: a question, then its answer. Do not use it for an exam: the answer is in the page.

<!-- part flashcards/smallest.html | <ubc-flashcards | </li> | </ol> | </ubc-flashcards> -->

- `data-card`: its own name. With no `<details>`: one side.
- After the list: `<div data-choices>` with a `<button value="…">` for each choice.
- `ubc-flip` `{ id, side }`: "front" or "back". `ubc-card` `{ id }`: another card. `ubc-choose` `{ id, value }`: then the next card comes. `ubc-end` `{ choices }`: a choice or Next on the last card.
- `current`: the `data-card` that shows. Your app chooses the next: `preventDefault()` on `ubc-choose`, then set `data-choice` and `current`.
- `layout`: "turn". "beside": the answer comes beside the question. "strip": a row to swipe, as steps. "piles": each choice is a pile with its number, and only cards without one come. `ubc-end`: none left. `ubc-round` `{ ids }`: they come again: take their `data-choice` away. With `preventDefault()` each time, no `ubc-end`.
- `words`: your own.
- No answer in the `alt` of a question.

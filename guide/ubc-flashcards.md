# ubc-flashcards
Cards that a person turns: a question, then its answer. Do not use it for an exam: the answer is in the page.

```html
<ubc-flashcards>
<ol>
<li data-card="osmosis">
<div><p>What is osmosis?</p></div>
<details>
<summary>Show the answer</summary>
<div><p><strong>Water moves through a membrane</strong> to the side with more dissolved in it.</p></div>
</details>
</li>
…
</ol>
</ubc-flashcards>
```

- `data-card`: its own name. With no `<details>`: one side.
- After the list: `<div data-choices>` with a `<button value="…">` for each choice.
- `ubc-flip` `{ id, side }`: "front" or "back". `ubc-card` `{ id }`: another card. `ubc-choose` `{ id, value }`: then the next card comes. `ubc-end` `{ choices }`: a choice or Next on the last card.
- `current`: the `data-card` that shows. Your app chooses the next: `preventDefault()` on `ubc-choose`, then set `data-choice` and `current`.
- `layout`: "turn". "beside": the answer comes beside the question. "strip": a row to swipe, as steps. "piles": each choice is a pile with its number, and only cards without one come. `ubc-end`: none left. `ubc-round` `{ ids }`: they come again: take their `data-choice` away. With `preventDefault()` each time, no `ubc-end`.
- `words`: your own.
- No answer in the `alt` of a question.

## More
- Its script is `/ui/flashcards.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-flashcards.md`.
- Long examples and details: `docs/ubc-flashcards-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

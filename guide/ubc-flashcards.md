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

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/flashcards.js` yourself.

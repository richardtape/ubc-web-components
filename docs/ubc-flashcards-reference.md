# Flashcards: reference `ubc-flashcards`

## How it works {#how}

A deck of cards that a person turns: a question, and then its answer.

Put an `<ol>` inside, with an `<li data-card="…">` for each card. The question is one `<div>`. The answer is in a `<details>` after it. A side holds ordinary HTML: words, tables, pictures and our own elements. A card with no `<details>` has one side.

For choices after the answer, add `<div data-choices>` after the list, with a `<button type="button" value="…">` for each one. The app writes `data-choice="…"` on an `<li>` for a choice that it knows. The last one to write wins: the person, or the app.

The answer is in the page, so anybody can find it there. Do not use it for an exam.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.layout = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `layout` | `"turn" \| "piles" \| "beside" \| "strip"` | The design of the deck. The default is "turn": one card that turns in its place. In "piles", each choice is a pile that says its number, and the card goes there. In "beside", nothing turns, and the answer comes beside the question, or below it on a phone. "strip" is a row of cards that a person swipes. |
| `current` | `string` | The `data-card` of the card that shows. Set it to choose the card, and no event comes. The attribute stays as you wrote it, and the property gives the card that shows. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `words` | `FlashcardsWords` | The app's own words, by name. Without a name, the English words stay. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-flip` | `CustomEvent<{ id: string, side: "front" \| "back" }>` | A person turned a card. `side` is the side that shows now, and "back" is the answer. |
| `ubc-card` | `CustomEvent<{ id: string }>` | A person came to another card. |
| `ubc-choose` | `CustomEvent<{ id: string, value: string }>` | A person pressed a choice. Then the next card comes. With `preventDefault()` nothing moves and nothing counts, and your app sets `current` later. When your app sets `current` in the listener, that card comes. |
| `ubc-round` | `CustomEvent<{ ids: string[] }>` | In piles, a person goes through some cards again. `ids` has those cards, and they have no choice then. |
| `ubc-end` | `CustomEvent<{ choices: { id: string, value: string }[] }>` | A person pressed a choice, or Next, on the last card. In piles, the person chose for the last card that was left. `choices` has each card with a choice, in the order of the list. |
| `ubc-refit` | `CustomEvent<null>` | Another card shows, or a picture came. `<ubc-stage>` uses this. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The list of cards. |
| `choices` | The element puts `<div data-choices>` here. Do not write this slot yourself. |

### Words {#word-names}

Set `words` in a script, with only the names that you change. These are the names, and what we say.

Our words. `{number}` is the place of the card, and `{count}` is how many cards there are. `{pile}` is what the app calls a pile. After the number of a pile comes `cards` or `oneCard`. `front` and `back` are the names of the two sides, for a screen reader. `hide` and `think` are for the layout `beside`.

| Name | Our words |
|---|---|
| `answer` | Show the answer |
| `question` | Show the question |
| `hide` | Hide the answer |
| `think` | Think first. Then show the answer. |
| `front` | Question |
| `back` | Answer |
| `previous` | Previous |
| `next` | Next |
| `card` | Card {number} of {count} |
| `end` | That was the last card. |
| `left` | {count} left |
| `cards` | cards |
| `oneCard` | card |
| `sorted` | You have been through all the cards |
| `round` | Go through “{pile}” once more ({count}) |
| `all` | Start again with all |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-space-2`, `--ubc-space-3`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

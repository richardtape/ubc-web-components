# Flashcards: reference `ubc-flashcards`

## How it works {#how}

A deck of cards that a person turns: a question, and then its answer.

Put an `<ol>` inside, with an `<li data-card="…">` for each card. The question is one `<div>`. The answer is in a `<details>` after it. A side holds ordinary HTML: words, tables, pictures and our own elements. A card with no `<details>` has one side.

The answer is in the page, so anybody can find it there. Do not use it for an exam.

## Reference {#reference}

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-flip` | `CustomEvent<{ id: string, side: "front" \| "back" }>` | A person turned a card. `side` is the side that shows now, and "back" is the answer. |
| `ubc-card` | `CustomEvent<{ id: string }>` | A person came to another card. |
| `ubc-end` | `CustomEvent<{ choices: { id: string, value: string }[] }>` | A person pressed Next on the last card. `choices` has each card with a `data-choice`. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The list of cards. |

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

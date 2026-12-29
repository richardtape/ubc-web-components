# Actions menu: reference `ubc-menu`

## How it works {#how}

A button that opens a short list of actions about one thing.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.about = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `about` | `string` | The name of the thing. The button is then "Actions for Ice core data" for a screen reader. |
| `layout` | `'sheet' \| 'card' \| 'strip'` | How the actions show. The default is "sheet". |
| `button` | `'dots'` | Three dots in place of the word. |
| `close` | `string` | The word of the Close button of "sheet". The default is "Close". |
| `again` | `string` | What it says when it asks again, because the app changed something under the question. The default is "Something changed. Look again before you answer." |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-menu-ask` | `CustomEvent<MenuAsk>` | A person chose a dangerous action. After `preventDefault()` the element does not ask, and `event.detail.go()` sends the action. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A `<details>` with a `<summary>` and a list of links and buttons, in a form. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |
| `--ubc-table-cell-padding` | The space above and below the words of a cell. On a stage it follows the size of the words. | `0.75rem` |
| `--ubc-table-inset` | The space between the words and the two sides of a table. Use 0px when a table has no stripes. Write the unit: 0px, not 0. In a box that scrolls it is at least 6px. | `min(0.75em, 2vw)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-text-s`, `--ubc-text-m`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

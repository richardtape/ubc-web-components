# Diagrams: reference `ubc-diagram`

## How it works {#how}

A diagram, written in Mermaid.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.brief = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | What a person calls it. Every diagram needs one. People see it as the caption. |
| `describe` | `string` | What the drawing means, in words. |
| `brief` | `boolean` | It has no list to open: for a label, a button or a projector. Write `describe` too. Without it, a screen reader gets the whole list. |
| `look` | `"figure" \| "key" \| "board"` | How it is painted. With no look, it has the one of `data-diagrams` around it, or `figure`. `key` opens the list in words. |
| `current` | `string` | The box where the reader is, by its id in the source. |
| `direction` | `"down" \| "up" \| "right" \| "left"` | The way a flowchart runs, in place of what the source says. |
| `fit` | `"turn" \| "scroll"` | What a wide flowchart does in a narrow place. With `turn`, the default, a flowchart that is too wide runs down the page. With `scroll`, it keeps its form and scrolls. |
| `open` | `boolean` | The list in words starts open. `open="false"` keeps it closed in the look `key`. |
| `words-first`, in a script `wordsFirst` | `boolean` | The words come before the drawing. |
| `caption` | `boolean` | `caption="false"` hides the name that people see. With `brief`, `caption` shows it. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `source` | `string` | The text to draw. A new one draws again. It is empty when the server made the drawing. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-drawn` | `CustomEvent<{ ok: boolean, message?: string }>` | The browser made the drawing, or the message for a wrong source. A drawing of the server sends none. |
| `ubc-refit` | `CustomEvent<null>` | It needs more or less space than before. `<ubc-stage>` uses this. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The Mermaid text, or what `diagram()` made on the server. That drawing is finished: later, only `look`, `fit` and `open` change it. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-diagram {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-diagram-box` | The inside of a box. The default is that of the looks "figure" and "key". In "board" it is var(--ubc-color-text). | `var(--ubc-color-page)` |
| `--ubc-diagram-box-text` | The words in a box. Keep them 4.5 to 1. The default is that of the looks "figure" and "key". In "board" it is var(--ubc-color-page). | `var(--ubc-color-text)` |
| `--ubc-diagram-edge` | The edge of a box. Keep it 3 to 1. The default is that of the look "figure". In "key" and "board" it is var(--ubc-color-text). | `var(--ubc-color-control)` |
| `--ubc-diagram-line` | The lines and arrows. Keep them 3 to 1. | `var(--ubc-color-text)` |
| `--ubc-diagram-line-width` | The width of a line. The default is that of the looks "figure" and "key". In "board" it is 3px. | `1.5px` |
| `--ubc-diagram-text` | The words outside a box. Keep them 4.5 to 1. | `var(--ubc-color-text)` |
| `--ubc-diagram-background` | The colour behind the drawing. The default is that of the looks "figure" and "board". In "key" it is var(--ubc-color-surface). | `var(--ubc-color-page)` |
| `--ubc-diagram-group` | A group of boxes. | `var(--ubc-color-control)` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-code-font` | The typeface of code and of keys. | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` |
| `--ubc-code-background` | The background of a block of code, in \<pre>. Its words are --ubc-color-text. Code in a line has no background. | `var(--ubc-color-surface)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

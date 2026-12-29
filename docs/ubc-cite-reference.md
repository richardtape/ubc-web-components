# Citation: reference `ubc-cite`

## How it works {#how}

The mark of a source in a text. `ubc-prose` and `markdownToHtml` write it for `[^week3]`: do not write it yourself.

A press opens a card beside the mark, with the source, the one place that the mark names, and what your app checked. The words are the same as in `ubc-sources`. Hover and focus open nothing. Escape, the Close button and the mark close the card.

While a reply arrives, a mark whose source is not there yet is a plain number. Without the script, a mark is a link to the list.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.source = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `source` | `string` | The id of the source, such as "week3". |
| `place` | `number` | Which place in the source, from 1. The default is 1. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | What `ubc-prose` or the server wrote: the number, as a link to the list. It shows when there is no source to open. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-cite {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-cite-text` | The number in a source mark. | `var(--ubc-color-action)` |
| `--ubc-cite-edge` | The edge of a source mark. Keep it 3 to 1 on the page. | `var(--ubc-color-control)` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-font`, `--ubc-text-m`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-cite::part(mark)` in your stylesheet.

| Part | What it is |
|---|---|
| `mark` | The button with the number. |
| `card` | The card. |

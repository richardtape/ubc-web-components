# Sources: reference `ubc-sources`

## How it works {#how}

What your app says about the text of a `ubc-prose`. It is the list of sources with what your app checked. It also says when a text is too long to show whole.

It stands after the text and never in it. So a text that copies these words has them in the wrong place. The words are in the shadow root, where no text and no stylesheet of your app reaches them.

The server can write the words with `notesToHtml`. When a script gives the text to `ubc-prose`, they come by themselves. With nothing to say, it shows nothing.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.for = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `for` | `string` | The id of the `ubc-prose` that it is about. Without it, that is the last `ubc-prose` before it in the same parent. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The words, as the HTML that `notesToHtml` made. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-focus`

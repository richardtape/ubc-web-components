# Maths and chemical equations: reference `ubc-formula`

## How it works {#how}

Maths, written in LaTeX.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.block = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `block` | `boolean` | The maths is on a line of its own. |
| `describe` | `string` | What the maths says, in words. |
| `number` | `string` | The number of the equation, such as 2.2. Write `block` too. A link to `#equation-2.2` finds it. Use each number once. |
| `look` | `"lines" \| "textbook" \| "board"` | Where it stands, and how large it is. Write `block` too. With no look, it has the one of `data-formulas` around it, or `lines`. |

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
| No name | The LaTeX as text, or what `formula()` made on the server. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-formula {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-formula-font` | The font of all maths. STIX Two Math comes with the package. | `"STIX Two Math", math` |
| `--ubc-formula-size` | The size of an equation with block. The default is that of the look "lines". In "textbook" it is 1.2em, and in "board" 1.5em. Both are smaller in a small window. | `1.08em` |
| `--ubc-formula-ground` | The colour behind an equation with block. In the look "board" the default is var(--ubc-color-surface). | `transparent` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-code-font` | The typeface of code and of keys. | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` |
| `--ubc-code-background` | The background of a block of code, in \<pre>. Its words are --ubc-color-text. Code in a line has no background. | `var(--ubc-color-surface)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-warn`, `--ubc-color-bad`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-focus`

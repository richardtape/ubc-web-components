# Molecules: reference `ubc-molecule`

## How it works {#how}

A molecule, written in SMILES.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.brief = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | What a person calls it. Every molecule needs one. |
| `describe` | `string` | What the drawing means, in words. A screen reader always says it, also when `caption` leaves it out. So do not write the answer of a question in it. |
| `brief` | `boolean` | It has no list to open, and no caption: for a label, a button or a projector. |
| `look` | `"figure" \| "board" \| "beside"` | The lines, the size, and where the words stand. With no look, it has the one of `data-molecules` around it, or `figure`. When only `data-molecules` changes, the list in words opens or closes at once. |
| `mark` | `string` | The atoms with a band around them, such as `2-4 7`. The numbers are those of the list in words. |
| `hydrogens` | `boolean` | It draws every hydrogen, when there is room for them. |
| `stereo` | `boolean` | It writes (R), (S), (E) and (Z), on the drawing and in the words. They can be the answer to a question. |
| `colors` | `boolean` | Oxygen, nitrogen and other elements have a colour. The letters stay. |
| `caption` | `string` | What people see beside the drawing: any of `name formula describe`, or `none`. It is all three, and `none` with `brief`. |
| `open` | `string` | The list in words starts open. Write `open="false"` to keep it closed in `beside`. |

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
| No name | The SMILES as text, or what `molecule()` made on the server. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-molecule {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-molecule-size` | The length of one bond. The default is that of the look "figure". In "beside" it is 1.9rem, and in "board" 2.5rem. It is never less than 1.2875rem, and never less than 20.6px, so that people can read the letters. With stereo, the least is 1.6375rem and 26.2px, because its letters are smaller. A drawing that is too wide for its place shrinks. One that is wider than 28 bonds always has the least length, except on a stage. | `1.7rem` |
| `--ubc-molecule-line` | The colour of the bonds. Keep it 3 to 1 on what is behind it. | `currentColor` |
| `--ubc-molecule-line-width` | How wide the line of a bond is, in units of the drawing. A bond is 24 units long, so 2px is a twelfth of its length. The default is that of the look "figure". In "beside" it is 1.6px, and in "board" 2px. | `1.25px` |
| `--ubc-molecule-label` | The colour of the letters. Keep it 4.5 to 1 on what is behind it. | `currentColor` |
| `--ubc-molecule-ground` | The colour behind the drawing and its words. In the look "board" the default is var(--ubc-color-surface). It does nothing in a label, a button, a link or a summary. | `transparent` |
| `--ubc-molecule-mark` | The colour of the band around marked atoms. The default is that of the look "figure". In "board" and "beside" it is a shade of --ubc-color-warn. | `var(--ubc-color-page)` |
| `--ubc-molecule-mark-edge` | The colour of the edge of that band. The default is that of the look "figure". In "board" and "beside" it is --ubc-color-warn. | `var(--ubc-color-control)` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-code-font` | The typeface of code and of keys. | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` |
| `--ubc-code-background` | The background of a block of code, in \<pre>. Its words are --ubc-color-text. Code in a line has no background. | `var(--ubc-color-surface)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-choice-background` | The background of a choice. In layout="sheet" the fallback is transparent. | `var(--ubc-color-surface)` |
| `--ubc-choice-edge-width` | Its thickness. Four values set each side: 0 0 1px 0 is a line below. In layout="sheet" the fallback is 0px. | `var(--ubc-control-edge-width, 2px)` |
| `--ubc-choice-radius` | The corners of a choice. In layout="sheet" the fallback is 0px. | `var(--ubc-control-radius, var(--ubc-radius))` |
| `--ubc-choice-chosen-background` | The background of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-text` | The words of the chosen choice. | `var(--ubc-color-on-action)` |
| `--ubc-choice-chosen-edge-width` | The thickness of that edge. In layout="sheet" the fallback is var(--ubc-choice-edge-width, 0px). | `var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))` |
| `--ubc-choice-padding` | The space between the edge of a choice and its words, at both ends of the line. A tile is small, so layout="tiles" uses a quarter of it, and layout="sheet" three quarters. Write the unit: 0px, not 0. | `1rem` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-warn`, `--ubc-text-s`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-text-stage`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

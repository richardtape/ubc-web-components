# Question: reference `ubc-question`

## How it works {#how}

**The right answer must never be in a page that is still asking.** A student can read the source of a page. So shuffle the lines and the partners, and never put the right order in an `id` or a `value`. This element cannot mark an answer.

A question that a person answers with more than a choice. They put lines in order, match them, fill the blanks, or write a number with its unit. To choose from answers that you wrote, use `ubc-choice`. The fields inside stay ordinary fields. The form posts them, with the script and without it. So two lines can have one place there, and the server checks.

Put a fieldset inside, with the question in its legend. After the legend:

- `order`: an `<ol>`. Each line has a label and a `<select>` with the places 1, 2 and so on.
- `match`: a `<ul>`. Each line has a label and a `<select>` with the partners.
- `blank`: a `<p>`. Each blank is an `<input>`, or a `<select>` to choose.
- `number`: a `<p>` with an `<input>`. Its unit is words, a `<select>` or a second `<input>`.

Each `<select>` begins with `<option value="">Choose</option>`. A field with no label needs an `aria-label`.

**A formula or a picture.** On a line, write its name for buttons and errors: `<li data-name="Graph A">`. For partners, give each option its name in words, and add a list with the drawings: `<ul data-partners><li data-value="2">…</li></ul>`. `data-value` is the `value` of the option.

**After the answer**, the server sends the question again with `<fieldset disabled>`. With no marks, it shows only what the person sent. The marks are those of `ubc-choice`: `<p data-mark="partly">` after the legend, for the whole question, and `<small data-mark="wrong">` after a field. The right answer is `<small data-answer="4">The answer is Builds proteins.</small>`, after the mark. Its value is the right `value`. A script that does this in the open page first disables the fieldset, and then writes the marks. The other way round, the marks are made empty.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `kind` | `"order" \| "match" \| "blank" \| "number"` | What a person does. It has no default. |
| `layout` | `"turns" \| "lines" \| "pieces"` | `turns` asks one small question after another, `lines` is a form with everything in sight, and `pieces` has pieces to press. The default is `turns`. |
| `required` | `boolean` | The form needs a whole answer. Without it, only half an order stops the form. |
| `shared` | `boolean` | In a match, two lines can have the same partner. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The question needs more or less space than before. `<ubc-stage>` uses this. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A fieldset with a legend, and the fields. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-choice-background` | The background of a choice. In layout="sheet" the fallback is transparent. | `var(--ubc-color-surface)` |
| `--ubc-choice-edge` | The edge of a choice. | `var(--ubc-control-edge, var(--ubc-color-control))` |
| `--ubc-choice-edge-width` | Its thickness. Four values set each side: 0 0 1px 0 is a line below. In layout="sheet" the fallback is 0px. | `var(--ubc-control-edge-width, 2px)` |
| `--ubc-choice-radius` | The corners of a choice. In layout="sheet" the fallback is 0px. | `var(--ubc-control-radius, var(--ubc-radius))` |
| `--ubc-choice-chosen-background` | The background of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-text` | The words of the chosen choice. | `var(--ubc-color-on-action)` |
| `--ubc-choice-chosen-edge` | The edge of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-edge-width` | The thickness of that edge. In layout="sheet" the fallback is var(--ubc-choice-edge-width, 0px). | `var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))` |
| `--ubc-choice-padding` | The space between the edge of a choice and its words, at both ends of the line. A tile is small, so layout="tiles" uses a quarter of it, and layout="sheet" three quarters. Write the unit: 0px, not 0. | `1rem` |
| `--ubc-choice-gap` | The space between two choices. In layout="tiles" the space is 0.8 of it. In layout="sheet" the fallback is 0px. | `0.625rem` |
| `--ubc-choice-weight` | The weight of the words of a choice. | `600` |
| `--ubc-choice-chosen-weight` | The weight of the words of the chosen choice. | `var(--ubc-choice-weight, 600)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-warn`, `--ubc-color-bad`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-5`, `--ubc-space-6`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

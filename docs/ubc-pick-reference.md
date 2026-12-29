# Long list: reference `ubc-pick`

## How it works {#how}

Chooses one or several from a long list, such as people, courses or learning objectives. The choices are ordinary checkboxes or radio buttons in your form, as in `ubc-choice`. Radio buttons mean one, and checkboxes mean several.

Put a fieldset inside, with the name of the list in its legend. For groups, put a fieldset with its own legend around each group, inside the first one. When two choices have the same words, tell them apart with `<small>` in the label.

**The search** finds the choices that have all the words, in any order, in the label, the group or the `<small>`. Capitals and accents do not matter. What is chosen stays chosen when the search does not show it.

**At most so many.** At `max`, the element closes the other boxes, and words say why. This is not as in `ubc-choice`, which closes nothing. The closed boxes have `aria-disabled`, and never `disabled`, so a person can still reach them. Write `disabled` yourself for a choice that nobody can take. Your server checks the limit too.

**A list that is too long for a page.** Write only what is chosen in the page, and let your server search. Listen to `ubc-pick-find`, and call `detail.answer(…)` in the listener at once, with a promise of `{ value, label, group?, note?, lang? }[]`. What it finds becomes real boxes in your form. For a page with no script, write a search field and its button inside, in one part with `slot="find"`. The element does not show that part, and the form does not post it.

The page can move when the script comes, because the element shows the list in another way.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name that the form posts. Give each input the same name. If one is different, the element changes it and warns. |
| `layout` | `"sheet" \| "list" \| "field"` | How the list shows. The default is `sheet`. |
| `max` | `number` | The most choices that a person can make, with checkboxes. |
| `required` | `boolean` | The form needs at least one choice. |
| `unit` | `string` | What the choices are, in the plural, such as `objectives`. The default is "choices". |

### Methods {#methods}

| Name | What it does |
|---|---|
| `choices()` | All the choices, as they are in the page now: `{ input, label, group, note }`. |
| `chosen()` | What is chosen now, in the order in which the person chose. |
| `set()` | Chooses this input, or takes it away, as a press does: the input sends `click`, `input` and `change`. It returns false when it is closed, or at the most. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-pick-find` | `CustomEvent<PickFind>` | A person stopped typing in the search. Give `signal` to `fetch`, and give the promise of the choices to `answer`. When nobody calls `answer`, the element searches the boxes in the page. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A fieldset with a legend, and one `<label><input> words</label>` for each choice. |
| `error` | The element puts its own error here, so that it is always in sight. Your app writes nothing here. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-text-s`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

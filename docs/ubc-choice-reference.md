# Choice: reference `ubc-choice`

## How it works {#how}

**The right answer must never be in a page that is still asking.** A student can read the source of a page. The server marks the answer after the person sends it, and only then sends a page with marks. This element cannot mark an answer itself. It closes a question that has marks, and then the form does not post the answer to that question.

A question that a person answers by choosing. It makes large choices from the inputs inside it, which stay ordinary inputs: the form posts them, with the script and without it.

Put a fieldset inside, with the question in its legend. A screen reader then says the question once, for the group. With no fieldset, the element is the group: name it with `aria-labelledby` or `aria-label`.

To group the choices, such as times by day, put a fieldset with its own legend around each group, inside the first one. For a choice that is not available, put `disabled` on its input, and say why in `<small>` in its label. For a group, put `disabled` on its fieldset, and say why in its legend.

**Times to book, and other choices in groups.** `layout` shows the groups in one of three ways. It needs the groups: a fieldset with a legend around each day, inside the first fieldset. With no groups it warns. The HTML is the same for each layout, and with no script the form works in each one.

- `tiles`: each day is open, in small tiles. Try this one first, because people can compare the days.
- `days`: one line for each day. A press opens its times and closes the other day. Use it for very many times. At first the day with the chosen time is open, or the first day with a free time. The line says what is chosen in its day. A day opens by itself when the person must see something in it. A day with nothing to choose has no button, and is open.
- `sheet`: one line for each time. Use it when each time has its own place, person or number of places.

**At most so many.** `max="2"` with `kind="many"` lets a person choose two. Nothing is disabled, because a person can change their mind. One more shows the error "Choose at most 2." at once, and the form waits. The person must know the limit before the first choice, so write it in the legend: `<small>Choose one or two.</small>`. The server checks it too.

**A choice that is gone while a person looks.** Set the property `unavailable`, a list of `{ value, why }`: `choice.unavailable = [{ value: '14-1045', why: 'Just taken.' }]`. The choice shows `why`. If the person did not choose it, it is disabled. If they did, it stays chosen, and a screen reader says it once. The form can still post it, so the server must refuse it. Give the whole list each time: a choice that is not in it is free again. A copy of the HTML, as `cloneNode` or a history snapshot makes, keeps `disabled`, so write the HTML of the choices again.

In a rating, put the words of an end in `<small>` in its label: `<label><input …> 1 <small>Not sure</small></label>`.

**After the answer is marked**, the server sends the question again, with the result in the HTML:

- `<fieldset disabled>`. Nobody can change the answer, and a form does not post it again. To let a person try again, the app links to a page that asks.
- The result of the question, after the legend: `<p data-mark="partly">Partly right.</p>`.
- In the label of each choice that needs one, a mark: `<small data-mark="right">You chose this. It is right.</small>`. The mark says what the choice is: `right`, `partly` or `wrong`. Mark a right choice that the person did not choose too. The words are the app's own, in its language and tone.
- An explanation with any HTML: `<div data-explains="choice">` after a label, or `<div data-explains="question">` last.

A rating asks for an opinion, so no number is right. It closes with `<fieldset disabled>`, shows the number that the person chose, and can have an explanation, but no marks.

To show the result without a new page, change what is inside the element, and keep the element. A screen reader then says the result once. If the focus was on a choice, it goes to the result.

A script that changes an answer must send a `change` event from the input, or the message can be late.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name that the form posts. Give each input the same name. If one is different, the element changes it and warns. |
| `kind` | `"one" \| "many" \| "rating"` | `one` and `rating` need radio buttons, and `many` needs checkboxes. A rating has at most ten numbers, on one line. The default is `one`. |
| `required` | `boolean` | The form needs an answer. For `many`, that is at least one. |
| `layout` | `"tiles" \| "days" \| "sheet"` | How to show choices in groups, such as times by day. It needs a fieldset with a legend around each group. It is not for a rating. |
| `max` | `number` | The most choices that a person can make, for `many`. Write the limit in words in the legend too. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `unavailable` | `{ value: string; why: string }[]` | The choices that are gone while the page is open. A choice that nobody chose is disabled and says why. A choice that the person chose stays, says why, and is announced once. Write `why` as a whole sentence that ends with a full stop, because other words can come after it. Give the whole list each time. An empty list makes all of them free again. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A fieldset with a legend, and one `<label><input> words</label>` for each choice. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-choice {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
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

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-warn`, `--ubc-color-bad`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

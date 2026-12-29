# Message: reference `ubc-message`

## How it works {#how}

What the page says to a person: it is saved, it failed, or there is nothing here yet.

To say something new, change the words. The same words again count as new: `message.textContent = 'Saved.'`. Or write the words in the page once, with `hidden`, and set `message.hidden = false` each time something is saved.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.kind = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `kind` | `"empty" \| "saved" \| "failed" \| "info"` | The default is "info". "saved" stays for 6 s, and then until the person next presses a key or the pointer, anywhere in the page. So a person has the time to read it. The time stops while the pointer or the focus is on it. It does not go when it holds a link, a button or another control. It then sets its own `hidden`. New words, or `hidden = false`, show it again. "failed" stays until the page changes it, and a screen reader says it at once. "empty" is for a place with nothing in it. Put a heading first, then one sentence, then the button that starts. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `hidden` | `boolean \| 'until-found'` | Whether the message is hidden. A "saved" message sets this when it goes, at the first press after 6 s. Set it to `false` each time something is saved. A message that went shows again, and a screen reader says it. A "saved" message that still shows has all of its 6 s again, and is not said again. After `true`, `false` always shows a new message, also when both are in one task. Do this before each try that can fail. Do not set it in a function that draws the page again and again. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The words. With no words, the message does not show. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-message {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-message-background` | The background of ubc-message. The kind "failed" has the page colour and an edge. The kind "empty" has no box. | `var(--ubc-color-surface)` |
| `--ubc-message-padding` | The space inside it. | `var(--ubc-space-3)` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-heading-letter-spacing` | The letter spacing of h1. | `-0.028em` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-bad`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-focus`

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-message::part(box)` in your stylesheet.

| Part | What it is |
|---|---|
| `box` | The box around the words. |

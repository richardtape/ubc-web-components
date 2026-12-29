# Chat message: reference `ubc-turn`

## How it works {#how}

One message of a conversation, with the name of its writer. Put it in `ubc-chat`.

On your server, `turnsToHtml` writes it. In a browser, `ubc-chat` makes it from its data. So you seldom write this tag.

The writer is always in words. After the name of an AI stands “AI”, and no setting takes it away. The words of an AI are inside a line. What your app says stands outside that line: the sources, or that a reply is not complete.

| `state` | What the message says |
|---|---|
| `writing` | Climate tutor is writing. |
| `stopped` | This reply was stopped. It is not complete. |
| `cut` | This reply was cut off. It is not complete. |
| `failed` | We could not get a reply. Your message is still here. |

The last three also have the button “Try again”, when the `ubc-chat` has a box and the person wrote the message before the reply.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.from = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `from` | `"me" \| "person" \| "model"` | Who wrote it: the person who looks at the page, another person, or an AI. |
| `by` | `string` | The name of the writer. A message from "me" says “You”. |
| `state` | `"done" \| "writing" \| "stopped" \| "cut" \| "failed"` | Whether the message is complete. The default is "done". |
| `heading` | `number` | The level of the heading with the name, from 1 to 5. The default is 2. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `prose` | `UbcProse \| null` | The `ubc-prose` with the words of an AI, or `null`. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-again` | `CustomEvent<{ id: string }>` | A person pressed “Try again”. `ubc-chat` listens, and sends the message again. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The words. For an AI, a `ubc-prose`. For a person, a paragraph. |
| `sources` | The `ubc-sources` of the message. The element puts it there by itself. |
| `actions` | Buttons of your app for this message, such as “Report this answer”. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-turn {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-turn-me-background` | The background of the messages of the person who looks at the page. Without it, that is a shade of --ubc-color-action for "round". | `var(--_turn-me, var(--ubc-color-surface))` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-turn::part(number)` in your stylesheet.

| Part | What it is |
|---|---|
| `number` | The number of the message, in the layout "transcript". |
| `name` | The heading with the name of the writer. |
| `words` | The box around the words. |
| `state` | The sentence that says that a reply is not complete. |
| `again` | The button “Try again”. |

# Conversation: reference `ubc-chat`

## How it works {#how}

A conversation: with an AI, between people, or both. The messages, the box to write in, and the reply that arrives.

The page works before the script. Your server writes the messages with `turnsToHtml`, and the forms post. With the script, a press on Send gives your app the event `ubc-send`. Call `detail.answer(fetch('/chat', detail.request))` in its listener at once. When nobody calls `answer`, the form posts as usual. The box must have the name `message`.

**The layouts.** The HTML is the same in each one, so you can change the layout at any time.

| `layout` | What it looks like | Use it for |
|---|---|---|
| `transcript` | A number, a name in the margin, the words | Most conversations, and a talk that the class discusses later |
| `study` | The question is a large heading, and the sources stand beside the answer | A tutor with long answers |
| `round` | Each person has a soft shape, and the AI has a sheet across the page | A seminar with many people |
| `facing` | One exchange at a time, in large words | A role-play, and a projector |

**What stays in its place.** After Send, the message goes to the top of the window and the reply grows below it. Then nothing moves by itself. When something above the reader changes its height, the words that the reader looks at stay where they are.

**What a screen reader hears.** The reply is in no live region. A person hears that the message is sent, that the reply is still coming, and how it ended. A reply of 40 words or fewer is read out. For a longer one, the person hears its length.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.name = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | What the conversation is about. A screen reader says it. |
| `layout` | `"transcript" \| "study" \| "round" \| "facing"` | How it looks. The default is "transcript". |
| `by` | `string` | The name of the AI that answers. The default is "Assistant". |
| `links` | `string` | The addresses that a link in a reply can start with, as in `ubc-prose`. The default is none. |
| `heading` | `number` | The level of the heading of each message, from 1 to 5. The default is 2. |
| `enter` | `"send" \| "line"` | What Enter does in the box. With "send", Shift and Enter makes a new line. On a phone, Enter always makes a new line. The default is "send". |
| `sources` | `"open" \| "folded"` | Whether the sources of a reply show. A folded line says how many are not checked. The default is "open" in the layout "study", and "folded" in the others. |
| `history` | `"all" \| "last"` | With "last", only the last exchange shows, and one button shows the others. The default is "last" in the layout "facing", and "all" in the others. |
| `start` | `number` | The number of the first message, when a link leads to older ones. The default is 1. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `turns` | `{ id: string; from: 'me' \| 'person' \| 'model'; by?: string; text: string; lang?: string; state?: 'done' \| 'writing' \| 'stopped' \| 'cut' \| 'failed'; sources?: { id: string; title: string; by?: string; href?: string; known?: boolean; places?: { page?: string; quote?: string; checked?: boolean }[] }[] }[]` | All messages, in order. Set the whole list again when something changes, such as after a live update. Only what is new is drawn, and the reader keeps the place. A message that is not in the list goes. A message on its way, and a reply that arrives, stay. |

### Methods {#methods}

| Name | What it does |
|---|---|
| `stop()` | Stops the reply that arrives, or the message that is on its way. The words that came stay. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-send` | `CustomEvent<Send>` | A person sends a message. `text` is the message. `again` is true after “Try again”. Give `request` to `fetch`, and give the result to `answer`. |
| `ubc-stop` | `CustomEvent<{ id: string, text: string }>` | A person stopped a reply. `text` has the words that came. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The messages, each a `ubc-turn` with an `id`. |
| `top` | The heading of the page and a sentence, in line with the messages. |
| `earlier` | A link to older messages. |
| `starters` | A form with first questions, each a button with the name `message`. It goes when there is a message. |
| `box` | The form to write in. Without it, the conversation is only for reading. |
| `note` | Your words below the box, such as who can read the conversation. They replace “AI can be wrong. Check what matters.” |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-chat {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-chat-width` | The widest that ubc-chat becomes. Without it, that is 60rem, 46rem for "round" and 64rem for "facing". | `var(--_chat-width, 60rem)` |
| `--ubc-chat-height` | The least height of ubc-chat with a box, so that the box is at the bottom of the window. Use 0px when it is one part of a page. Write the unit. | `calc(100dvh - 6.5rem)` |
| `--ubc-chat-bar-background` | The background of the bar with the box. Words of the page are on it. | `var(--ubc-color-page)` |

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

`--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-6`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-chat::part(bar)` in your stylesheet.

| Part | What it is |
|---|---|
| `bar` | The part at the bottom of the window, with the box. |
| `note` | The line below the box. |
| `stop` | The button “Stop”. |
| `latest` | The button that goes to the newest message. |
| `history` | The button that shows or hides the earlier messages. |

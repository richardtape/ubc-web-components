# Timer: reference `ubc-timer`

## How it works {#how}

The time that is left, for a class activity or a quiz. The clock of the server decides, so a wrong clock on the computer changes nothing.

At the end it only says so. It sends no form, and locks no field: the app decides what closes. A paragraph inside it, such as "Your time ends at 11:05 am.", shows while the time runs, and before the script loads. A form always shows. Put `data-ubc-more` on the button of the app for more time. The warnings then name it, and it becomes the main button in the last minute.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.ends = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `ends` | `string` | When the time ends, with a zone: "2027-01-14T19:05:00Z". |
| `now` | `string` | The time of the server when it made the page. Give it with `ends`. |
| `left` | `number` | The seconds that are left, for a timer that is paused. Then leave out `ends`. |
| `total` | `number` | The whole time, in seconds. The line needs it. |
| `look` | `"clock" \| "line" \| "sentence"` | The default is "clock" in a `<ubc-stage>`, and "line" on other pages. |
| `finish` | `"large" \| "quiet"` | How large "Time is up" is on a stage. The default is "large". |
| `exception` | `"live" \| "essential" \| "open"` | Why there is no form for more time. "open": nothing closes at the end. "live" and "essential" are the exceptions of WCAG 2.2.1: a real-time event, or a limit that the activity cannot be without. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `time` | `TimerTime \| undefined` | Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added", when there was still time left, or in a pause. Give a time for something else, such as the next question, another `round`. Then nothing was added. Each answer has the `round` of its time. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-time-ask` | `CustomEvent<{}>` | The page shows again, the computer slept, the network is back, or the script came late. Get the time from your server, and set `time`. |
| `ubc-time-up` | `CustomEvent<{}>` | The time ended while the page was open. |
| `ubc-refit` | `CustomEvent<null>` | The timer needs more or less space than before. `<ubc-stage>` uses this. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The end in words, and forms. |
| `words` | Do not use it. The timer puts your paragraphs here itself, and each other part without a link, button or field. |
| `up` | Words for after the end. Write them with `hidden`: the timer shows them at the end. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-timer {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-timer-size` | The size of the figures of ubc-timer, and of "Time is up". With the look clock, the large figures on a page are 4.8 times this. A sentence on a page is a little smaller than this. On a stage this does nothing: a clock and a line follow the window, and a sentence follows the size of the words there. | `1.875rem` |
| `--ubc-timer-weight` | The weight of the figures, as a number. In the last minute it is 100 more. The large figures of the look clock are lighter until then. On a stage this does nothing for a clock. | `750` |
| `--ubc-timer-background` | The background of the strip. With the look clock on a page it is the colour of the header, until you set this. A clock on a stage takes its colours from the theme. | `var(--ubc-color-page)` |
| `--ubc-timer-text` | The figures, the words, the button and the focus ring in the strip. With the look clock on a page they are light, until you set this. | `var(--ubc-color-text)` |
| `--ubc-timer-line` | The line that is as long as the time that is left. | `var(--ubc-color-action)` |
| `--ubc-timer-line-size` | The thickness of that line. On a stage it follows the window. In the last minute it is 1.5 times this. Use 0px for no line. Write the unit. | `0.5rem` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |
| `--ubc-timer-room` | Read only. The height at the top of the page that the strip of ubc-timer covers, and a little more. The page keeps it free for what gets the focus. | `auto` |

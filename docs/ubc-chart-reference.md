# Bar chart: reference `ubc-chart`

## How it works {#how}

Bars that compare how many people gave each answer. Each bar has its label and its number in the open. On a `<ubc-stage>` the chart fills the space, and its words are as large as the space allows.

Give it `rows`, or put a table in it. Do not do both: the chart does not read its table after the app sets `rows`.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.total = 24`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `total` | `number` | The count that makes a full bar, such as the number of people. The default is the sum of the counts. With a total, a screen reader says each count as "5 of 24". |
| `unit` | `string` | What is counted, in the plural. The default is "answers". |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `rows` | `{ label: string; count: number; lang?: string }[]` | The bars, from top to bottom: a list of `{ label: string, count: number }`. Give all of them each time. A bar moves when its count is new. A row can also have `lang`, the language of its label, such as "ar". A screen reader then reads the label with the right voice. A count is a number of zero or more, or text with only digits, such as "3". The chart gives it back as a number. A label is text. It can also be a number, or `null`, which shows as "(no label)". With any other value, such as the count "1,250", "3.5" or `null`, the chart does not change. The console names the first wrong row. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The chart needs more or less space than before. `<ubc-stage>` uses this. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A table with a label and a number in each row, such as `<tr><th scope="row">Ozone</th><td>1</td></tr>`. It shows when the script does not load. The chart follows each change in it. A caption stays above the bars. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-chart {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-chart-bar` | The drawn part of a bar. It has the hue of the action colour, at a brightness that words are easy to read on. In xyz-d65, y is that brightness, so every hue is safe. | `light-dark(color(from oklch(from var(--ubc-color-action) 0.65 min(c * 0.85, 0.145) h) xyz-d65 calc(x * 0.2723 / y) 0.2723 calc(z * 0.2723 / y)), color(from oklch(from var(--ubc-color-action) 0.55 min(c * 1.5, 0.156) h) xyz-d65 calc(x * 0.164 / y) 0.164 calc(z * 0.164 / y)))` |
| `--ubc-chart-track` | The full length behind a bar. | `var(--ubc-color-page)` |
| `--ubc-chart-edge` | The thin edge of the track. | `var(--ubc-color-line)` |
| `--ubc-chart-bar-size` | The thickness of a bar, measured from the bottom of its row. 100% is a full band behind the words. | `100%` |
| `--ubc-chart-bar-room` | The height below the words that is kept for the bar. Make it more than the size to put a line below the words. | `0px` |
| `--ubc-chart-bar-radius` | The corners of the drawn part. | `0px` |
| `--ubc-chart-row-height` | The least height of a row. | `3rem` |
| `--ubc-chart-gap` | The space between two rows. | `max(0.3em, 0.5rem)` |
| `--ubc-chart-radius` | The corners of the track. | `var(--ubc-radius)` |
| `--ubc-chart-words-align` | Where the words are in a row that is taller than them. Use end for a line below the words. | `center` |
| `--ubc-chart-words-inset` | The space between the words and each end of the track. | `max(0.8em, 1rem)` |
| `--ubc-chart-label-weight` | The weight of a label. | `650` |
| `--ubc-chart-count-weight` | The weight of a number. | `800` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-2`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-chart::part(caption)` in your stylesheet.

| Part | What it is |
|---|---|
| `caption` | The caption of the table. |
| `row` | A row: a bar and its words. |
| `track` | The full length behind a bar. |
| `bar` | The drawn part of a bar. |
| `label` | The label of a row. |
| `count` | The number of a row. |
| `none` | The words that say that there are no answers yet. |

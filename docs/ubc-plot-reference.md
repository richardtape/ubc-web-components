# Plot: reference `ubc-plot`

## How it works {#how}

A line, scatter, histogram or box plot. It always has its numbers as a table, under "The numbers".

Put a table in it, or give it `data`. Do not do both: the plot does not read the rows of its table after the app sets `data`. The caption of the table is the name of the picture, also with `data`.

Before there is data, it keeps the room of the picture and of "The numbers". The first data can still add a key, the words of an axis from a heading, or room for many groups. Give `x-label`, `y-label` and `unit` to have those words from the start.

A quartile is between two values, by linear interpolation, as in `QUARTILE.INC` of Excel. A bin has its lower edge and not its upper one, and the last bin has both. A bar for one whole number has that number only.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.kind = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `kind` | `"line" \| "scatter" \| "histogram" \| "box"` | What it draws. The default is "line". |
| `layout` | `"plain" \| "reader" \| "panels"` | How it stands. The default is "plain". |
| `x-label`, in a script `xLabel` | `string` | The words below the x axis. The default is the heading of the first column, when it says that. |
| `y-label`, in a script `yLabel` | `string` | The words above the y axis. The default is the heading of the only column of values. |
| `unit` | `string` | The unit of the values, such as "°C". In a histogram it is what is counted, such as "students". |
| `min` | `number` | The low end of the axis of values. The axis always holds each value, so it can start lower. On a histogram it does nothing: that always starts at 0. |
| `max` | `number` | The high end of the axis of values. The axis always holds each value, so it can end higher. On a histogram it does nothing. |
| `bins` | `number` | How many bins a histogram has, from 1 to 100. Without it, whole numbers with less than 20 from the lowest to the highest have a bar for each number. For all else, the default follows the number of values. |
| `whiskers` | `"all" \| "1.5"` | Where the whiskers of a box end. "all" is the default: at the lowest and the highest value. With "1.5" they end within 1.5 times the length of the box, and each value beyond is a point. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `data` | `PlotData \| undefined` | The data, as `{ series: [{ name, points }] }` for a line and a scatter, and `{ series: [{ name, values }] }` for a histogram and a box. Give all of it each time. A point is `[x, y]`. The x is a number, an ISO date such as "2026-03-02", or a word. A y of `null` breaks the line. A series can also have `lang`, the language of its name, such as "ar". When a value is wrong, the plot keeps the last good data of this kind. The console names the first wrong value. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The plot needs more or less space than before. `<ubc-stage>` uses this. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A table with a row for each place, and a column for each series. It shows when the script does not load. The plot follows each change in it. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-plot {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-plot-1` | The first colour of ubc-plot. Keep each of the four 3 to 1 on the page. | `var(--ubc-color-action)` |
| `--ubc-plot-2` | The second colour of ubc-plot. | `light-dark(#d4580a, #e76624)` |
| `--ubc-plot-3` | The third colour of ubc-plot. | `light-dark(#00a088, #00a888)` |
| `--ubc-plot-4` | The fourth colour of ubc-plot. | `light-dark(#8a3ffc, #c77dff)` |
| `--ubc-plot-bar` | The bars of a histogram and the boxes of a box plot. | `var(--ubc-plot-1, var(--ubc-color-action))` |
| `--ubc-plot-grid` | The thin lines behind the marks. | `var(--ubc-color-line)` |
| `--ubc-plot-line-width` | The thickness of a line. It follows the size of the words. | `calc(1.5px + 0.07em)` |
| `--ubc-plot-point-size` | The width of a point. It follows the size of the words. | `0.6em` |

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

`--ubc-text-s`, `--ubc-text-m`, `--ubc-space-2`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-plot::part(caption)` in your stylesheet.

| Part | What it is |
|---|---|
| `caption` | The caption of the table. |
| `key` | The names of the series, each with its line and its shape. |
| `picture` | The box with the picture. |
| `tip` | The values near the pointer. |
| `numbers` | The part that opens to show the table. |

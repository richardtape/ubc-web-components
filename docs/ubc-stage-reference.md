# Projector page: reference `ubc-stage`

## How it works {#how}

A page for a projector. It fits its window with no scrolling, and makes its words as large as the space allows.

It is a whole page, so it does not work inside `<ubc-app>`.

It gives its size to its content as `--ubc-stage-size`. An element with parts in its own shadow root reads `var(--ubc-stage-size, var(--ubc-text-m))`. When that element needs more or less space than before, it sends the event `ubc-refit`. A timer sends it too when it needs another place, and not when only its figures change.

The words in `side` become smaller when they do not fit, to 24 px and no less. Then the stage has the state `side-full`, so a page can hide a picture there: `ubc-stage:state(side-full) .picture { display: none }`. If the rest does not fit then, the column scrolls. Its content can read its room as `100cqh`.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.scheme = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `scheme` | `"light" \| "dark"` | The colours. The default is "light", also when the computer uses dark colours. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| `title` | The question, in a heading. A paragraph here is a smaller line below the question. |
| No name | The answers. A chart or a table fills the space. |
| `side` | What is beside the question, such as how to join late. It stands in a column at the side, over the whole height of the window. |
| `timer` | One `<ubc-timer>`. A clock is in the column at the side, above what is in `side`. A line is at the top, and a sentence is below the question. |
| `aside` | A line at the bottom, such as how to join. Put a code in `<code>`, or in an element with `class="join-code"`, as in the aside of ubc-app. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-stage {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-columns` | The columns of ubc-stage. One column puts the question above its answers. Two put it beside them. | `minmax(0, 1fr)` |
| `--ubc-stage-padding` | The space around the page of ubc-stage. In a small window it is always 1.5rem 1.25rem 0. | `4.5vh 4vw 0` |
| `--ubc-stage-gap` | The space between the question and its answers: first when it is above them, then when it is beside them. | `3.5vh 5vw` |
| `--ubc-stage-title-background` | A band behind the question, from the top of the window to 2.5vh below the words. Use it with one column, and with a gap of 4vh or more. | `transparent` |
| `--ubc-stage-title-text` | The words of the question. | `var(--ubc-color-text)` |
| `--ubc-stage-note-text` | The smaller line below the question. | `var(--ubc-color-muted)` |
| `--ubc-stage-side-width` | The width of the column at the side of ubc-stage, as a part of the window. With a clock in it, the column is 33% until you set this. | `23%` |
| `--ubc-stage-side-background` | The background of that column. | `var(--ubc-color-surface)` |
| `--ubc-stage-aside-align` | Where the parts of the line at the bottom are. Use start to put them together. | `space-between` |
| `--ubc-join-panel-background` | The panel behind the words of join-picture, on ubc-stage. | `light-dark(var(--ubc-color-text), var(--ubc-color-page))` |
| `--ubc-join-panel-text` | The words on that panel. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-join-code-text` | The large code of join-letters, on ubc-stage. | `light-dark(var(--ubc-color-action), var(--ubc-color-text))` |
| `--ubc-join-line-background` | The band of join-line, the code at the bottom of a question. It reaches the edges of the window. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-join-line-text` | The words on that band. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-heading-letter-spacing` | The letter spacing of h1. | `-0.028em` |
| `--ubc-timer-size` | The size of the figures of ubc-timer, and of "Time is up". With the look clock, the large figures on a page are 4.8 times this. A sentence on a page is a little smaller than this. On a stage this does nothing: a clock and a line follow the window, and a sentence follows the size of the words there. | `1.875rem` |
| `--ubc-timer-line-size` | The thickness of that line. On a stage it follows the window. In the last minute it is 1.5 times this. Use 0px for no line. Write the unit. | `0.5rem` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-text-xl`, `--ubc-text-stage`, `--ubc-space-4`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-stage::part(title)` in your stylesheet.

| Part | What it is |
|---|---|
| `title` | The area of the question. |
| `content` | The area of the answers. |
| `side` | The column at the side. |
| `aside` | The line at the bottom. |

# Table: reference `ubc-table`

## How it works {#how}

A table that people can sort, filter and read on a phone. It improves the table inside it, or draws one from `columns` and `rows`.

Use the table inside it when the server writes the rows, or when a cell has a link or a button. That table shows without the script too. Use `columns` and `rows` when a script has the data. Put `<table><caption>Bookings</caption></table>` inside to give that table a name.

A value in `rows` is text, a number, `true`, `false`, a `Date` or nothing. `true` shows as "Yes" and `false` as "No". 1 and 0 show as 1 and 0. SQLite gives them for true and false, so give `true` and `false` to show "Yes" and "No". A `Date` shows as in JSON: "2026-01-09T18:15:00.000Z". Write a date for people as text, and give the `Date` to `sort`. `null` and a value that is not there are an empty cell. Another value, such as a list, an object or `NaN`, is an empty cell too. The console then names the column and the row, and that column has no sort button. The other rows and columns are as usual.

When the table has little space, each row shows as a block, and each cell shows the name of its column.

A column sorts when its order is certain: every cell is words, or a number in the same way, such as "9.5", "95%" or "8/10". Another column has no sort button, and the console names it, with the first cell that is the reason. An empty cell is always last. Dates such as "2026-01-09", "2026-01-09 18:15:00" and "2026-01-09T18:15:00Z" sort when a column has one way to write them. All have a space or all have a T, and all have the same time zone or all have none. For words in another language, put the table in the HTML and write `lang` on the table, the row or the cell. `rows` cannot say it.

To give a column an order, do one of these:

- Say that it is numbers, with `number: true` or with `data-number` on its heading. A word such as "excused" is then after the numbers.
- Give each heading its own words. In the HTML, two columns with the same words do not sort. From `columns`, they do.
- Give each cell its place, with `sort: "otherKey"` or with `data-sort`: `<td data-sort="2026-01-09">January 9</td>`, `<td data-sort="3.7">A-</td>`. Do this for dates in words, days of the week and letter grades.

A cell with an input, or with a picture and no words, has no order of its own. A picture beside words does not change their order. Give each cell in that column a `data-sort`: `<td data-sort="88"><input value="88"></td>`. When a person changes the control, set it again: `input.onchange = () => { input.closest('td').dataset.sort = input.value }`. Write a decimal with a point, "9.5", in every language. "1.200" is read as 1.2, so do not write a point between thousands. Numbers from `rows` are always right.

Each group of rows sorts by itself. A group is a `<tbody>`, or the rows below a row with words in its first cell only. Write `<th scope="row">` for a person, so a person with no grades is not a group. Put totals in a `<tfoot>`: another row sorts with the others. Do not use `rowspan` in the rows: such a table does not sort, filter or show blocks. It scrolls sideways. `number` and `data-number` also put the numbers at the end of their cells. With `wide`, a heading that is merged over the names and other columns lets the names scroll away.

On a `<ubc-stage>` it shows the table alone, because nobody can press a control on a projector.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.sortable = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `sortable` | `boolean` | Each heading sorts its column. A third press gives the first order again. |
| `filter` | `boolean` | A search box finds the rows that have the words in one of their cells. |
| `download` | `string` | The address of a file with the table, such as "/results.csv". The server makes the file. |
| `wide` | `boolean` | The table keeps its columns in a small space, and scrolls sideways. The cells with `scope="row"` stay in place. Use it for a table that people compare across many columns. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `columns` | `{ key: string; label: string; number?: boolean; name?: boolean; sort?: string }[]` | The columns, from first to last: a list of `{ key, label }`. `key` is the name of the value in each row, and `label` is the heading. Add `name: true` to the column that names its row, and `number: true` to a column of numbers. Add `sort: "startsAt"` to sort a column by another value of the row, such as a date. Give each row that value, or `null` when it has none. |
| `rows` | `Record<string, string \| number \| boolean \| Date \| null \| undefined>[]` | The rows, from top to bottom: a list of objects with a value for each column. A value is a string, a number, a boolean, a `Date` or `null`. Give all of them each time. Give each row its own `id`, so a person keeps their place when the rows change. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The table needs more or less space than before. `<ubc-stage>` uses this. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A `<table>` with a `<thead>`. Put `<th scope="row">` in the cell that names its row. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |
| `--ubc-table-stripe` | The background of every second row of a table. Use transparent for no stripes. | `var(--ubc-color-surface)` |
| `--ubc-table-cell-padding` | The space above and below the words of a cell. On a stage it follows the size of the words. | `0.75rem` |
| `--ubc-table-line` | The thin line below each row. | `transparent` |
| `--ubc-table-inset` | The space between the words and the two sides of a table. Use 0px when a table has no stripes. Write the unit: 0px, not 0. In a box that scrolls it is at least 6px. | `min(0.75em, 2vw)` |
| `--ubc-table-first-row-background` | The background of the first row, when its cells are headings. The corner is a part of the first row. | `transparent` |
| `--ubc-table-first-row-text` | The words, links and quiet buttons in the first row. | `var(--ubc-color-text)` |
| `--ubc-table-first-row-weight` | The weight of the words in the first row. | `800` |
| `--ubc-table-first-row-line` | The line below the first row. With more than one row of headings, it is below the last one. | `var(--ubc-color-text)` |
| `--ubc-table-first-row-line-width` | The thickness of that line. | `max(2px, 0.06em)` |
| `--ubc-table-first-column-background` | The background of the first column, when its cells are headings. A stripe shows through it. | `transparent` |
| `--ubc-table-first-column-text` | The words, links and quiet buttons in the first column. | `var(--ubc-color-text)` |
| `--ubc-table-first-column-weight` | The weight of the words in the first column. | `650` |
| `--ubc-table-first-column-line-width` | The thickness of a line beside the first column. The line has the colour of the words there. | `0px` |
| `--ubc-table-scrolled-line` | The line beside the names of the rows, while other columns of ubc-table are under them. | `var(--ubc-color-control)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-table-name-size` | Read only. The greatest width of the names of the rows in ubc-table with the attribute wide. | `none` |
| `--ubc-table-box-size` | Read only. The width of the box that a table scrolls in, for its caption. | `100%` |

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-table::part(tools)` in your stylesheet.

| Part | What it is |
|---|---|
| `tools` | The controls above the table. |
| `search` | The search box. |
| `sort` | The list of orders. It shows when each row is a block. |
| `count` | The number of rows. |
| `download` | The link to the file. |
| `none` | The words that show when there are no rows. |

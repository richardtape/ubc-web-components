# ubc-table
Records that people sort, search and read on a phone. When a script has the data, set `columns` and `rows`:

<!-- part whole/laptop.html | <ubc-table | </ubc-table> -->

<!-- part table/data.js | const table | const table | table.columns | ] | table.rows = [ | 's1' | ] | ] -->

- Each row has its own `id`, and a value for each `key` and `sort`: text, a number, `true`, `false`, a `Date` or `null`.
- `name` marks the column that names the row, and `number` marks numbers.
- `sort` names another value to sort by, for "2nd" or a date in words. In HTML, write `data-sort` on the cell.

When a cell needs a link or a button, the server writes the `<table>` inside. It has a `<thead>`, and `<th scope="row">` names each row. Give a column of buttons an empty `<td>` in the `<thead>`. Then it has no sort button.

- `sortable`: a heading sorts when its column has a clear order. `filter`: a search box.
- `download`: the address of a file that your server makes.
- `wide`: keeps many columns, and scrolls sideways.

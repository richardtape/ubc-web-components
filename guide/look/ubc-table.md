# The look of ubc-table

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

Thin lines and no stripes, for a table with this class. For tighter rows, make `--ubc-table-cell-padding` smaller.

```css
.quiet-lines {
--ubc-table-stripe: transparent;
--ubc-table-line: var(--ubc-color-line);
--ubc-table-inset: 0px;
--ubc-table-first-row-weight: 500;
--ubc-table-first-row-line-width: 1px;
--ubc-table-first-column-weight: 400;
}
```

| Name | What it sets | Default |
|---|---|---|
| `--ubc-table-stripe` | The background of every second row of a table. Use transparent for no stripes. | `var(--ubc-color-surface)` |
| `--ubc-table-first-row-line-width` | The thickness of that line. | `max(2px, 0.06em)` |
| `--ubc-table-line` | The thin line below each row. | `transparent` |
| `--ubc-table-first-column-weight` | The weight of the words in the first column. | `650` |
| `--ubc-table-inset` | The space between the words and the two sides of a table. Use 0px when a table has no stripes. Write the unit: 0px, not 0. In a box that scrolls it is at least 6px. | `min(0.75em, 2vw)` |
| `--ubc-table-first-row-weight` | The weight of the words in the first row. | `800` |
| `--ubc-table-first-row-background` | The background of the first row, when its cells are headings. The corner is a part of the first row. | `transparent` |
| `--ubc-table-first-column-line-width` | The thickness of a line beside the first column. The line has the colour of the words there. | `0px` |
| `--ubc-table-cell-padding` | The space above and below the words of a cell. On a stage it follows the size of the words. | `0.75rem` |
| `--ubc-table-first-row-text` | The words, links and quiet buttons in the first row. | `var(--ubc-color-text)` |
| `--ubc-table-first-row-line` | The line below the first row. With more than one row of headings, it is below the last one. | `var(--ubc-color-text)` |
| `--ubc-table-first-column-background` | The background of the first column, when its cells are headings. A stripe shows through it. | `transparent` |
| `--ubc-table-first-column-text` | The words, links and quiet buttons in the first column. | `var(--ubc-color-text)` |
| `--ubc-table-scrolled-line` | The line beside the names of the rows, while other columns of ubc-table are under them. | `var(--ubc-color-control)` |
| `--ubc-table-name-size` | Read only. The greatest width of the names of the rows in ubc-table with the attribute wide. | `none` |
| `--ubc-table-box-size` | Read only. The width of the box that a table scrolls in, for its caption. | `100%` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-control-background`
- `--ubc-control-edge`
- `--ubc-control-edge-width`
- `--ubc-control-height`
- `--ubc-control-radius`
- `--ubc-button-weight`
- `--ubc-button-quiet-text`

When no value does what you need, use a part: `ubc-table::part(tools)`.

- `tools`: The controls above the table.
- `search`: The search box.
- `sort`: The list of orders. It shows when each row is a block.
- `count`: The number of rows.
- `download`: The link to the file.
- `none`: The words that show when there are no rows.

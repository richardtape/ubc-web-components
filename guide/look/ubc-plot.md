# The look of ubc-plot

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-plot-2` | The second colour of ubc-plot. | `light-dark(#d4580a, #e76624)` |
| `--ubc-plot-3` | The third colour of ubc-plot. | `light-dark(#00a088, #00a888)` |
| `--ubc-plot-4` | The fourth colour of ubc-plot. | `light-dark(#8a3ffc, #c77dff)` |
| `--ubc-plot-1` | The first colour of ubc-plot. Keep each of the four 3 to 1 on the page. | `var(--ubc-color-action)` |
| `--ubc-plot-bar` | The bars of a histogram and the boxes of a box plot. | `var(--ubc-plot-1, var(--ubc-color-action))` |
| `--ubc-plot-grid` | The thin lines behind the marks. | `var(--ubc-color-line)` |
| `--ubc-plot-line-width` | The thickness of a line. It follows the size of the words. | `calc(1.5px + 0.07em)` |
| `--ubc-plot-point-size` | The width of a point. It follows the size of the words. | `0.6em` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-control-edge`
- `--ubc-control-edge-width`
- `--ubc-control-height`
- `--ubc-control-radius`
- `--ubc-button-weight`
- `--ubc-button-quiet-text`

When no value does what you need, use a part: `ubc-plot::part(caption)`.

- `caption`: The caption of the table.
- `key`: The names of the series, each with its line and its shape.
- `picture`: The box with the picture.
- `tip`: The values near the pointer.
- `numbers`: The part that opens to show the table.

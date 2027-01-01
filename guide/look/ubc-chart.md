# The look of ubc-chart

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

Thin bars below the words:

```css
:root {
…
--ubc-chart-bar: var(--ubc-color-action);
--ubc-chart-track: light-dark(#d5dde7, #0c3059);
--ubc-chart-edge: transparent;
--ubc-chart-bar-size: 0.3em;
--ubc-chart-bar-room: 0.4em;
--ubc-chart-words-align: end;
--ubc-chart-words-inset: 0;
--ubc-chart-label-weight: 400;
--ubc-chart-count-weight: 400;
…
}
```

| Name | What it sets | Default |
|---|---|---|
| `--ubc-chart-words-inset` | The space between the words and each end of the track. | `max(0.8em, 1rem)` |
| `--ubc-chart-track` | The full length behind a bar. | `var(--ubc-color-page)` |
| `--ubc-chart-edge` | The thin edge of the track. | `var(--ubc-color-line)` |
| `--ubc-chart-gap` | The space between two rows. | `max(0.3em, 0.5rem)` |
| `--ubc-chart-label-weight` | The weight of a label. | `650` |
| `--ubc-chart-bar` | The drawn part of a bar. It has the hue of the action colour, at a brightness that words are easy to read on. In xyz-d65, y is that brightness, so every hue is safe. | from `--ubc-color-action` |
| `--ubc-chart-bar-size` | The thickness of a bar, measured from the bottom of its row. 100% is a full band behind the words. | `100%` |
| `--ubc-chart-bar-room` | The height below the words that is kept for the bar. Make it more than the size to put a line below the words. | `0px` |
| `--ubc-chart-radius` | The corners of the track. | `var(--ubc-radius)` |
| `--ubc-chart-words-align` | Where the words are in a row that is taller than them. Use end for a line below the words. | `center` |
| `--ubc-chart-count-weight` | The weight of a number. | `800` |
| `--ubc-chart-bar-radius` | The corners of the drawn part. | `0px` |
| `--ubc-chart-row-height` | The least height of a row. | `3rem` |

When no value does what you need, use a part: `ubc-chart::part(caption)`.

- `caption`: The caption of the table.
- `row`: A row: a bar and its words.
- `track`: The full length behind a bar.
- `bar`: The drawn part of a bar.
- `label`: The label of a row.
- `count`: The number of a row.
- `none`: The words that say that there are no answers yet.

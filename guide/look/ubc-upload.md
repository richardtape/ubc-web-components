# The look of ubc-upload

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-upload-width` | The widest that ubc-upload becomes. layout="sheets" takes all the width. | `46rem` |
| `--ubc-upload-line` | The thin lines above and below each file. | `var(--ubc-color-line)` |
| `--ubc-upload-name-weight` | The weight of the name of a file. | `650` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-control-edge`
- `--ubc-control-edge-width`
- `--ubc-control-height`
- `--ubc-control-radius`
- `--ubc-button-weight`
- `--ubc-button-quiet-text`

When no value does what you need, use a part: `ubc-upload::part(place)`.

- `place`: An input with its files.
- `drop`: The box with the button and the files. It has an edge in the layouts "sheets" and "line".
- `summary`: How many files are stored, in the layout "line".
- `choose`: The button that opens the input.
- `list`: The files.
- `file`: One file.
- `bar`: How much of a file is sent.

# The look of ubc-diagram

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-diagram-box` | The inside of a box. The default is that of the looks "figure" and "key". In "board" it is var(--ubc-color-text). | `var(--ubc-color-page)` |
| `--ubc-diagram-box-text` | The words in a box. Keep them 4.5 to 1. The default is that of the looks "figure" and "key". In "board" it is var(--ubc-color-page). | `var(--ubc-color-text)` |
| `--ubc-diagram-edge` | The edge of a box. Keep it 3 to 1. The default is that of the look "figure". In "key" and "board" it is var(--ubc-color-text). | `var(--ubc-color-control)` |
| `--ubc-diagram-line` | The lines and arrows. Keep them 3 to 1. | `var(--ubc-color-text)` |
| `--ubc-diagram-line-width` | The width of a line. The default is that of the looks "figure" and "key". In "board" it is 3px. | `1.5px` |
| `--ubc-diagram-text` | The words outside a box. Keep them 4.5 to 1. | `var(--ubc-color-text)` |
| `--ubc-diagram-background` | The colour behind the drawing. The default is that of the looks "figure" and "board". In "key" it is var(--ubc-color-surface). | `var(--ubc-color-page)` |
| `--ubc-diagram-group` | A group of boxes. | `var(--ubc-color-control)` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-prose-width`
- `--ubc-code-font`
- `--ubc-code-background`

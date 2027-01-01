# The look of ubc-cite

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-cite-text` | The number in a source mark. | `var(--ubc-color-action)` |
| `--ubc-cite-edge` | The edge of a source mark. Keep it 3 to 1 on the page. | `var(--ubc-color-control)` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-surface-radius`

When no value does what you need, use a part: `ubc-cite::part(mark)`.

- `mark`: The button with the number.
- `card`: The card.

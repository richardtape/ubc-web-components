# The look of ubc-message

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-message-background` | The background of ubc-message. The kind "failed" has the page colour and an edge. The kind "empty" has no box. | `var(--ubc-color-surface)` |
| `--ubc-message-padding` | The space inside it. | `var(--ubc-space-3)` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-heading-weight`
- `--ubc-heading-letter-spacing`
- `--ubc-surface-radius`

When no value does what you need, use a part: `ubc-message::part(box)`.

- `box`: The box around the words.

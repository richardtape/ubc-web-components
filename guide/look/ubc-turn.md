# The look of ubc-turn

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-turn-me-background` | The background of the messages of the person who looks at the page. Without it, that is a shade of --ubc-color-action for "round". | `var(--_turn-me, var(--ubc-color-surface))` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-control-edge`
- `--ubc-control-edge-width`
- `--ubc-control-height`
- `--ubc-control-radius`
- `--ubc-button-weight`
- `--ubc-button-quiet-text`

When no value does what you need, use a part: `ubc-turn::part(number)`.

- `number`: The number of the message, in the layout "transcript".
- `name`: The heading with the name of the writer.
- `words`: The box around the words.
- `state`: The sentence that says that a reply is not complete.
- `again`: The button “Try again”.

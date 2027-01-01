# The look of ubc-chat

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-chat-width` | The widest that ubc-chat becomes. Without it, that is 60rem, 46rem for "round" and 64rem for "facing". | `var(--_chat-width, 60rem)` |
| `--ubc-chat-height` | The least height of ubc-chat with a box, so that the box is at the bottom of the window. Use 0px when it is one part of a page. Write the unit. | `calc(100dvh - 6.5rem)` |
| `--ubc-chat-bar-background` | The background of the bar with the box. Words of the page are on it. | `var(--ubc-color-page)` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-control-edge`
- `--ubc-control-edge-width`
- `--ubc-control-height`
- `--ubc-control-radius`
- `--ubc-button-weight`
- `--ubc-button-quiet-text`

When no value does what you need, use a part: `ubc-chat::part(bar)`.

- `bar`: The part at the bottom of the window, with the box.
- `note`: The line below the box.
- `stop`: The button “Stop”.
- `latest`: The button that goes to the newest message.
- `history`: The button that shows or hides the earlier messages.

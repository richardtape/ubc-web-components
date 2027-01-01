# The look of ubc-timer

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-timer-size` | The size of the figures of ubc-timer, and of "Time is up". With the look clock, the large figures on a page are 4.8 times this. A sentence on a page is a little smaller than this. On a stage this does nothing: a clock and a line follow the window, and a sentence follows the size of the words there. | `1.875rem` |
| `--ubc-timer-weight` | The weight of the figures, as a number. In the last minute it is 100 more. The large figures of the look clock are lighter until then. On a stage this does nothing for a clock. | `750` |
| `--ubc-timer-background` | The background of the strip. With the look clock on a page it is the colour of the header, until you set this. A clock on a stage takes its colours from the theme. | `var(--ubc-color-page)` |
| `--ubc-timer-text` | The figures, the words, the button and the focus ring in the strip. With the look clock on a page they are light, until you set this. | `var(--ubc-color-text)` |
| `--ubc-timer-line` | The line that is as long as the time that is left. | `var(--ubc-color-action)` |
| `--ubc-timer-line-size` | The thickness of that line. On a stage it follows the window. In the last minute it is 1.5 times this. Use 0px for no line. Write the unit. | `0.5rem` |
| `--ubc-timer-room` | Read only. The height at the top of the page that the strip of ubc-timer covers, and a little more. The page keeps it free for what gets the focus. | `auto` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-control-edge`
- `--ubc-control-edge-width`
- `--ubc-control-height`
- `--ubc-control-radius`
- `--ubc-button-background`
- `--ubc-button-text`
- `--ubc-button-weight`
- `--ubc-button-quiet-text`

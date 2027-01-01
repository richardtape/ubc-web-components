# The look of ubc-cards

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-cards-weight` | The weight of what people wrote. | `600` |
| `--ubc-cards-line` | The line above each card. | `var(--ubc-color-line)` |
| `--ubc-cards-column` | The least width of a column of ubc-cards. 100% always gives one column. | `17em` |
| `--ubc-cards-background` | The background of each card. | `transparent` |
| `--ubc-cards-padding` | The space between the words of a card and its two sides. Write the unit. | `0px` |
| `--ubc-cards-radius` | The corners of a card. | `0px` |
| `--ubc-cards-gap` | The space between two cards: first above, then beside. | `0px 2em` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-control-height`
- `--ubc-control-radius`
- `--ubc-button-weight`

When no value does what you need, use a part: `ubc-cards::part(list)`.

- `list`: The list.
- `card`: One card.

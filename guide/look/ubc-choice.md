# The look of ubc-choice

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

Quiet lines in place of boxes:

```css
:root {
…
--ubc-choice-background: transparent;
--ubc-choice-radius: 0;
--ubc-choice-gap: 0;
--ubc-choice-padding: 0px;
--ubc-choice-weight: 400;
--ubc-choice-edge-width: 0 0 1px;
--ubc-choice-chosen-background: transparent;
--ubc-choice-chosen-text: var(--ubc-color-action);
--ubc-choice-chosen-weight: 600;
--ubc-choice-chosen-edge-width: 0 0 3px;
…
}
```

| Name | What it sets | Default |
|---|---|---|
| `--ubc-choice-background` | The background of a choice. In layout="sheet" the fallback is transparent. | `var(--ubc-color-surface)` |
| `--ubc-choice-edge-width` | Its thickness. Four values set each side: 0 0 1px 0 is a line below. In layout="sheet" the fallback is 0px. | `var(--ubc-control-edge-width, 2px)` |
| `--ubc-choice-padding` | The space between the edge of a choice and its words, at both ends of the line. A tile is small, so layout="tiles" uses a quarter of it, and layout="sheet" three quarters. Write the unit: 0px, not 0. | `1rem` |
| `--ubc-choice-gap` | The space between two choices. In layout="tiles" the space is 0.8 of it. In layout="sheet" the fallback is 0px. | `0.625rem` |
| `--ubc-choice-weight` | The weight of the words of a choice. | `600` |
| `--ubc-choice-radius` | The corners of a choice. In layout="sheet" the fallback is 0px. | `var(--ubc-control-radius, var(--ubc-radius))` |
| `--ubc-choice-chosen-background` | The background of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-text` | The words of the chosen choice. | `var(--ubc-color-on-action)` |
| `--ubc-choice-chosen-edge` | The edge of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-edge-width` | The thickness of that edge. In layout="sheet" the fallback is var(--ubc-choice-edge-width, 0px). | from `--ubc-choice-edge-width` |
| `--ubc-choice-chosen-weight` | The weight of the words of the chosen choice. | `var(--ubc-choice-weight, 600)` |
| `--ubc-choice-edge` | The edge of a choice. | `var(--ubc-control-edge, var(--ubc-color-control))` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-heading-weight`
- `--ubc-subheading-weight`
- `--ubc-subheading-letter-spacing`
- `--ubc-control-edge`
- `--ubc-control-edge-width`
- `--ubc-control-height`
- `--ubc-control-radius`

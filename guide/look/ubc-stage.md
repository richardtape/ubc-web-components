# The look of ubc-stage

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

The question beside its answers:

```css
:root {
…
--ubc-stage-columns: minmax(0, 5fr) minmax(0, 6fr);
--ubc-stage-padding: 7vh 5vw 0;
--ubc-stage-gap: 3vh 7vw;
--ubc-stage-aside-align: start;
…
}
```

| Name | What it sets | Default |
|---|---|---|
| `--ubc-stage-columns` | The columns of ubc-stage. One column puts the question above its answers. Two put it beside them. | `minmax(0, 1fr)` |
| `--ubc-stage-gap` | The space between the question and its answers: first when it is above them, then when it is beside them. | `3.5vh 5vw` |
| `--ubc-stage-padding` | The space around the page of ubc-stage. In a small window it is always 1.5rem 1.25rem 0. | `4.5vh 4vw 0` |
| `--ubc-stage-title-background` | A band behind the question, from the top of the window to 2.5vh below the words. Use it with one column, and with a gap of 4vh or more. | `transparent` |
| `--ubc-stage-title-text` | The words of the question. | `var(--ubc-color-text)` |
| `--ubc-stage-note-text` | The smaller line below the question. | `var(--ubc-color-muted)` |
| `--ubc-stage-aside-align` | Where the parts of the line at the bottom are. Use start to put them together. | `space-between` |
| `--ubc-stage-side-width` | The width of the column at the side of ubc-stage, as a part of the window. With a clock in it, the column is 33% until you set this. | `23%` |
| `--ubc-stage-side-background` | The background of that column. | `var(--ubc-color-surface)` |
| `--ubc-join-panel-background` | The panel behind the words of join-picture, on ubc-stage. | `light-dark(var(--ubc-color-text), var(--ubc-color-page))` |
| `--ubc-join-panel-text` | The words on that panel. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-join-code-text` | The large code of join-letters, on ubc-stage. | `light-dark(var(--ubc-color-action), var(--ubc-color-text))` |
| `--ubc-join-line-background` | The band of join-line, the code at the bottom of a question. It reaches the edges of the window. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-join-line-text` | The words on that band. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-heading-weight`
- `--ubc-heading-letter-spacing`
- `--ubc-timer-size`
- `--ubc-timer-line-size`

When no value does what you need, use a part: `ubc-stage::part(title)`.

- `title`: The area of the question.
- `content`: The area of the answers.
- `side`: The column at the side.
- `aside`: The line at the bottom.

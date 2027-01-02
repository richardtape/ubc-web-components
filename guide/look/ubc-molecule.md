# The look of ubc-molecule

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-molecule-size` | The length of one bond. The default is that of the look "figure". In "beside" it is 1.9rem, and in "board" 2.5rem. It is never less than 1.2875rem, and never less than 20.6px, so that people can read the letters. With stereo, the least is 1.6375rem and 26.2px, because its letters are smaller. A drawing that is too wide for its place shrinks. One that is wider than 28 bonds always has the least length, except on a stage. | `1.7rem` |
| `--ubc-molecule-line` | The colour of the bonds. Keep it 3 to 1 on what is behind it. | `currentColor` |
| `--ubc-molecule-line-width` | How wide the line of a bond is, in units of the drawing. A bond is 24 units long, so 2px is a twelfth of its length. The default is that of the look "figure". In "beside" it is 1.6px, and in "board" 2px. | `1.25px` |
| `--ubc-molecule-label` | The colour of the letters. Keep it 4.5 to 1 on what is behind it. | `currentColor` |
| `--ubc-molecule-ground` | The colour behind the drawing and its words. In the look "board" the default is var(--ubc-color-surface). It does nothing in a label, a button, a link or a summary. | `transparent` |
| `--ubc-molecule-mark` | The colour of the band around marked atoms. The default is that of the look "figure". In "board" and "beside" it is a shade of --ubc-color-warn. | `var(--ubc-color-page)` |
| `--ubc-molecule-mark-edge` | The colour of the edge of that band. The default is that of the look "figure". In "board" and "beside" it is --ubc-color-warn. | `var(--ubc-color-control)` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-prose-width`
- `--ubc-code-font`
- `--ubc-code-background`
- `--ubc-control-edge-width`
- `--ubc-control-radius`
- `--ubc-choice-background`
- `--ubc-choice-edge-width`
- `--ubc-choice-radius`
- `--ubc-choice-chosen-background`
- `--ubc-choice-chosen-text`
- `--ubc-choice-chosen-edge-width`
- `--ubc-choice-padding`

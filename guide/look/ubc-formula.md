# The look of ubc-formula

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

| Name | What it sets | Default |
|---|---|---|
| `--ubc-formula-font` | The font of all maths. STIX Two Math comes with the package. | `"STIX Two Math", math` |
| `--ubc-formula-size` | The size of an equation with block. The default is that of the look "lines". In "textbook" it is 1.2em, and in "board" 1.5em. Both are smaller in a small window. | `1.08em` |
| `--ubc-formula-ground` | The colour behind an equation with block. In the look "board" the default is var(--ubc-color-surface). | `transparent` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-prose-width`
- `--ubc-code-font`
- `--ubc-code-background`

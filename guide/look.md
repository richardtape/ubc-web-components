# Look
Named values give the look to each element and to ordinary HTML. Load a stylesheet of your own after `theme.css`, and set them there:

```css
:root {
--ubc-color-brand: #00703c;
--ubc-radius: 0.75rem;
}
```

- Start with the base values. `--ubc-color-brand` gives all the colours, in light and in dark. `--ubc-radius: 0px` makes square corners. Write the unit.
- For one element, read `guide/look/<tag>.md`, such as `guide/look/ubc-chart.md`.
- An ordinary rule of yours always wins, because ours are in the layer `ubc`. For a colour, write a named value, such as `var(--ubc-color-action)`. Then light and dark both work.
- The header is a dark shade of the brand. For the brand itself: `--ubc-header-background: var(--ubc-color-brand)`, with `--ubc-header-text`.
- Headings have no value for their typeface. Write a rule: `h1, h2, h3 { font-family: Georgia, serif }`.
- Never style the inside of an element. Set its values, or use a part that its file names.
- A page follows the light or dark setting of the computer. `color-scheme: light` in `:root` keeps it light. A colour can have two parts: `light-dark(#ffffff, #002145)`.
- `<button>` is the main button, `<button class="quiet">` each other one, and `<button class="danger">` is for what a person cannot undo.
- Check the colours: `npx ubc-check-theme own.css`. It needs `playwright-core`, and Chrome or Edge.

## Base values

| Name | What it sets | Default |
|---|---|---|
| `--ubc-color-brand` | The colour of a department: the page, words, lines, controls, links and bars follow it. | `#0055b7` |
| `--ubc-color-good` | What is right or saved. | `light-dark(#0b6b3a, #7fdba6)` |
| `--ubc-color-warn` | What needs care. | `light-dark(#8a4b00, #ffca6b)` |
| `--ubc-color-bad` | What failed, and a danger button. | `light-dark(#b3261e, #ffb0a8)` |
| `--ubc-font` | The typeface of everything. | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` |
| `--ubc-text-s` | Small words, such as a count. | `0.875rem` |
| `--ubc-text-m` | Ordinary words. | `1rem` |
| `--ubc-text-l` | H2, and a question. | `1.375rem` |
| `--ubc-text-xl` | H1. | `clamp(2rem, 1.675rem + 1.33vw, 2.875rem)` |
| `--ubc-text-stage` | The question on a projector. | `max(2.5rem, 1rem + min(4.4vw, 7.8vh))` |
| `--ubc-space-1` | Between a label and its input. | `0.25rem` |
| `--ubc-space-2` | Between two buttons. | `0.5rem` |
| `--ubc-space-3` | Between two paragraphs. | `1rem` |
| `--ubc-space-4` | Between two parts of a page. | `1.5rem` |
| `--ubc-space-5` | Above h2. | `2.5rem` |
| `--ubc-space-6` | At the end of the page. | `4rem` |
| `--ubc-radius` | The corners of controls and surfaces. | `0.25rem` |
| `--ubc-color-page` | The background of the page. We make it from `--ubc-color-brand`. | `light-dark(#ffffff, #002145)` |
| `--ubc-color-surface` | A quiet area on the page. We make it from `--ubc-color-brand`. | `light-dark(#e6edf5, #0c3059)` |
| `--ubc-color-text` | Words, and the background of the header on a light page. We make it from `--ubc-color-brand`. | `light-dark(#002145, #ffffff)` |
| `--ubc-color-muted` | Words that matter less. We make it from `--ubc-color-brand`. | `light-dark(#47586e, #b9cbe0)` |
| `--ubc-color-line` | A line between things, never the only sign of a control. We make it from `--ubc-color-brand`. | `light-dark(#c5d1df, #2f5078)` |
| `--ubc-color-control` | The edge of an input. We make it from `--ubc-color-brand`. | `light-dark(#5f7690, #8aa5c4)` |
| `--ubc-color-action` | Things to press, and links. We make it from `--ubc-color-brand`. | `light-dark(#0055b7, #8cc2ff)` |
| `--ubc-color-on-action` | Words on action, and on bad. We make it from `--ubc-color-brand`. | `light-dark(#ffffff, #002145)` |
| `--ubc-color-focus` | The ring around the thing that has the focus. | `var(--ubc-color-action)` |

## Values for one kind of part

| Name | What it sets |
|---|---|
| `--ubc-page-width` | The widest that the content of a plain page becomes. |
| `--ubc-heading-width` | The widest that h1 becomes before it goes to a new line. |
| `--ubc-heading-weight` | The weight of h1. |
| `--ubc-heading-letter-spacing` | The letter spacing of h1. |
| `--ubc-subheading-weight` | The weight of h2 to h6. |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. |
| `--ubc-control-background` | The background of an input. |
| `--ubc-control-edge` | The edge of an input and of a quiet button. |
| `--ubc-control-edge-width` | The thickness of that edge. |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. |
| `--ubc-control-radius` | The corners of a button and of an input. |
| `--ubc-button-background` | The background of a main button. |
| `--ubc-button-text` | The words on a main button. |
| `--ubc-button-weight` | The weight of the words on a button. |
| `--ubc-button-quiet-text` | The words on a quiet button. |
| `--ubc-surface-padding` | The space inside a dialog or a surface. |
| `--ubc-surface-radius` | The corners of a dialog or a surface. |

Tables have theirs in `guide/look/ubc-table.md`.

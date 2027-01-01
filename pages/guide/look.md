# Look
Named values give the look to each element and to ordinary HTML. Load a stylesheet of your own after `theme.css`, and set them there:

<!-- part theme/own.css | :root { | } -->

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

<!-- values base -->

## Values for one kind of part

<!-- values shared --ubc-heading --ubc-subheading --ubc-control --ubc-button --ubc-surface --ubc-page -->

Tables have theirs in `guide/look/ubc-table.md`.

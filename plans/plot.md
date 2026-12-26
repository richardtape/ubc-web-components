# ubc-plot: design and plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Line, scatter, histogram and box plots, in three layouts, that follow the theme and always have their numbers as a table.
**Architecture:** One module reads and checks data, one does the sums, one draws SVG for one panel. The layouts put panels, a slider and words around it.
**Tech Stack:** TypeScript, SVG, Playwright.
**Spec:** the first half of this file, and `COMMON.md` (its Global Constraints hold here).

## Design
```html
<ubc-plot kind="line" layout="plain" unit="°C">
  <table>
    <caption>Mean temperature of each month</caption>
    <thead><tr><th scope="col">Month</th><th scope="col">Vancouver</th><th scope="col">Winnipeg</th></tr></thead>
    <tbody><tr><th scope="row">Jan</th><td>4</td><td>-16</td></tr> …</tbody>
  </table>
</ubc-plot>
```
| Setting | Meaning |
|---|---|
| `kind` | `line` (default), `scatter`, `histogram`, `box` |
| `layout` | `plain` (default). `reader`: a slider, and the values of one place in large type. `panels`: a small plot for each group, all on one scale |
| `x-label`, `y-label`, `unit` | Words for the axes. Without them, the headings of the table |
| `min`, `max` | The ends of the value axis. A histogram always starts at 0 |
| `bins` | How many bins, when the element makes them |
| `whiskers` | `all` (default): to the lowest and highest value. `1.5`: Tukey's rule, and values beyond are points |

`data`, a property for scripts:
- line and scatter: `{ series: [{ name, points: [x, y][], lang? }] }`. `x` is a number, an ISO date, or a word (in the order given). A `y` of `null` breaks the line.
- histogram and box: `{ series: [{ name, values: number[], lang? }] }`. A table can also have counts for each bin, or the five numbers for each group.

**The sums must be the ones that a course expects.** Quartiles are by linear interpolation between values, as in `QUARTILE.INC` of Excel, and the default of R and NumPy. A bin has its lower edge and not its upper one; the last bin has both. The docs say both rules.

**Colours.** `--ubc-plot-1` to `--ubc-plot-4`. The first follows the brand colour. Each series has its own dash and its own shape too, and in `plain` its name at the end of the line when there is room, else in a key. Over four series, the element warns and says to use `panels`. Others: `--ubc-plot-line-width`, `--ubc-plot-point-size`, `--ubc-plot-grid`, `--ubc-plot-bar`.

From the drawings, checked with a colour tool: blue `#0055b7`, `#d4580a`, `#00a088` pass. With a green brand, two are close for some people, so dash and shape are not optional.

**Reading it.** The numbers are in the table, folded under "The numbers". The picture has one name for a screen reader: the caption. The app writes what the plot shows as its heading. A pointer shows the values near it. That tip follows 1.4.13: Escape hides it, and it can be pointed at. In `reader`, a real `<input type="range">` steps through the places and says "July: Vancouver 18 °C, Winnipeg 20 °C".

**On `ubc-stage`** it fills the space, with words for the back row. It sends `ubc-refit`. When data changes, a point moves in 200 ms or less, and not with reduced motion.

**Left out:** a line of best fit (the first thing to add next), logarithmic axes, two value axes (never: they mislead), pies, 3D, zoom, a picture to download, more than 2,000 points (it warns).

## Review Focus
1. One point, no points, all values equal, and only negative numbers: a plain plot or "No data yet", never an error. (Task 1)
2. A number as text from a database, `NaN`, a decimal comma, an empty cell: never drawn as 0. (Task 1)
3. Dates, and a month with no value. (Task 1)
4. A long name of a series, such as "Vancouver International Airport", at 320 px. (Task 2)
5. New data while a person moves the slider: the place stays. (Task 4)

## Files
`src/plot/data.ts`, `src/plot/sums.ts`, `src/plot/draw.ts`, `src/plot/{plain,reader,panels}.ts`, `src/elements/plot.ts`, `src/plot.ts`, `scripts/check-theme.ts`, `examples/plot/`, `tests/plot-*.spec.ts`; the usual lines in `src/extras.ts` and `src/types.ts`. **Aim: 8,000 bytes. Expect to bring a table of bytes.**

### Task 1: Data and sums
**Produces:**
```ts
export type Plotted = { x: 'number' | 'date' | 'word'; words: string[]; series: { name: string; lang?: string; points: { x: number; y: number | null }[]; values?: number[] }[] }
export function fromTable(table: HTMLTableElement, kind: Kind): Plotted | string   // a string says what is wrong
export function fromData(data: unknown, kind: Kind): Plotted | string
export function five(values: number[]): [number, number, number, number, number]
export function binsOf(values: number[], count?: number): { from: number; to: number; count: number }[]
export function ticks(min: number, max: number, most: number): number[]            // steps of 1, 2 or 5 × 10ⁿ
```
- [ ] Failing tests: `five([1,2,3,4])` is `[1,1.75,2.5,3.25,4]`; `binsOf([0,5,10],2)` has the counts 1 and 2; `ticks(-16,20,5)` is `[-10,0,10,20]`; Review Focus 1 to 3. Check three more sets against numbers worked out by hand in the test file.
- [ ] Run: fails. Build. Run: passes. Commit `feat: the data and the sums of ubc-plot`.

### Task 2: Draw one panel, and `plain`
**Produces:** `export function drawPanel(p: Plotted, o: { kind: Kind; width: number; height: number; em: number; only?: number; at?: number; ends: boolean }): SVGSVGElement`
- [ ] Failing tests for each kind: the marks stand at the right place (a point at half of the axis is at half of the width, within 1 px); each series has its own dash and shape; names at the ends never cover each other; a wrong table shows the table and warns; Review Focus 4; forced colours.
- [ ] Build, run, commit `feat: ubc-plot, with the plain layout`.

### Task 3: Colours in the check
- [ ] Failing tests: `ubc-check-theme` names a pair when a plot colour is under 3 to 1 on the page, in light or dark. The defaults pass with each theme in `examples/themes/`.
- [ ] Choose four colours, record how far apart they are for the three kinds of colour blindness, commit `feat: the colours of a plot, and their check`.

### Task 4: `reader` and `panels` (two builders)
- [ ] `reader`: arrow keys, Home and End; the words are spoken once for each step; the page does not move when the words change; a drag of the slider does not lose it; Review Focus 5. Commit.
- [ ] `panels`: one scale for all; one column at 390 px; twelve groups fit on paper; `box` shows each value when there are 40 or fewer. Commit.

### Task 5: On a projector
- [ ] `examples/plot/projector.html` at 1280 × 720, and new data while the class looks: no jump, and no flicker. Commit. Then the last task in COMMON.md.

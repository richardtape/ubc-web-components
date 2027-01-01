# ubc-plot
Line, scatter, histogram, box plots. Do not use it for counts of words, such as answers or grades A to F: `ubc-chart`.

<!-- part plot/smallest.html | <ubc-plot | scope="row">Jan | </tbody> | </ubc-plot> -->

- `kind`: "line". "scatter": x, y, group. "histogram": a column for each group, or rows "40 to 49" with counts. One number: "2-2", in `<th scope="row">`. "box": such columns, or `<th>` and five numbers.
- `layout`: "plain", "reader" (slider) or "panels" (one plot each).
- `x-label`, `y-label`, `unit`. `min`, `max`: make the value axis longer, never shorter; not on a histogram. `bins`: how many. Without it, few whole numbers have a bar each. `whiskers="1.5"`: Tukey.
- Script: all of `data` each time. Line, scatter: `points`, each x and y: `plot.data = { series: [{ name: 'Present', points: [['Week 1', 42], ['Week 2', 40]] }] }`. An x is a number or a date. Only a line can have words as x. Histogram, box: `values`, each a number, as in the last example. Local time "2026-03-02 18:55", not UTC from toISOString().
- One row of headings, no merged cells. Empty cell, null: a gap. Heading: the finding.

A histogram, with `kind="histogram"` on the element:

<!-- part plot/projector.js | plot.data = { series | plot.data = { series -->

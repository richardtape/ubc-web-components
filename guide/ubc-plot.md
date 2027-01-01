# ubc-plot
Line, scatter, histogram, box plots. Do not use it for counts of words, such as answers or grades A to F: `ubc-chart`.

```html
<ubc-plot unit="°C">
<table>
<caption>Mean temperature of each month. Rounded, for this example.</caption>
<thead><tr><th scope="col">Month</th><th scope="col">Vancouver</th><th scope="col">Halifax</th><th scope="col">Winnipeg</th></tr></thead>
<tbody>
<tr><th scope="row">Jan</th><td>4</td><td>-6</td><td>-16</td></tr>
…
</tbody>
</table>
</ubc-plot>
```

- `kind`: "line". "scatter": x, y, group. "histogram": a column for each group, or rows "40 to 49" with counts. One number: "2-2", in `<th scope="row">`. "box": such columns, or `<th>` and five numbers.
- `layout`: "plain", "reader" (slider) or "panels" (one plot each).
- `x-label`, `y-label`, `unit`. `min`, `max`: make the value axis longer, never shorter; not on a histogram. `bins`: how many. Without it, few whole numbers have a bar each. `whiskers="1.5"`: Tukey.
- Script: all of `data` each time. Line, scatter: points, each [x, y]. Histogram, box: values, each a number. Local time "2026-03-02 18:55", not UTC from toISOString().
- One row of headings, no merged cells. Empty cell, null: a gap. Heading: the finding.

```js
plot.data = { series: [{ name: 'Hours of sleep', values }] }
```

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/plot.js` yourself.

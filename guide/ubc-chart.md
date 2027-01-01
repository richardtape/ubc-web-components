# ubc-chart
Bars that compare how many people gave each answer. Do not use it for a change over time, or for numbers below zero: `ubc-plot`. The server can write a table in it:

```html
<ubc-chart>
<table>
<tr><th scope="row">Water vapour</th><td>12</td></tr>
…
</table>
</ubc-chart>
```

Or leave it empty, and set `rows` in a script: `chart.rows = [{ label: 'Methane', count: 2 }]`. Give all rows each time.

- `count` is a number of zero or more. When a row is wrong, the chart does not change. An empty list says that there are no answers yet.
- `lang` in a row is the language of its `label`.
- `total`: the count of a full bar. The default is the sum. If people choose several answers, set the number of people.
- `unit`: what the bars count, in the plural. The default is "answers".

Bars that change by themselves need a Pause button.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/chart.js` yourself.

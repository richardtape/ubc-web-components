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

Bars that change by themselves need a Pause button. Ask for no new rows while it says Continue:

```js
pause.addEventListener('click', () => {
pause.textContent = pause.textContent === 'Pause' ? 'Continue' : 'Pause'
})
```

## More
- Its script is `/ui/chart.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-chart.md`.
- Long examples and details: `docs/ubc-chart-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

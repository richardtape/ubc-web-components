# Plot `ubc-plot`

Draws numbers as a line, a scatter, a histogram or a box plot. The same numbers are below it, as a table.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-plot)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-plot)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-plot)
- [↻ **Phone** changed since 0.5.0](accessibility.md#check-ubc-plot)

[Example: A line for each city](examples/plot/smallest.html)

smallest.html:

```html
<ubc-plot unit="°C">
  <table>
    <caption>Mean temperature of each month. Rounded, for this example.</caption>
    <thead><tr><th scope="col">Month</th><th scope="col">Vancouver</th><th scope="col">Halifax</th><th scope="col">Winnipeg</th></tr></thead>
    <tbody>
      <tr><th scope="row">Jan</th><td>4</td><td>-6</td><td>-16</td></tr>
      <tr><th scope="row">Feb</th><td>5</td><td>-5</td><td>-13</td></tr>
      <tr><th scope="row">Mar</th><td>7</td><td>-1</td><td>-6</td></tr>
      <tr><th scope="row">Apr</th><td>9</td><td>4</td><td>4</td></tr>
      <tr><th scope="row">May</th><td>13</td><td>10</td><td>12</td></tr>
      <tr><th scope="row">Jun</th><td>16</td><td>15</td><td>17</td></tr>
      <tr><th scope="row">Jul</th><td>18</td><td>19</td><td>20</td></tr>
      <tr><th scope="row">Aug</th><td>18</td><td>19</td><td>19</td></tr>
      <tr><th scope="row">Sep</th><td>15</td><td>15</td><td>13</td></tr>
      <tr><th scope="row">Oct</th><td>10</td><td>9</td><td>5</td></tr>
      <tr><th scope="row">Nov</th><td>6</td><td>4</td><td>-5</td></tr>
      <tr><th scope="row">Dec</th><td>4</td><td>-2</td><td>-13</td></tr>
    </tbody>
  </table>
</ubc-plot>
```

You write an ordinary table, and the element draws it. Without the script, the page shows the table.

## Use it when {#when}

- You show a change, such as a temperature in each month.
- You show how two numbers go together, such as hours of study and a mark.
- You show how many values are low, in the middle or high.
- You compare the middle and the spread of groups.

## Use something else when {#not}

- You count words, such as answers or letter grades from A to F. Use [ubc-chart](ubc-chart.md).
- People need the exact numbers. Use a table, such as [ubc-table](ubc-table.md). A plot shows a shape, a change or a difference.
- You need a line of best fit, a logarithmic axis, a pie, a zoom or a second axis of values. The plot has none of them.

## What your app must provide {#need}

- The numbers, in an ordinary table or in `data` from a script.
- A heading that says what the plot shows, and a caption that says what the numbers are.
- The unit in `unit`, and not in the cells.
- The words of people, escaped, in the HTML that your server writes.
- A Pause button, when the plot changes by itself.
- For a plot on a projector, the same plot on a page of their own for students.

## The other pages {#pages}

[Build with it](ubc-plot-build.md) has these parts:

- [The smallest example](ubc-plot-build.md#smallest)
- [Layouts](ubc-plot-build.md#layouts)
- [Data and events](ubc-plot-build.md#data)
- [What your server does](ubc-plot-build.md#server)
- [When things go wrong](ubc-plot-build.md#wrong)
- [Keyboard and screen reader](ubc-plot-build.md#keyboard)
- [Without the script](ubc-plot-build.md#no-script)
- [Limits](ubc-plot-build.md#limits)

[Reference](ubc-plot-reference.md) lists each setting, event, slot, part and named value.

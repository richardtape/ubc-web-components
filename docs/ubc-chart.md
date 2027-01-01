# Bar chart `ubc-chart`

Bars that compare how many people gave each answer. Each bar shows its label and its number.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-chart)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-chart)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-chart)
- [– **Phone** not yet](accessibility.md#check-ubc-chart)

[Example: What the class chose](examples/chart/phone.html)

phone.html:

```html
<ubc-chart>
  <table>
    <tr><th scope="row">Water vapour</th><td>5</td></tr>
    <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
    <tr><th scope="row">Methane</th><td>1</td></tr>
    <tr><th scope="row">Ozone</th><td>1</td></tr>
    <tr><th scope="row">Nitrogen</th><td>0</td></tr>
  </table>
</ubc-chart>
```

Put a table in it, or give it `rows` in a script. On a [ubc-stage](ubc-stage.md), the chart fills the space.

## Use it when {#when}

- You compare how many people gave each answer.
- Each label has one number, of zero or more.
- New answers arrive while people look. A bar moves when its count is new.

## Use something else when {#not}

- The numbers change over time, or a row has two numbers. Use [ubc-plot](ubc-plot.md). A chart has one number for each label.
- A number is below zero. The chart does not take it.
- People wrote words. Use [ubc-cards](ubc-cards.md).
- The data has many columns. Use [ubc-table](ubc-table.md).

## What your app must provide {#need}

- The label and the number of each row, in a table or in `rows`.
- The words of people, escaped, in the HTML that your server writes.
- `total`, when a full bar is not all of the answers together.
- A Pause button, when the bars change by themselves.

## The other pages {#pages}

[Build with it](ubc-chart-build.md) has these parts:

- [The smallest example](ubc-chart-build.md#smallest)
- [Layouts](ubc-chart-build.md#layouts)
- [Data and events](ubc-chart-build.md#data)
- [What your server does](ubc-chart-build.md#server)
- [When things go wrong](ubc-chart-build.md#wrong)
- [Keyboard and screen reader](ubc-chart-build.md#keyboard)
- [Without the script](ubc-chart-build.md#no-script)
- [Limits](ubc-chart-build.md#limits)

[Reference](ubc-chart-reference.md) lists each setting, event, slot, part and named value.

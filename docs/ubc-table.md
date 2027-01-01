# Table `ubc-table`

A table that people can sort, search and read on a phone. On a phone, each row shows as a block.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-table)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-table)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-table)
- [– **Phone** not yet](accessibility.md#check-ubc-table)

[Example: A table to sort](examples/table/smallest.html)

smallest.html:

```html
<ubc-table sortable>
  <table>
    <thead>
      <tr><th scope="col">Section</th><th scope="col">Starts</th><th scope="col">Room</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">101</th><td>10:00</td><td>214</td></tr>
      <tr><th scope="row">102</th><td>08:30</td><td>305</td></tr>
      <tr><th scope="row">103</th><td>13:00</td><td>118</td></tr>
    </tbody>
  </table>
</ubc-table>
```

Write an ordinary table inside it, or give it `columns` and `rows` in a script. The table inside it shows without the script too.

## Use it when {#when}

- People sort the rows, or search them.
- People read the table on a phone.
- People compare many columns.
- The rows change while people look, and a person must keep their place.

## Use something else when {#not}

- The table is short, and nobody sorts it. An ordinary `<table>` is enough. It already has [the look](look.md#html).
- You show one number for each answer. Use [ubc-chart](ubc-chart.md).
- You want to put things beside each other. Do not use a table for that.

## What your app must provide {#need}

- A table with a heading for each column, and a cell that names each row. Or `columns` and `rows` from a script.
- The order of each column whose order is not certain, in `data-sort`.
- The words of people, escaped, in the HTML that your server writes.
- The file at the address of `download`. Your server makes it.

## The other pages {#pages}

[Build with it](ubc-table-build.md) has these parts:

- [The smallest example](ubc-table-build.md#smallest)
- [Layouts](ubc-table-build.md#layouts)
- [Data and events](ubc-table-build.md#data)
- [What your server does](ubc-table-build.md#server)
- [When things go wrong](ubc-table-build.md#wrong)
- [Keyboard and screen reader](ubc-table-build.md#keyboard)
- [Without the script](ubc-table-build.md#no-script)
- [Limits](ubc-table-build.md#limits)

[Reference](ubc-table-reference.md) lists each setting, event, slot, part and named value.

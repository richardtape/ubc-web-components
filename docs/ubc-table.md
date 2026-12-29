# Table `ubc-table`

A table that people can sort, search and read on a phone. On a phone, each row shows as a block.

## When not to use it

- For a short table that nobody sorts, an ordinary `<table>` is enough. It already has [the look](look.md#html).
- For one number for each answer, use [ubc-chart](ubc-chart.md).
- Do not use a table to put things beside each other.

## The smallest example

### A table to sort

[Example: A table to sort](examples/table/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Rooms, Course notes</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Course notes">
    <h1>Tutorial rooms</h1>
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
  </ubc-app>
</body>
</html>
```

Write `<th scope="col">` for the heading of a column. Write `<th scope="row">` for the cell that names its row.

## Data from a script

When a cell needs a link or a button, let the server write the table. A script cannot give HTML.

Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.

For words in another language, let the server write the table too. Write `lang` on the table, the row or the cell, such as `<td lang="fr">`. A script cannot say the language of a value.

Set `columns` one time. Set `rows` again each time the data changes.

- A value is text, a number, `true`, `false`, a `Date` or `null`.
- `true` shows as Yes, and `false` shows as No. `null` is an empty cell.
- `1` and `0` show as 1 and 0. SQLite gives them for true and false, so change them to `true` and `false` first.
- A `Date` shows as `2026-01-09T18:15:00.000Z`. For people, write the date as text, and give the `Date` to `sort`.
- When a value is something else, such as a list, its cell is empty, and the column has no sort button. The console names it.

### Columns and rows from a script

[Example: Columns and rows from a script](examples/table/data.html)

data.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Weather stations, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="data.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201" person="Ada Lee" sign-in="#sign-in" sign-out="#sign-out">
    <h1>Weather stations</h1>
    <p>Each station measures the rain of one day.</p>

    <ubc-table sortable filter>
      <table><caption>Rain at each station</caption></table>
    </ubc-table>

    <p><button type="button" id="measure">Add 1 mm to the next station</button></p>
  </ubc-app>
</body>
</html>
```

data.js:

```js
// The data can come from a request to your server. Set `rows` again each time it changes.
const table = document.querySelector('ubc-table')

table.columns = [
  { key: 'station', label: 'Station', name: true },
  { key: 'rain', label: 'Rain (mm)', number: true },
  { key: 'measured', label: 'Measured', sort: 'measuredDate' },
]
table.rows = [
  { id: 's1', station: 'Harbour', rain: 12, measured: 'January 9', measuredDate: '2027-01-09' },
  { id: 's2', station: 'Airport', rain: 8, measured: 'December 18', measuredDate: '2026-12-18' },
  { id: 's3', station: 'North ridge', rain: 31, measured: 'January 15', measuredDate: '2027-01-15' },
  { id: 's4', station: 'River mouth', rain: 0, measured: 'December 11', measuredDate: '2026-12-11' },
  { id: 's5', station: 'Campus roof', rain: 9.5, measured: 'January 9', measuredDate: '2027-01-09' },
]

let next = 0
document.querySelector('#measure').addEventListener('click', () => {
  const { id } = table.rows[next++ % table.rows.length]
  table.rows = table.rows.map((row) => (row.id === id ? { ...row, rain: row.rain + 1 } : row))
})
```

## Find a row, and download the table

- Write `filter` when the table has many rows. It adds a search box. The table then shows only the rows that have those words.
- Write `download="/grades.csv"` to add a link to a file. Your server makes the file at that address.

### Grades to sort, to search and to download

[Example: Grades to sort, to search and to download](examples/table/grades.html)

grades.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Grades, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201" person="Ada Lee" sign-in="#sign-in" sign-out="#sign-out">
    <a slot="nav" href="#week">This week</a>
    <a slot="nav" href="grades.html" aria-current="page">Grades</a>
    <a slot="nav" href="bookings.html">Office hours</a>

    <h1>Climate feedback report</h1>
    <p>Two students did not send a report. Grades are out of 100.</p>

    <ubc-table sortable filter download="/grades.csv">
      <table>
        <caption>Grades for the report</caption>
        <thead>
          <tr><th scope="col">Student</th><th scope="col">Program</th><th scope="col">Sent</th><th scope="col" data-number>Grade</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row"><a href="#student-1">Priya Raman</a></th><td>Geography</td><td data-sort="2026-12-07">December 7</td><td>70</td></tr>
          <tr><th scope="row"><a href="#student-2">Tomas Eklund</a></th><td>Biology</td><td data-sort="2026-12-08">December 8</td><td>64</td></tr>
          <tr><th scope="row"><a href="#student-3">Mei Tanaka</a></th><td>Earth science</td><td data-sort="2026-12-03">December 3</td><td>95</td></tr>
          <tr><th scope="row"><a href="#student-4">Daniel Osei</a></th><td>Forestry</td><td data-sort="2026-12-03">December 3</td><td>84</td></tr>
          <tr><th scope="row"><a href="#student-5">Sofía Marques</a></th><td>Geography</td><td data-sort="2026-12-02">December 2</td><td>93</td></tr>
          <tr><th scope="row"><a href="#student-6">Liam Fraser</a></th><td>Biology</td><td data-sort="">Not sent</td><td></td></tr>
          <tr><th scope="row"><a href="#student-7">Amira Haddad</a></th><td>Earth science</td><td data-sort="2026-12-02">December 2</td><td>66</td></tr>
          <tr><th scope="row"><a href="#student-8">Noah Tremblay</a></th><td>Forestry</td><td data-sort="2026-12-08">December 8</td><td>87</td></tr>
          <tr><th scope="row"><a href="#student-9">Inés Castillo</a></th><td>Geography</td><td data-sort="2026-12-03">December 3</td><td>76</td></tr>
          <tr><th scope="row"><a href="#student-10">Jonah Weiss</a></th><td>Biology</td><td data-sort="2026-12-03">December 3</td><td>96</td></tr>
          <tr><th scope="row"><a href="#student-11">Leila Farahani</a></th><td>Earth science</td><td data-sort="2026-12-08">December 8</td><td>64</td></tr>
          <tr><th scope="row"><a href="#student-12">Owen Clarke</a></th><td>Forestry</td><td data-sort="2026-12-03">December 3</td><td>75</td></tr>
          <tr><th scope="row"><a href="#student-13">Grace Mbeki</a></th><td>Geography</td><td data-sort="2026-12-02">December 2</td><td>97</td></tr>
          <tr><th scope="row"><a href="#student-14">Hugo Lindqvist</a></th><td>Biology</td><td data-sort="">Not sent</td><td></td></tr>
          <tr><th scope="row"><a href="#student-15">Anika Sharma</a></th><td>Earth science</td><td data-sort="2026-12-02">December 2</td><td>75</td></tr>
          <tr><th scope="row"><a href="#student-16">Marcus Bell</a></th><td>Forestry</td><td data-sort="2026-12-02">December 2</td><td>96</td></tr>
          <tr><th scope="row"><a href="#student-17">Yuna Park</a></th><td>Geography</td><td data-sort="2026-12-04">December 4</td><td>79</td></tr>
          <tr><th scope="row"><a href="#student-18">Elena Petrova</a></th><td>Biology</td><td data-sort="2026-12-08">December 8</td><td>70</td></tr>
          <tr><th scope="row"><a href="#student-19">Caleb Whitford</a></th><td>Earth science</td><td data-sort="2026-12-03">December 3</td><td>97</td></tr>
          <tr><th scope="row"><a href="#student-20">Zara Hussain</a></th><td>Forestry</td><td data-sort="2026-12-06">December 6</td><td>96</td></tr>
        </tbody>
      </table>
    </ubc-table>
  </ubc-app>
</body>
</html>
```

## A column with no sort button

The table sorts a column only when its order is certain. A wrong order is worse than no order. The console names each column that does not sort.

Words sort by letter, and numbers sort by size. Dates from a database, such as `2026-01-09 18:15:00`, sort by time when the whole column has them in one form.

For other values, write the order in `data-sort` on each cell of the column:

- A date in words, such as “January 9”: `data-sort="2027-01-09"`.
- A time with am or pm, such as “1:15 pm”: `data-sort="13:15"`.
- A letter grade, such as “A-”: a number from your own scale, `data-sort="3.7"`.
- A cell with an input: its value, `data-sort="82"`. Set it again when a person changes the input.
- A section number, such as “3.10”: a number that you choose, `data-sort="310"`.
- An empty cell: `data-sort=""`. It is always last.

A column of days gets a sort button, but it sorts by letter. So does a column of dates such as “January 9”. Give each cell a `data-sort`.

Marks such as “8/10” do not need `data-sort`, when each mark in the column is out of the same number.

For `rows` from a script, write `sort: "measuredDate"` in the column. Give each row a `measuredDate`.

## Groups and totals

- Put each group in its own `<tbody>`. Start it with `<tr><th scope="rowgroup" colspan="5">`. Each group sorts by itself.
- Put totals in a `<tfoot>`. A total in a `<tbody>` sorts with the other rows.

### Dates, grades, inputs, groups and a total

[Example: Dates, grades, inputs, groups and a total](examples/table/orders.html)

orders.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Grades by section</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="orders.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201" person="Ada Lee" sign-out="#sign-out">
    <h1>Report grades by section</h1>
    <p>Change a mark, then sort by it. Each section sorts by itself.</p>

    <ubc-table sortable>
      <table>
        <caption>Report grades</caption>
        <thead>
          <tr><th scope="col">Student</th><th scope="col">Sent</th><th scope="col">Quiz</th><th scope="col">Letter</th><th scope="col">Mark</th></tr>
        </thead>
        <tbody>
          <tr><th scope="rowgroup" colspan="5">Section 101</th></tr>
          <tr>
            <th scope="row">Priya Raman</th>
            <td data-sort="2027-01-09">January 9</td>
            <td>8/10</td>
            <td data-sort="3.7">A-</td>
            <td data-sort="82"><input type="number" name="mark-1" value="82" aria-label="Mark of Priya Raman"></td>
          </tr>
          <tr>
            <th scope="row">Owen Clarke</th>
            <td data-sort="2026-12-18">December 18</td>
            <td>9.5/10</td>
            <td data-sort="4.3">A+</td>
            <td data-sort="91"><input type="number" name="mark-2" value="91" aria-label="Mark of Owen Clarke"></td>
          </tr>
        </tbody>
        <tbody>
          <tr><th scope="rowgroup" colspan="5">Section 102</th></tr>
          <tr>
            <th scope="row">Mei Tanaka</th>
            <td data-sort="2027-01-15">January 15</td>
            <td>7/10</td>
            <td data-sort="3.3">B+</td>
            <td data-sort="78"><input type="number" name="mark-3" value="78" aria-label="Mark of Mei Tanaka"></td>
          </tr>
          <tr>
            <th scope="row">Hugo Lindqvist</th>
            <td data-sort="">Not sent</td>
            <td></td>
            <td data-sort=""></td>
            <td data-sort=""><input type="number" name="mark-4" aria-label="Mark of Hugo Lindqvist"></td>
          </tr>
        </tbody>
        <tfoot>
          <tr><th scope="row">Sent</th><td>3 of 4</td><td></td><td></td><td></td></tr>
        </tfoot>
      </table>
    </ubc-table>
  </ubc-app>
</body>
</html>
```

orders.js:

```js
// A cell with an input has the order that its data-sort gives. So set it again when a person changes the mark.
document.querySelector('ubc-table').addEventListener('change', ({ target }) => {
  target.closest('td').dataset.sort = target.value
})
```

## Many columns

Write `wide` when people compare many columns. The table then scrolls sideways, and the names stay in place.

### Eight weeks beside each other

[Example: Eight weeks beside each other](examples/table/compare.html)

compare.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Every quiz, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201" person="Ada Lee" sign-in="#sign-in" sign-out="#sign-out">
    <a slot="nav" href="#week">This week</a>
    <a slot="nav" href="grades.html" aria-current="page">Grades</a>
    <a slot="nav" href="bookings.html">Office hours</a>

    <h1>Every quiz this term</h1>
    <p>Each quiz is out of 6. This table keeps its columns on a phone, so you can compare the weeks.</p>

    <ubc-table sortable wide>
      <table>
        <caption>Quiz grades by week</caption>
        <thead>
          <tr><th scope="col">Student</th><th scope="col" data-number>Week 1</th><th scope="col" data-number>Week 2</th><th scope="col" data-number>Week 3</th><th scope="col" data-number>Week 4</th><th scope="col" data-number>Week 5</th><th scope="col" data-number>Week 6</th><th scope="col" data-number>Week 7</th><th scope="col" data-number>Week 8</th><th scope="col" data-number>Total</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Priya Raman</th><td>4</td><td>3</td><td>4</td><td>5</td><td>3</td><td>3</td><td>3</td><td>4</td><td>29</td></tr>
          <tr><th scope="row">Tomas Eklund</th><td>6</td><td>6</td><td>5</td><td>6</td><td>6</td><td>5</td><td>5</td><td>4</td><td>43</td></tr>
          <tr><th scope="row">Mei Tanaka</th><td>4</td><td>4</td><td>3</td><td>5</td><td>6</td><td>5</td><td>6</td><td>5</td><td>38</td></tr>
          <tr><th scope="row">Daniel Osei</th><td>3</td><td>3</td><td>6</td><td>4</td><td>5</td><td>4</td><td>6</td><td>6</td><td>37</td></tr>
          <tr><th scope="row">Sofía Marques</th><td>3</td><td>3</td><td>5</td><td>5</td><td>5</td><td>6</td><td>6</td><td>3</td><td>36</td></tr>
          <tr><th scope="row">Liam Fraser</th><td>3</td><td>5</td><td>6</td><td>3</td><td>3</td><td>5</td><td>6</td><td>5</td><td>36</td></tr>
          <tr><th scope="row">Amira Haddad</th><td>6</td><td>5</td><td>3</td><td>6</td><td>5</td><td>4</td><td>3</td><td>6</td><td>38</td></tr>
          <tr><th scope="row">Noah Tremblay</th><td>3</td><td>4</td><td>5</td><td>4</td><td>4</td><td>6</td><td>6</td><td>6</td><td>38</td></tr>
          <tr><th scope="row">Inés Castillo</th><td>3</td><td>4</td><td>6</td><td>6</td><td>5</td><td>4</td><td>6</td><td>5</td><td>39</td></tr>
          <tr><th scope="row">Jonah Weiss</th><td>6</td><td>5</td><td>6</td><td>4</td><td>4</td><td>3</td><td>4</td><td>4</td><td>36</td></tr>
          <tr><th scope="row">Leila Farahani</th><td>4</td><td>4</td><td>3</td><td>6</td><td>4</td><td>5</td><td>5</td><td>3</td><td>34</td></tr>
          <tr><th scope="row">Owen Clarke</th><td>4</td><td>6</td><td>5</td><td>5</td><td>4</td><td>3</td><td>6</td><td>6</td><td>39</td></tr>
          <tr><th scope="row">Grace Mbeki</th><td>6</td><td>6</td><td>6</td><td>3</td><td>6</td><td>6</td><td>3</td><td>4</td><td>40</td></tr>
          <tr><th scope="row">Hugo Lindqvist</th><td>3</td><td>4</td><td>6</td><td>4</td><td>3</td><td>5</td><td>3</td><td>3</td><td>31</td></tr>
          <tr><th scope="row">Anika Sharma</th><td>3</td><td>4</td><td>3</td><td>5</td><td>3</td><td>3</td><td>4</td><td>6</td><td>31</td></tr>
          <tr><th scope="row">Marcus Bell</th><td>4</td><td>5</td><td>5</td><td>5</td><td>6</td><td>3</td><td>3</td><td>6</td><td>37</td></tr>
          <tr><th scope="row">Yuna Park</th><td>6</td><td>6</td><td>6</td><td>5</td><td>3</td><td>4</td><td>3</td><td>5</td><td>38</td></tr>
          <tr><th scope="row">Elena Petrova</th><td>5</td><td>6</td><td>4</td><td>3</td><td>4</td><td>5</td><td>4</td><td>3</td><td>34</td></tr>
          <tr><th scope="row">Caleb Whitford</th><td>5</td><td>3</td><td>5</td><td>5</td><td>4</td><td>5</td><td>4</td><td>5</td><td>36</td></tr>
          <tr><th scope="row">Zara Hussain</th><td>4</td><td>4</td><td>4</td><td>6</td><td>4</td><td>4</td><td>6</td><td>5</td><td>37</td></tr>
        </tbody>
        <tfoot>
          <tr><th scope="row">Class average</th><td>4.2</td><td>4.5</td><td>4.8</td><td>4.8</td><td>4.3</td><td>4.4</td><td>4.6</td><td>4.7</td><td>36.4</td></tr>
        </tfoot>
      </table>
    </ubc-table>
  </ubc-app>
</body>
</html>
```

## More examples

### Office hours, Climate Science 201

[Example: Office hours, Climate Science 201](examples/table/bookings.html)

bookings.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Office hours, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201" person="Ada Lee" sign-in="#sign-in" sign-out="#sign-out">
    <a slot="nav" href="#week">This week</a>
    <a slot="nav" href="grades.html">Grades</a>
    <a slot="nav" href="bookings.html" aria-current="page">Office hours</a>

    <h1>Office hours this week</h1>
    <p>Five students booked a visit. Each visit is 15 minutes, in room 214 or online.</p>

    <form method="post" action="/visits/cancel">
      <ubc-table sortable>
        <table>
          <caption>Visits, first to last</caption>
          <thead>
            <tr><th scope="col">Student</th><th scope="col">Time</th><th scope="col">Place</th><th scope="col">Question</th><td></td></tr>
          </thead>
          <tbody>
          <tr>
            <th scope="row">Priya Raman</th>
            <td data-sort="2026-12-08T10:00">Tuesday, December 8, 10:00</td>
            <td>In person</td>
            <td>Why is the ice feedback positive?</td>
            <td><button type="submit" name="cancel" value="1" class="quiet" aria-label="Cancel the visit of Priya Raman">Cancel</button></td>
          </tr>
          <tr>
            <th scope="row">Owen Clarke</th>
            <td data-sort="2026-12-08T10:15">Tuesday, December 8, 10:15</td>
            <td>Online</td>
            <td>Can I use data from another course?</td>
            <td><button type="submit" name="cancel" value="2" class="quiet" aria-label="Cancel the visit of Owen Clarke">Cancel</button></td>
          </tr>
          <tr>
            <th scope="row">Mei Tanaka</th>
            <td data-sort="2026-12-08T10:45">Tuesday, December 8, 10:45</td>
            <td>In person</td>
            <td>My carbon budget does not balance.</td>
            <td><button type="submit" name="cancel" value="3" class="quiet" aria-label="Cancel the visit of Mei Tanaka">Cancel</button></td>
          </tr>
          <tr>
            <th scope="row">Hugo Lindqvist</th>
            <td data-sort="2026-12-10T14:00">Thursday, December 10, 14:00</td>
            <td>Online</td>
            <td>How do I cite a dataset?</td>
            <td><button type="submit" name="cancel" value="4" class="quiet" aria-label="Cancel the visit of Hugo Lindqvist">Cancel</button></td>
          </tr>
          <tr>
            <th scope="row">Amira Haddad</th>
            <td data-sort="2026-12-10T14:30">Thursday, December 10, 14:30</td>
            <td>In person</td>
            <td>I want to talk about graduate school.</td>
            <td><button type="submit" name="cancel" value="5" class="quiet" aria-label="Cancel the visit of Amira Haddad">Cancel</button></td>
          </tr>
          </tbody>
        </table>
      </ubc-table>
    </form>
  </ubc-app>
</body>
</html>
```

### Tutorial rooms, projector with ubc-table

[Example: Tutorial rooms, projector with ubc-table](examples/table/stage.html)

stage.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tutorial rooms, projector with ubc-table</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Your tutorial moves to a new room this week</h1>

    <ubc-table>
      <table>
        <thead>
          <tr><th scope="col">Section</th><th scope="col">Tuesday</th><th scope="col">Room</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">101</th><td>10:00</td><td>214</td></tr>
          <tr><th scope="row">102</th><td>11:30</td><td>118</td></tr>
          <tr><th scope="row">103</th><td>13:00</td><td>305</td></tr>
          <tr><th scope="row">104</th><td>14:30</td><td>214</td></tr>
          <tr><th scope="row">105</th><td>16:00</td><td>118</td></tr>
          <tr><th scope="row">106</th><td>17:30</td><td>Online</td></tr>
        </tbody>
      </table>
    </ubc-table>

    <p slot="aside">Questions? Ask at <strong>class.example.ca</strong></p>
  </ubc-stage>
</body>
</html>
```

## How it works

A table that people can sort, filter and read on a phone. It improves the table inside it, or draws one from `columns` and `rows`.

Use the table inside it when the server writes the rows, or when a cell has a link or a button. That table shows without the script too. Use `columns` and `rows` when a script has the data. Put `<table><caption>Bookings</caption></table>` inside to give that table a name.

A value in `rows` is text, a number, `true`, `false`, a `Date` or nothing. `true` shows as "Yes" and `false` as "No". 1 and 0 show as 1 and 0. SQLite gives them for true and false, so give `true` and `false` to show "Yes" and "No". A `Date` shows as in JSON: "2026-01-09T18:15:00.000Z". Write a date for people as text, and give the `Date` to `sort`. `null` and a value that is not there are an empty cell. Another value, such as a list, an object or `NaN`, is an empty cell too. The console then names the column and the row, and that column has no sort button. The other rows and columns are as usual.

When the table has little space, each row shows as a block, and each cell shows the name of its column.

A column sorts when its order is certain: every cell is words, or a number in the same way, such as "9.5", "95%" or "8/10". Another column has no sort button, and the console names it, with the first cell that is the reason. An empty cell is always last. Dates such as "2026-01-09", "2026-01-09 18:15:00" and "2026-01-09T18:15:00Z" sort when a column has one way to write them. All have a space or all have a T, and all have the same time zone or all have none. For words in another language, put the table in the HTML and write `lang` on the table, the row or the cell. `rows` cannot say it.

To give a column an order, do one of these:

- Say that it is numbers, with `number: true` or with `data-number` on its heading. A word such as "excused" is then after the numbers.
- Give each heading its own words. In the HTML, two columns with the same words do not sort. From `columns`, they do.
- Give each cell its place, with `sort: "otherKey"` or with `data-sort`: `<td data-sort="2026-01-09">January 9</td>`, `<td data-sort="3.7">A-</td>`. Do this for dates in words, days of the week and letter grades.

A cell with an input, or with a picture and no words, has no order of its own. A picture beside words does not change their order. Give each cell in that column a `data-sort`: `<td data-sort="88"><input value="88"></td>`. When a person changes the control, set it again: `input.onchange = () => { input.closest('td').dataset.sort = input.value }`. Write a decimal with a point, "9.5", in every language. "1.200" is read as 1.2, so do not write a point between thousands. Numbers from `rows` are always right.

Each group of rows sorts by itself. A group is a `<tbody>`, or the rows below a row with words in its first cell only. Write `<th scope="row">` for a person, so a person with no grades is not a group. Put totals in a `<tfoot>`: another row sorts with the others. Do not use `rowspan` in the rows: such a table does not sort, filter or show blocks. It scrolls sideways. `number` and `data-number` also put the numbers at the end of their cells. With `wide`, a heading that is merged over the names and other columns lets the names scroll away.

On a `<ubc-stage>` it shows the table alone, because nobody can press a control on a projector.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.sortable = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `sortable` | `boolean` | Each heading sorts its column. A third press gives the first order again. |
| `filter` | `boolean` | A search box finds the rows that have the words in one of their cells. |
| `download` | `string` | The address of a file with the table, such as "/results.csv". The server makes the file. |
| `wide` | `boolean` | The table keeps its columns in a small space, and scrolls sideways. The cells with `scope="row"` stay in place. Use it for a table that people compare across many columns. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `columns` | `{ key: string; label: string; number?: boolean; name?: boolean; sort?: string }[]` | The columns, from first to last: a list of `{ key, label }`. `key` is the name of the value in each row, and `label` is the heading. Add `name: true` to the column that names its row, and `number: true` to a column of numbers. Add `sort: "startsAt"` to sort a column by another value of the row, such as a date. Give each row that value, or `null` when it has none. |
| `rows` | `Record<string, string \| number \| boolean \| Date \| null \| undefined>[]` | The rows, from top to bottom: a list of objects with a value for each column. A value is a string, a number, a boolean, a `Date` or `null`. Give all of them each time. Give each row its own `id`, so a person keeps their place when the rows change. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The table needs more or less space than before. `<ubc-stage>` uses this. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A `<table>` with a `<thead>`. Put `<th scope="row">` in the cell that names its row. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |
| `--ubc-table-stripe` | The background of every second row of a table. Use transparent for no stripes. | `var(--ubc-color-surface)` |
| `--ubc-table-cell-padding` | The space above and below the words of a cell. On a stage it follows the size of the words. | `0.75rem` |
| `--ubc-table-line` | The thin line below each row. | `transparent` |
| `--ubc-table-inset` | The space between the words and the two sides of a table. Use 0px when a table has no stripes. Write the unit: 0px, not 0. In a box that scrolls it is at least 6px. | `min(0.75em, 2vw)` |
| `--ubc-table-first-row-background` | The background of the first row, when its cells are headings. The corner is a part of the first row. | `transparent` |
| `--ubc-table-first-row-text` | The words, links and quiet buttons in the first row. | `var(--ubc-color-text)` |
| `--ubc-table-first-row-weight` | The weight of the words in the first row. | `800` |
| `--ubc-table-first-row-line` | The line below the first row. With more than one row of headings, it is below the last one. | `var(--ubc-color-text)` |
| `--ubc-table-first-row-line-width` | The thickness of that line. | `max(2px, 0.06em)` |
| `--ubc-table-first-column-background` | The background of the first column, when its cells are headings. A stripe shows through it. | `transparent` |
| `--ubc-table-first-column-text` | The words, links and quiet buttons in the first column. | `var(--ubc-color-text)` |
| `--ubc-table-first-column-weight` | The weight of the words in the first column. | `650` |
| `--ubc-table-first-column-line-width` | The thickness of a line beside the first column. The line has the colour of the words there. | `0px` |
| `--ubc-table-scrolled-line` | The line beside the names of the rows, while other columns of ubc-table are under them. | `var(--ubc-color-control)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-table-name-size` | Read only. The greatest width of the names of the rows in ubc-table with the attribute wide. | `none` |
| `--ubc-table-box-size` | Read only. The width of the box that a table scrolls in, for its caption. | `100%` |

### Parts

Use a part only when no named value does what you need. Write `ubc-table::part(tools)` in your stylesheet.

| Part | What it is |
|---|---|
| `tools` | The controls above the table. |
| `search` | The search box. |
| `sort` | The list of orders. It shows when each row is a block. |
| `count` | The number of rows. |
| `download` | The link to the file. |
| `none` | The words that show when there are no rows. |

# Table: build with it `ubc-table`

## The smallest example {#smallest}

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

With `sortable`, each heading sorts its column. A third press gives the first order again.

## Layouts {#layouts}

This element has one layout, and it follows its space. When the table has little space, each row shows as a block. Each cell then shows the name of its column.

### Many columns {#wide}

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

### On a projector {#stage}

On a [ubc-stage](ubc-stage.md), it shows the table alone, because nobody can press a control on a projector.

### A table for the room

[Example: A table for the room](examples/table/stage.html)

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

## Data and events {#data}

The server writes the table, or a script gives `columns` and `rows`. The table has one event, `ubc-refit`, and `ubc-stage` uses it.

When a cell needs a link or a button, let the server write the table. A script cannot give HTML.

### A button in each row, from the server

[Example: A button in each row, from the server](examples/table/bookings.html)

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

For words in another language, let the server write the table too. Write `lang` on the table, the row or the cell, such as `<td lang="fr">`. A script cannot say the language of a value.

Set `columns` one time. Set `rows` again each time the data changes.

- A value is text, a number, `true`, `false`, a `Date` or `null`.
- `true` shows as Yes, and `false` shows as No. `null` is an empty cell.
- `1` and `0` show as 1 and 0. SQLite gives them for true and false, so change them to `true` and `false` first.
- A `Date` shows as `2026-01-09T18:15:00.000Z`. For people, write the date as text, and give the `Date` to `sort`.
- When a value is something else, such as a list, its cell is empty, and the column has no sort button. The console names it.
- Give each row its own `id`, so a person keeps their place when the rows change.

To give that table a name, put a table with only a `<caption>` inside the element.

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

### Find a row, and download the table {#find}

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

### A column with no sort button {#order}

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

In the HTML, two columns with the same heading do not sort. Give each heading its own words.

### Groups and totals {#groups}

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

## What your server does {#server}

The table sends nothing. Your server writes the table in the HTML, or gives the rows to your script.

- Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.
- Make the file at the address of `download`. The table only adds the link.

## When things go wrong {#wrong}

- **The data has the wrong shape.** The console says so once, and the last good table stays.
- **The table cannot show a value.** Its cell is empty, and the console names it. The other rows and columns are as before.
- **Rows come with no columns.** The console says so once.
- **The order of a column is not certain.** The column has no sort button, and the console names it. [A column with no sort button](#order) says what to write.
- **A row has a cell with `rowspan`.** Such a table does not sort, filter or show blocks. It scrolls sideways, and the console says why.
- **There are no rows.** The table says so, and the headings stay.
- **A search finds nothing.** The table says so, and one button brings all rows back.
- **The address in `download` runs a script.** The table does not make a link of it.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- Sorting works by keyboard. The order is in `aria-sort`, and the table says it. Each state has its own shape.
- The search says its result once, after the person stops typing.
- A screen reader gets the table, its name, its rows and its cells, also when each row is a block.
- In a block, the name of the row is first. Each cell is beside the name of its column.
- With `wide`, the box scrolls by keyboard, and has a name. What gets the focus is never behind the names.
- New data keeps the focus, the scroll position and the selected words.
- Each thing to press is at least 44 px high, and its focus ring is whole.
- Text of 200% still fits. With more space in the text, nothing is cut off, also at 320 px.
- In forced colours, each row has a line, because the stripes are gone.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The table inside the element is ordinary HTML, so it shows without the script too. It already has [the look](look.md#html).

A table from `columns` and `rows` needs the script.

## Limits {#limits}

- A script cannot give HTML, and cannot say the language of a value. For those, the server writes the table.
- The table sorts a column only when its order is certain.
- Do not use `rowspan` in the rows.
- On a `ubc-stage`, it has no controls.
- The table does not make the file of `download`.
- A program tests that 500 rows sort and filter quickly.
- The words that the element adds are in English.

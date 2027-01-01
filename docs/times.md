# Times to book

A person books a time, such as a meeting with an instructor. Use [ubc-choice](ubc-choice.md), with one group for each day.

## Choose a layout {#layout}

Write `layout` on `ubc-choice`. The HTML of the times stays the same, so you can change your mind with one word.

- `layout="tiles"`: every day is open, in small tiles. Use it to compare days. Try this one first.
- `layout="days"`: one line for each day, and a press opens its times. Use it for very many times, or when people know the day.
- `layout="sheet"`: one line for each time, in the order of the day. Use it when each time has its own place, person or number of places.

On a wide screen, `tiles` puts the days side by side, and `days` puts the open times beside the days.

If the script loads late, `days` shows every day first. Then it closes days, and the page gets shorter. `tiles` does not do this.

This `layout` is for choices in groups. It is not the `layout` of [ubc-app](ubc-app.md), which places the links.

With no groups, or with `kind="rating"`, `ubc-choice` ignores `layout` and the console says why.

### Every day open, in tiles

[Example: Every day open, in tiles](examples/times/tiles.html)

[tiles.html](code/times/tiles.html.txt): the whole file, 2,885 characters.

### A day first, then a time

[Example: A day first, then a time](examples/times/days.html)

[days.html](code/times/days.html.txt): the whole file, 2,881 characters.

### A sign-up sheet

[Example: A sign-up sheet](examples/times/sheet.html)

[sheet.html](code/times/sheet.html.txt): the whole file, 3,775 characters.

## Write the times {#html}

```html
<ubc-choice name="slot" layout="tiles" required>
<fieldset>
<legend><h1>Book a time with Dr. Lee</h1> <small>Each meeting is 15 minutes. All times are Vancouver time.</small></legend>
<nav class="week-links" aria-label="Week"><a href="none.html">Earlier</a> <strong>11 to 15 January</strong> <a href="none.html">Later</a></nav>
<fieldset>
<legend>Monday 11 January <small>2 free, 10:15 to 11:30 am</small></legend>
<label><input type="radio" name="slot" autocomplete="off" value="11-1015"> 10:15 am</label>
<label><input type="radio" name="slot" autocomplete="off" value="11-1130"> 11:30 am</label>
<details><summary>6 taken</summary> <p>10:00, 10:30, 10:45, 11:00, 11:15, 11:45 am</p></details>
</fieldset>
```

- Write one `<fieldset>` for the question. Its `<legend>` says what a person books.
- Inside it, write one `<fieldset>` with a `<legend>` for each day.
- Give each input the same `name`. Its `value` is the name of the time in your app.
- Write `autocomplete="off"` on each input. Without it, a browser can choose a different time when a person goes back.
- Write the time zone in words, such as “All times are Vancouver time.”
- Write every day, time and count yourself. The element does not format a time, and it does not count.
- Write a place or a person in `<small>` in the label.
- Links to other weeks are yours. Write them in `<nav class="week-links">`.

With no script, the form works in every layout. Every day is then open.

## Taken times {#taken}

Do not write a taken time as a choice. Write it as words that a person can open, at the end of its day.

```html
<details><summary>6 taken</summary> <p>10:00, 10:30, 10:45, 11:00, 11:15, 11:45 am</p></details>
```

In `sheet`, you can put a line where each taken time falls. Use `<p>` for one time, and `<details>` for more.

```html
<p>10:00 to 10:15 am <small>Taken</small></p>
<label><input type="radio" name="slot" autocomplete="off" value="11-1015"> 10:15 to 10:30 am <small>Room 214</small></label>
<details><summary>10:30 to 11:30 am <small>4 taken</small></summary> <p>10:30, 10:45, 11:00, 11:15 am</p></details>
```

A day with no free time keeps its `<legend>`, such as “Friday 15 January, All 4 taken”.

A choice with `disabled` also works. Use it when a person must see the time in its place, with the reason.

## The time that the person has {#own}

Say it in words, above the times. Do not show it with a colour or a mark only.

In the list, write that time with `disabled` and `<small>Your time</small>`. Put the button that cancels it in a form of its own.

### Move to another time, or cancel

[Example: Move to another time, or cancel](examples/times/change.html)

[change.html](code/times/change.html.txt): the whole file, 3,191 characters.

### The page after a cancel

[Example: The page after a cancel](examples/times/cancelled.html)

cancelled.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cancelled</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <h1>Your booking is cancelled</h1>
    <p>You have no time now. You can <a href="tiles.html">book another time</a>.</p>
  </ubc-app>
</body>
</html>
```

### The page after a booking

[Example: The page after a booking](examples/times/sent.html)

sent.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Booked</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <h1>Your time is booked</h1>
    <p>Thursday 14 January, 10:45 am, in room 214. You can <a href="change.html">change or cancel it</a>.</p>
  </ubc-app>
</body>
</html>
```

## A week with no times {#none}

Do not write an empty `ubc-choice`, also when every time is taken. Write [ubc-message](ubc-message.md) with `kind="empty"`, and say when the next free time is.

### No times this week

[Example: No times this week](examples/times/none.html)

none.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>No times this week</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <h1>Book a time with Dr. Lee</h1>
    <nav class="week-links" aria-label="Week"><a href="tiles.html">Earlier</a> <strong>15 to 19 February</strong> <a href="tiles.html">Later</a></nav>
    <ubc-message kind="empty">
      <h2>No times this week</h2>
      <p>The next free time is Tuesday 23 February, 2:00 pm.</p>
      <p><a href="tiles.html">Go to that week</a></p>
    </ubc-message>
  </ubc-app>
</body>
</html>
```

## More than one time {#two}

Write `kind="many"`, checkboxes and `max`. Say the limit in words before the first choice. [ubc-choice](ubc-choice-build.md#max) says more.

Your server must count the times too. The server example below gives each person one booking only.

### Two meetings

[Example: Two meetings](examples/times/two.html)

[two.html](code/times/two.html.txt): the whole file, 2,922 characters.

### The page after two bookings

[Example: The page after two bookings](examples/times/sent-two.html)

sent-two.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Two times booked</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <h1>Your two times are booked</h1>
    <p>Tuesday 12 January, 2:15 pm, online, and Thursday 14 January, 10:45 am, in room 214.</p>
  </ubc-app>
</body>
</html>
```

## A time that goes while the page is open {#gone}

Set `unavailable` to the list of times that are gone, each with a `value` and a `why`.

- Each new list replaces the last one. An empty list makes all the times free again.
- Write `why` as a sentence that ends with a full stop, such as “Just taken.”
- Do not put the time that the person has in the list.
- A time that is gone shows `why`, and a person cannot choose it.
- A time that the person already chose stays chosen. It shows `why`, and a screen reader is told one time.
- The focus stays. A choice with a short reason, such as “Just taken.”, keeps its size. Long words make it taller.
- With `max`, a chosen time that is gone still counts. For `kind="many"`, write “Just taken. Clear it, then choose another.”
- The words of a day, such as “3 free”, do not change. Your script must keep them right.

The element does not ask your server. Your script does that, and then sets the list. Ask now and then. Ask again when the page shows again, with the `visibilitychange` event. In this example, a timer takes the place of the server.

### A time that somebody just took

[Example: A time that somebody just took](examples/times/taken.html)

[taken.html](code/times/taken.html.txt): the whole file, 2,945 characters.

taken.js:

```js
// A real app hears this from its server, while the page is open.
const times = document.querySelector('ubc-choice')
setTimeout(() => {
  times.unavailable = [{ value: '14-1045', why: 'Just taken.' }]
}, 3000)
```

## What your app does {#app}

The element shows the times and holds the choice. Your app does everything else:

- It decides who can book.
- It decides how late a person can change or cancel.
- It gives the instructor a page to offer times.
- It stores the bookings, and sends any reminder or calendar file.

The element has no calendar grid, waiting list or clock that holds a place.

## Give the last place to one person {#server}

Two people can see the same free time. So the server must decide, when the form arrives. `unavailable` does not replace this check.

- Check the time and take the place in one step. Do not read first and write later.
- Refuse a time that is past, or that you do not offer.
- If a person changes a time, keep the old booking until the new one is taken.
- If a place is gone, answer with status 409. Show a `failed` message and a new list, with nothing chosen.
- Never put the name of another student in a page for a student.
- With `max`, count the times on the server too.

In a database, make the step one write. A unique index on the place lets only one write succeed.

Your server writes the words of each time. Old time zone data in Node can make each time one hour wrong. The example stops if its data is old. When you make the words of a time, give `timeZone: 'America/Vancouver'`.

This example holds the times in memory. Its rules are in `bookings.js`, and you can test them without a server.

[server.js](code/times/server.js.txt): the whole file, 3,126 characters.

[bookings.js](code/times/bookings.js.txt): the whole file, 6,624 characters.

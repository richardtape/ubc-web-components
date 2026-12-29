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

tiles.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Book a time, every day open</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <form method="post" action="sent.html">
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
        <fieldset>
          <legend>Tuesday 12 January <small>5 free, 2:00 to 3:45 pm</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1400"> 2:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1415"> 2:15 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1500"> 3:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1530"> 3:30 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1545"> 3:45 pm</label>
          <details><summary>3 taken</summary> <p>2:30, 2:45, 3:15 pm</p></details>
        </fieldset>
        <fieldset>
          <legend>Thursday 14 January <small>3 free, 10:30 to 11:15 am</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1030"> 10:30 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1045"> 10:45 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1115"> 11:15 am</label>
          <details><summary>5 taken</summary> <p>10:00, 10:15, 11:00, 11:30, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Friday 15 January <small>All 4 taken</small></legend>
        </fieldset>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="about" max="200">
        <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
        <textarea id="about" name="about" rows="2"></textarea>
      </ubc-writing>
      <button>Book this time</button>
    </form>
  </ubc-app>
</body>
</html>
```

### A day first, then a time

[Example: A day first, then a time](examples/times/days.html)

days.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Book a time, a day first</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <form method="post" action="sent.html">
      <ubc-choice name="slot" layout="days" required>
        <fieldset>
        <legend><h1>Book a time with Dr. Lee</h1> <small>Each meeting is 15 minutes. All times are Vancouver time.</small></legend>
        <nav class="week-links" aria-label="Week"><a href="none.html">Earlier</a> <strong>11 to 15 January</strong> <a href="none.html">Later</a></nav>
        <fieldset>
          <legend>Monday 11 January <small>2 free, 10:15 to 11:30 am</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="11-1015"> 10:15 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="11-1130"> 11:30 am</label>
          <details><summary>6 taken</summary> <p>10:00, 10:30, 10:45, 11:00, 11:15, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Tuesday 12 January <small>5 free, 2:00 to 3:45 pm</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1400"> 2:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1415"> 2:15 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1500"> 3:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1530"> 3:30 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1545"> 3:45 pm</label>
          <details><summary>3 taken</summary> <p>2:30, 2:45, 3:15 pm</p></details>
        </fieldset>
        <fieldset>
          <legend>Thursday 14 January <small>3 free, 10:30 to 11:15 am</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1030"> 10:30 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1045"> 10:45 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1115"> 11:15 am</label>
          <details><summary>5 taken</summary> <p>10:00, 10:15, 11:00, 11:30, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Friday 15 January <small>All 4 taken</small></legend>
        </fieldset>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="about" max="200">
        <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
        <textarea id="about" name="about" rows="2"></textarea>
      </ubc-writing>
      <button>Book this time</button>
    </form>
  </ubc-app>
</body>
</html>
```

### A sign-up sheet

[Example: A sign-up sheet](examples/times/sheet.html)

sheet.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Book a time, a sign-up sheet</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <form method="post" action="sent.html">
      <ubc-choice name="slot" layout="sheet" required>
        <fieldset>
        <legend><h1>Book a time with Dr. Lee</h1> <small>Each meeting is 15 minutes. All times are Vancouver time.</small></legend>
        <nav class="week-links" aria-label="Week"><a href="none.html">Earlier</a> <strong>11 to 15 January</strong> <a href="none.html">Later</a></nav>
        <fieldset>
          <legend>Monday 11 January <small>2 free, 10:15 to 11:30 am</small></legend>
          <p>10:00 to 10:15 am <small>Taken</small></p>
          <label><input type="radio" name="slot" autocomplete="off" value="11-1015"> 10:15 to 10:30 am <small>Room 214</small></label>
          <details><summary>10:30 to 11:30 am <small>4 taken</small></summary> <p>10:30, 10:45, 11:00, 11:15 am</p></details>
          <label><input type="radio" name="slot" autocomplete="off" value="11-1130"> 11:30 to 11:45 am <small>Room 214</small></label>
          <p>11:45 am to 12:00 pm <small>Taken</small></p>
        </fieldset>
        <fieldset>
          <legend>Tuesday 12 January <small>5 free, 2:00 to 3:45 pm</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1400"> 2:00 to 2:15 pm <small>2 places left</small> <small>Online</small></label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1415"> 2:15 to 2:30 pm <small>2 places left</small> <small>Online</small></label>
          <details><summary>2:30 to 3:00 pm <small>2 taken</small></summary> <p>2:30, 2:45 pm</p></details>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1500"> 3:00 to 3:15 pm <small>Online</small></label>
          <p>3:15 to 3:30 pm <small>Taken</small></p>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1530"> 3:30 to 3:45 pm <small>Online</small></label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1545"> 3:45 to 4:00 pm <small>Online</small></label>
        </fieldset>
        <fieldset>
          <legend>Thursday 14 January <small>3 free, 10:30 to 11:15 am</small></legend>
          <details><summary>10:00 to 10:30 am <small>2 taken</small></summary> <p>10:00, 10:15 am</p></details>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1030"> 10:30 to 10:45 am <small>Room 214</small></label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1045"> 10:45 to 11:00 am <small>Room 214</small></label>
          <p>11:00 to 11:15 am <small>Taken</small></p>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1115"> 11:15 to 11:30 am <small>Room 214</small></label>
          <details><summary>11:30 am to 12:00 pm <small>2 taken</small></summary> <p>11:30, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Friday 15 January <small>All 4 taken</small></legend>
          <details><summary>1:00 to 2:00 pm <small>4 taken</small></summary> <p>1:00, 1:15, 1:30, 1:45 pm</p></details>
        </fieldset>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="about" max="200">
        <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
        <textarea id="about" name="about" rows="2"></textarea>
      </ubc-writing>
      <button>Book this time</button>
    </form>
  </ubc-app>
</body>
</html>
```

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

change.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Move to another time</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <ubc-message>
      <p><strong>You have Thursday 14 January, 10:30 am.</strong> You keep this time until you move.</p>
      <form method="post" action="cancelled.html"><button class="quiet" name="cancel" value="14-1030">Cancel this booking</button></form>
    </ubc-message>
    <form method="post" action="sent.html">
      <ubc-choice name="slot" layout="tiles" required>
        <fieldset>
        <legend><h1>Move to another time</h1> <small>Each meeting is 15 minutes. All times are Vancouver time.</small></legend>
        <nav class="week-links" aria-label="Week"><a href="none.html">Earlier</a> <strong>11 to 15 January</strong> <a href="none.html">Later</a></nav>
        <fieldset>
          <legend>Monday 11 January <small>2 free, 10:15 to 11:30 am</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="11-1015"> 10:15 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="11-1130"> 11:30 am</label>
          <details><summary>6 taken</summary> <p>10:00, 10:30, 10:45, 11:00, 11:15, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Tuesday 12 January <small>5 free, 2:00 to 3:45 pm</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1400"> 2:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1415"> 2:15 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1500"> 3:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1530"> 3:30 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1545"> 3:45 pm</label>
          <details><summary>3 taken</summary> <p>2:30, 2:45, 3:15 pm</p></details>
        </fieldset>
        <fieldset>
          <legend>Thursday 14 January <small>2 free, 10:45 to 11:15 am</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1030" disabled> 10:30 am <small>Your time</small></label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1045"> 10:45 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1115"> 11:15 am</label>
          <details><summary>5 taken</summary> <p>10:00, 10:15, 11:00, 11:30, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Friday 15 January <small>All 4 taken</small></legend>
        </fieldset>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="about" max="200">
        <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
        <textarea id="about" name="about" rows="2"></textarea>
      </ubc-writing>
      <button>Move to this time</button>
    </form>
  </ubc-app>
</body>
</html>
```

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

two.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Book two times</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <form method="post" action="sent-two.html">
      <ubc-choice name="slot" layout="tiles" kind="many" max="2" required>
        <fieldset>
        <legend><h1>Book your two meetings</h1> <small>Choose at most 2 times. All times are Vancouver time.</small></legend>
        <nav class="week-links" aria-label="Week"><a href="none.html">Earlier</a> <strong>11 to 15 January</strong> <a href="none.html">Later</a></nav>
        <fieldset>
          <legend>Monday 11 January <small>2 free, 10:15 to 11:30 am</small></legend>
          <label><input type="checkbox" name="slot" autocomplete="off" value="11-1015"> 10:15 am</label>
          <label><input type="checkbox" name="slot" autocomplete="off" value="11-1130"> 11:30 am</label>
          <details><summary>6 taken</summary> <p>10:00, 10:30, 10:45, 11:00, 11:15, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Tuesday 12 January <small>5 free, 2:00 to 3:45 pm</small></legend>
          <label><input type="checkbox" name="slot" autocomplete="off" value="12-1400"> 2:00 pm</label>
          <label><input type="checkbox" name="slot" autocomplete="off" value="12-1415"> 2:15 pm</label>
          <label><input type="checkbox" name="slot" autocomplete="off" value="12-1500"> 3:00 pm</label>
          <label><input type="checkbox" name="slot" autocomplete="off" value="12-1530"> 3:30 pm</label>
          <label><input type="checkbox" name="slot" autocomplete="off" value="12-1545"> 3:45 pm</label>
          <details><summary>3 taken</summary> <p>2:30, 2:45, 3:15 pm</p></details>
        </fieldset>
        <fieldset>
          <legend>Thursday 14 January <small>3 free, 10:30 to 11:15 am</small></legend>
          <label><input type="checkbox" name="slot" autocomplete="off" value="14-1030"> 10:30 am</label>
          <label><input type="checkbox" name="slot" autocomplete="off" value="14-1045"> 10:45 am</label>
          <label><input type="checkbox" name="slot" autocomplete="off" value="14-1115"> 11:15 am</label>
          <details><summary>5 taken</summary> <p>10:00, 10:15, 11:00, 11:30, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Friday 15 January <small>All 4 taken</small></legend>
        </fieldset>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="about" max="200">
        <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
        <textarea id="about" name="about" rows="2"></textarea>
      </ubc-writing>
      <button>Book these times</button>
    </form>
  </ubc-app>
</body>
</html>
```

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

taken.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A time that somebody just took</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="taken.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 office hours">
    <form method="post" action="sent.html">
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
        <fieldset>
          <legend>Tuesday 12 January <small>5 free, 2:00 to 3:45 pm</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1400"> 2:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1415"> 2:15 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1500"> 3:00 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1530"> 3:30 pm</label>
          <label><input type="radio" name="slot" autocomplete="off" value="12-1545"> 3:45 pm</label>
          <details><summary>3 taken</summary> <p>2:30, 2:45, 3:15 pm</p></details>
        </fieldset>
        <fieldset>
          <legend>Thursday 14 January <small>3 free, 10:30 to 11:15 am</small></legend>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1030"> 10:30 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1045" checked> 10:45 am</label>
          <label><input type="radio" name="slot" autocomplete="off" value="14-1115"> 11:15 am</label>
          <details><summary>5 taken</summary> <p>10:00, 10:15, 11:00, 11:30, 11:45 am</p></details>
        </fieldset>
        <fieldset>
          <legend>Friday 15 January <small>All 4 taken</small></legend>
        </fieldset>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="about" max="200">
        <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
        <textarea id="about" name="about" rows="2"></textarea>
      </ubc-writing>
      <button>Book this time</button>
    </form>
  </ubc-app>
</body>
</html>
```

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

server.js:

```js
import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { makeSheet } from './bookings.js'

// Old time zone data gives wrong words. British Columbia stays 7 hours behind UTC all year from 2026. So this must be 11 am.
if (new Intl.DateTimeFormat('en-US', { timeZone: 'America/Vancouver', hour: 'numeric', hourCycle: 'h23' }).format(Date.parse('2027-01-15T18:00Z')) !== '11') throw new Error('The time zone data is old. Update Node.js.')

// These times are some days from now, so the example never ends. In your app, they come from your data.
// Your app writes each word that a person reads. `starts` says when a time is over.
const words = (starts, locale, parts) => new Intl.DateTimeFormat(locale, { timeZone: 'America/Vancouver', ...parts }).format(Date.parse(starts))
const slot = (id, days, clock, places = 1, place = 'Room 214') => {
  const date = words(new Date(Date.now() + days * 86_400_000).toISOString(), 'en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
  const starts = `${date}T${clock}-07:00`
  const day = words(starts, 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
  const time = words(starts, 'en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s([AP])M/, (_, half) => ` ${half.toLowerCase()}m`)
  return { id, starts, day, time, place, places }
}
const sheet = makeSheet([
  slot('first-1030', 2, '10:30'),
  slot('first-1045', 2, '10:45'),
  slot('second-1300', 3, '13:00', 3, 'Online'),
])

const app = express()
app.use((request, response, next) => {
  // The browser loads files from this app only, and runs no script that is written in the HTML.
  response.set('Content-Security-Policy', "default-src 'self'")
  next()
})
app.use('/ui', express.static(assetsDir))
app.use(express.urlencoded({ extended: false }))

// Put the sign-in of your app here. This stand-in gives each browser a random name, and proves nothing.
// `SameSite=Lax` stops a form on another site from posting as the person, but not one on another `ubc.ca` address.
// So a real app also checks that each post came from its own page.
app.use((request, response, next) => {
  response.set('Cache-Control', 'private, no-cache') // the page is for one person, and the list must be fresh
  request.person = request.get('cookie')?.match(/(?:^|; )person=([^;]+)/)?.[1]
  if (!request.person) {
    request.person = crypto.randomUUID()
    response.cookie('person', request.person, { httpOnly: true, sameSite: 'lax' })
  }
  next()
})

// After a post that works, the browser opens the page again (303). So a reload sends nothing twice.
const send = (response, { status, html }) => (status === 303 ? response.redirect(303, '/times') : response.status(status).send(html))

app.get('/times', (request, response) => send(response, sheet.show(request.person, new Date())))
app.post('/bookings', (request, response) => send(response, sheet.book(request.person, request.body ?? {}, new Date())))
app.post('/bookings/cancel', (request, response) => send(response, sheet.cancel(request.person, request.body ?? {}, new Date())))

app.listen(process.env.PORT ?? 3000)
```

bookings.js:

```js
// The rules of the bookings, and the page that shows them. server.js gives these to Express.
// Who may book, and how late a person may change or cancel, are rules of your app.

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

/** `times` is a list of `{ id, starts, day, time, place, places }`. `starts` is an instant. The other words are shown as written. */
export function makeSheet(times) {
  // Person → { id, about }. One entry for each person, so one booking. It is empty again when the server starts.
  const booked = new Map()

  const left = (slot) => slot.places - [...booked.values()].filter(({ id }) => id === slot.id).length
  const isOver = (slot, now) => Date.parse(slot.starts) <= now.getTime()
  const slotOf = (person) => times.find((slot) => slot.id === booked.get(person)?.id)
  const words = (slot) => escape(`${slot.day}, ${slot.time}`)

  /** The page of one person. It never has the name of another person, or what that person wrote. */
  function page(person, now, { failed, about } = {}) {
    const held = slotOf(person)
    const mine = held && !isOver(held, now) ? held : undefined // a time that has started is not one to keep or cancel
    about ??= mine ? booked.get(person).about : '' // a new booking starts with an empty box
    let canPick = false
    const open = times.filter((slot) => !isOver(slot, now))
    const days = [...new Set(open.map((slot) => slot.day))].map((day) => {
      const slots = open.filter((slot) => slot.day === day)
      const taken = slots.filter((slot) => slot !== mine && left(slot) === 0)
      const shown = slots.filter((slot) => !taken.includes(slot))
      const free = shown.filter((slot) => slot !== mine).length
      canPick ||= free > 0
      // A taken time is words, not a choice. `autocomplete="off"`: the list changes, and a browser that goes back can choose by place.
      return `<fieldset>
  <legend>${escape(day)} <small>${free ? `${free} free` : taken.length === slots.length ? `All ${taken.length} taken` : 'No other time free'}</small></legend>
  ${shown.map((slot) => `<label><input type="radio" name="slot" autocomplete="off" value="${escape(slot.id)}"${slot === mine ? ' disabled' : ''}> ${escape(slot.time)} <small>${slot === mine ? 'Your time' : escape(slot.place)}</small></label>`).join('\n  ')}
  ${taken.length ? `<details><summary>${taken.length} taken</summary> <p>${taken.map((slot) => escape(slot.time)).join(', ')}</p></details>` : ''}
</fieldset>`
    })

    // Why a post was refused, and what the person can do now.
    const next = mine ? `You still have ${words(mine)}.` : !canPick ? 'No time is free now.' : failed === 409 ? 'Choose another time.' : ''
    const problem = failed === 409 ? 'That time is not free now.' : canPick ? 'Choose a time.' : ''

    const title = mine ? 'Move to another time' : 'Book a time with Dr. Lee'
    return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
<ubc-app name="BIOL 112 office hours">
${failed ? `<ubc-message kind="failed">
  <p>${`${problem} ${next}`.trim()}</p>${!canPick && about ? `\n  <p>You wrote: ${escape(about)}</p>` : ''}
</ubc-message>` : ''}
${mine ? `<ubc-message>
  <p><strong>You have ${words(mine)}.</strong> ${escape(mine.place)}. You keep this time until you move.</p>
  <form method="post" action="/bookings/cancel"><button class="quiet" name="slot" value="${escape(mine.id)}">Cancel this booking</button></form>
</ubc-message>` : ''}
${held && !mine ? `<ubc-message>
  <p><strong>You had ${words(held)}.</strong> ${escape(held.place)}. That time has started.</p>
</ubc-message>` : ''}
${canPick ? `<form method="post" action="/bookings">
<ubc-choice name="slot" layout="tiles" required>
<fieldset>
<legend><h1>${title}</h1> <small>All times are Vancouver time.</small></legend>
${days.join('\n')}
</fieldset>
</ubc-choice>
<ubc-writing name="about" max="200">
  <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
  <textarea id="about" name="about" rows="2">${escape(about)}</textarea>
</ubc-writing>
<button>${mine ? 'Move to this time' : 'Book this time'}</button>
</form>` : `${mine ? '' : `<h1>${title}</h1>\n`}<ubc-message kind="empty">
  <h2>${mine ? 'No other time is free' : 'No time is free'}</h2>
  <p>Ask in class for a new time.</p>
</ubc-message>`}
</ubc-app>`
  }

  return {
    held: (person) => slotOf(person),
    show: (person, now) => ({ status: 200, html: page(person, now) }),

    book(person, fields, now) {
      const slot = times.find(({ id }) => id === fields.slot)
      const about = String(fields.about ?? '').replace(/\r\n/g, '\n').slice(0, 200)
      // There is no `await` from this check to the write, so no other request can come between them.
      // In a database, the same rule is one write. Keep one document for each person and sheet:
      //   { _id: "<sheet>:<person>", slot: "<slot>", place: "<sheet>:<slot>:<n>", about }, with a unique index on `place`.
      // For n = 1 to `places`, write that document: replace it, or insert it when there is none.
      // A duplicate `place` means that the place is gone, so try the next n. A duplicate `_id` means that the
      // person wrote at the same moment, so try the same n again. A write that fails changes nothing,
      // so the old booking stays. After the last one, read the document: if it has this slot, the person has it.
      const canHave = slot && !isOver(slot, now) && (slotOf(person) === slot || left(slot) > 0)
      // The same post twice is not an error. The person has the time, so both answers show it.
      const status = fields.slot ? 409 : 400 // 400: the form came with no choice, as it can without the script
      if (!canHave) return { status, html: page(person, now, { failed: status, about }) }
      booked.set(person, { id: slot.id, about })
      return { status: 303 }
    },

    cancel(person, fields, now) {
      // An old tab can ask to cancel a time that the person left, or one that has started. Then nothing changes.
      // In a database, this is one delete that matches both `_id` and `slot`. A read and then a delete can remove a new booking.
      const held = slotOf(person)
      if (held && held.id === fields.slot && !isOver(held, now)) booked.delete(person)
      return { status: 303 }
    },
  }
}
```

# Steps

Steps shows where a person is in a task of three or more pages, such as an application or a hand-in.

It is not an element. Your server writes an ordinary list with the class `steps`. It needs `theme.css`, and no script.

## When to use it {#when}

Use it for pages that a person fills in, one after another. Use it also to follow something already sent, with dates.

Do not use it in these cases:

- The task is one page. Write the page, with its headings.
- The links are the sections of a site. Put them in [ubc-app](ubc-app.md).
- It is decoration, and no person can act on it or wait for it.
- The page is for a projector. No layout is made for [ubc-stage](ubc-stage.md).
- The list tells a person how to do something. Write an ordinary `ol`: the class `steps` breaks sentences apart.

## Choose a layout {#layout}

Write `data-ubc-layout` on the list. Without it, the layout is `line`.

| Layout | Best for | What it costs |
|---|---|---|
| `line`, across the top | Three to five steps with short names. Try this one first. | With little room, four or more steps show figures only. |
| `side`, a column beside the page | More steps or long names, for people who move between steps. | It takes a part of the width from the page. It needs a wrapper. |
| `sentence`, one line that opens | A page where the form matters most, and people go in order. | The list is closed. Your app writes the sentence. |
| `place`, the steps are the page | Three to five steps, when people want to see what they wrote. | Its own HTML, and a short line for each finished step. |

### line {#line}

The steps go across the top of the page. Each has its name, and its note below.

### Three steps across the top

[Example: Three steps across the top](examples/steps/line.html)

line.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 2 of 3: Your files, EOSC 340 field report</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="EOSC 340 field report" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps">
          <li><a href="line.html">Your report</a> <small>Done</small></li>
          <li aria-current="step">Your files</li>
          <li>Check and hand in</li>
        </ol>
      </nav>
      <div>
        <h1>Step 2 of 3: Your files</h1>
        <form method="post" action="check.html" enctype="multipart/form-data">
          <label>Your report, as a PDF <input type="file" name="report" accept=".pdf" required></label>
          <label>Your measurements, as a CSV file <input type="file" name="measurements" accept=".csv" required></label>
          <button name="go" value="next">Next</button>
          <button class="quiet" name="go" value="back" formnovalidate>Back</button>
        </form>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

### Six steps in a small space

[Example: Six steps in a small space](examples/steps/six.html)

six.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 4 of 6: Health and safety, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps">
          <li><a href="side.html">About you</a> <small>Done</small></li>
          <li><a href="problems.html">Your courses</a> <strong>2 problems</strong></li>
          <li><a href="side.html">Why you want to come</a> <small>Done</small></li>
          <li aria-current="step">Health and safety</li>
          <li>Money</li>
          <li>Check and send</li>
        </ol>
      </nav>
      <div>
        <h1>Step 4 of 6: Health and safety</h1>
        <form method="post" action="check.html">
          <label>Someone to call in an emergency <input name="contact" value="Grace Lee" required></label>
          <label>Their phone number <input name="phone" type="tel" value="604 555 0142" required></label>
          <ubc-choice name="walk" kind="one" required>
            <fieldset>
              <legend>Can you walk 5 km on rough ground?</legend>
              <label><input type="radio" name="walk" value="yes"> Yes</label>
              <label><input type="radio" name="walk" value="help"> Yes, with some help</label>
              <label><input type="radio" name="walk" value="no"> No, I need another way</label>
            </fieldset>
          </ubc-choice>
          <button name="go" value="next">Next</button>
          <button class="quiet" name="go" value="back" formnovalidate>Back</button>
        </form>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

### side {#side}

The steps make a column beside the page. All the names and notes stay in sight.

### A column beside the page

[Example: A column beside the page](examples/steps/side.html)

side.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 4 of 6: Health and safety, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps" data-ubc-layout="side">
          <li><a href="side.html">About you</a> <small>Done</small></li>
          <li><a href="problems.html">Your courses</a> <strong>2 problems</strong></li>
          <li><a href="side.html">Why you want to come</a> <small>Done</small></li>
          <li aria-current="step">Health and safety</li>
          <li>Money</li>
          <li>Check and send</li>
        </ol>
      </nav>
      <div>
        <h1>Step 4 of 6: Health and safety</h1>
        <form method="post" action="check.html">
          <label>Someone to call in an emergency <input name="contact" value="Grace Lee" required></label>
          <label>Their phone number <input name="phone" type="tel" value="604 555 0142" required></label>
          <ubc-choice name="walk" kind="one" required>
            <fieldset>
              <legend>Can you walk 5 km on rough ground?</legend>
              <label><input type="radio" name="walk" value="yes"> Yes</label>
              <label><input type="radio" name="walk" value="help"> Yes, with some help</label>
              <label><input type="radio" name="walk" value="no"> No, I need another way</label>
            </fieldset>
          </ubc-choice>
          <button name="go" value="next">Next</button>
          <button class="quiet" name="go" value="back" formnovalidate>Back</button>
        </form>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

An app with `layout="side"` on `ubc-app` can show its own links in a column. Then `side` becomes `line`. There are never two columns of links.

### sentence {#sentence}

The page shows one line, such as “Next: Money. See all 6 steps.” A press opens the list.

### One line that opens the list

[Example: One line that opens the list](examples/steps/sentence.html)

sentence.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 4 of 6: Health and safety, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <h1>Step 4 of 6: Health and safety</h1>
    <details class="steps-fold">
      <summary>Next: <b>Money</b>. <strong>2 problems in step 2.</strong> <u>See all 6 steps</u></summary>
      <nav aria-label="Steps">
        <ol class="steps" data-ubc-layout="sentence">
          <li><a href="side.html">About you</a> <small>Done</small></li>
          <li><a href="problems.html">Your courses</a> <strong>2 problems</strong></li>
          <li><a href="side.html">Why you want to come</a> <small>Done</small></li>
          <li aria-current="step">Health and safety</li>
          <li>Money</li>
          <li>Check and send</li>
        </ol>
      </nav>
    </details>
    <form method="post" action="check.html">
      <label>Someone to call in an emergency <input name="contact" value="Grace Lee" required></label>
      <label>Their phone number <input name="phone" type="tel" value="604 555 0142" required></label>
      <ubc-choice name="walk" kind="one" required>
        <fieldset>
          <legend>Can you walk 5 km on rough ground?</legend>
          <label><input type="radio" name="walk" value="yes"> Yes</label>
          <label><input type="radio" name="walk" value="help"> Yes, with some help</label>
          <label><input type="radio" name="walk" value="no"> No, I need another way</label>
        </fieldset>
      </ubc-choice>
      <button name="go" value="next">Next</button>
      <button class="quiet" name="go" value="back" formnovalidate>Back</button>
    </form>
  </ubc-app>
</body>
</html>
```

### place {#place}

The page is the list. A finished step shows what was written, and the current step opens with its form.

### The form is inside the current step

[Example: The form is inside the current step](examples/steps/place.html)

place.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 2 of 3: Your files, EOSC 340 field report</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="EOSC 340 field report" person="Ada Lee" sign-out="#signed-out">
    <h1>Hand in your field report</h1>
    <ol class="steps" data-ubc-layout="place" role="list">
      <li>
        <h2>Your report</h2>
        <p>How fast is the Nooksack glacier melting? With Sam Okafor.</p>
        <a href="line.html" aria-label="Change your report">Change</a>
      </li>
      <li aria-current="step">
        <h2>Step 2 of 3: Your files</h2>
        <div>
          <form method="post" action="check.html" enctype="multipart/form-data">
            <label>Your report, as a PDF <input type="file" name="report" accept=".pdf" required></label>
            <label>Your measurements, as a CSV file <input type="file" name="measurements" accept=".csv" required></label>
            <button name="go" value="next">Next</button>
            <button class="quiet" name="go" value="back" formnovalidate>Back</button>
          </form>
        </div>
      </li>
      <li>
        <h2>Check and hand in</h2>
      </li>
    </ol>
  </ubc-app>
</body>
</html>
```

## In a small space {#small}

Small is the room that the steps have, not the window. So steps in a narrow part of a wide page change too.

| Layout | What happens |
|---|---|
| `line` | Three steps stay across, with names. Four or five show figures only under 30rem, six under 49rem, and seven or more under 58rem. The heading has the name. |
| `side` | The column needs a page of 46rem. Under that, up to four steps make a short list above the page. Five or more become `line`. |
| `sentence` | It stays the same. |
| `place` | One column under 46rem: the name, then what was written, with *Change* beside it. |

- No problem is hidden. “2 problems” stays below its figure. The page of a step with problems says them in its message.
- A date is never without its name. If a step without a link has a note, all the names show. Four or more steps then make a list.
- When the date of a step with a link must always show, write `data-ubc-names="all"`.
- When only figures show, a screen reader still hears each name and note.
- With `data-ubc-figures="none"`, the names show, because nothing else would.

### Seven steps with long names

[Example: Seven steps with long names](examples/steps/long.html)

long.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 3 of 7: Permissions and research ethics, Community project</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Community project" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps">
          <li><a href="long.html">The people and organizations you work with</a> <small>Done</small></li>
          <li><a href="long.html">What the community asked for</a> <small>Done</small></li>
          <li aria-current="step">Permissions and research ethics</li>
          <li>Equipment and transportation</li>
          <li>Accessibility and accommodation needs</li>
          <li>Budget and other sources of money</li>
          <li>Check your proposal and send it</li>
        </ol>
      </nav>
      <div>
        <h1>Step 3 of 7: Permissions and research ethics</h1>
        <form method="post" action="check.html">
          <label>Your ethics application number <input name="ethics" required></label>
          <label>Who gave you permission to work there? <textarea name="permission" required></textarea></label>
          <button name="go" value="next">Next</button>
          <button class="quiet" name="go" value="back" formnovalidate>Back</button>
        </form>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

### side, with six steps

[Example: side, with six steps](examples/steps/side.html)

side.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 4 of 6: Health and safety, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps" data-ubc-layout="side">
          <li><a href="side.html">About you</a> <small>Done</small></li>
          <li><a href="problems.html">Your courses</a> <strong>2 problems</strong></li>
          <li><a href="side.html">Why you want to come</a> <small>Done</small></li>
          <li aria-current="step">Health and safety</li>
          <li>Money</li>
          <li>Check and send</li>
        </ol>
      </nav>
      <div>
        <h1>Step 4 of 6: Health and safety</h1>
        <form method="post" action="check.html">
          <label>Someone to call in an emergency <input name="contact" value="Grace Lee" required></label>
          <label>Their phone number <input name="phone" type="tel" value="604 555 0142" required></label>
          <ubc-choice name="walk" kind="one" required>
            <fieldset>
              <legend>Can you walk 5 km on rough ground?</legend>
              <label><input type="radio" name="walk" value="yes"> Yes</label>
              <label><input type="radio" name="walk" value="help"> Yes, with some help</label>
              <label><input type="radio" name="walk" value="no"> No, I need another way</label>
            </fieldset>
          </ubc-choice>
          <button name="go" value="next">Next</button>
          <button class="quiet" name="go" value="back" formnovalidate>Back</button>
        </form>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

### sentence, on a phone

[Example: sentence, on a phone](examples/steps/sentence.html)

sentence.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 4 of 6: Health and safety, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <h1>Step 4 of 6: Health and safety</h1>
    <details class="steps-fold">
      <summary>Next: <b>Money</b>. <strong>2 problems in step 2.</strong> <u>See all 6 steps</u></summary>
      <nav aria-label="Steps">
        <ol class="steps" data-ubc-layout="sentence">
          <li><a href="side.html">About you</a> <small>Done</small></li>
          <li><a href="problems.html">Your courses</a> <strong>2 problems</strong></li>
          <li><a href="side.html">Why you want to come</a> <small>Done</small></li>
          <li aria-current="step">Health and safety</li>
          <li>Money</li>
          <li>Check and send</li>
        </ol>
      </nav>
    </details>
    <form method="post" action="check.html">
      <label>Someone to call in an emergency <input name="contact" value="Grace Lee" required></label>
      <label>Their phone number <input name="phone" type="tel" value="604 555 0142" required></label>
      <ubc-choice name="walk" kind="one" required>
        <fieldset>
          <legend>Can you walk 5 km on rough ground?</legend>
          <label><input type="radio" name="walk" value="yes"> Yes</label>
          <label><input type="radio" name="walk" value="help"> Yes, with some help</label>
          <label><input type="radio" name="walk" value="no"> No, I need another way</label>
        </fieldset>
      </ubc-choice>
      <button name="go" value="next">Next</button>
      <button class="quiet" name="go" value="back" formnovalidate>Back</button>
    </form>
  </ubc-app>
</body>
</html>
```

### place, in one column

[Example: place, in one column](examples/steps/place.html)

place.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 2 of 3: Your files, EOSC 340 field report</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="EOSC 340 field report" person="Ada Lee" sign-out="#signed-out">
    <h1>Hand in your field report</h1>
    <ol class="steps" data-ubc-layout="place" role="list">
      <li>
        <h2>Your report</h2>
        <p>How fast is the Nooksack glacier melting? With Sam Okafor.</p>
        <a href="line.html" aria-label="Change your report">Change</a>
      </li>
      <li aria-current="step">
        <h2>Step 2 of 3: Your files</h2>
        <div>
          <form method="post" action="check.html" enctype="multipart/form-data">
            <label>Your report, as a PDF <input type="file" name="report" accept=".pdf" required></label>
            <label>Your measurements, as a CSV file <input type="file" name="measurements" accept=".csv" required></label>
            <button name="go" value="next">Next</button>
            <button class="quiet" name="go" value="back" formnovalidate>Back</button>
          </form>
        </div>
      </li>
      <li>
        <h2>Check and hand in</h2>
      </li>
    </ol>
  </ubc-app>
</body>
</html>
```

## Write the HTML {#html}

`line` and `side` use the same HTML. This is the title, the list and the heading of one page.

```html
<title>Step 4 of 6: Health and safety, Bamfield field school</title>

<div class="steps-page">
<nav aria-label="Steps">
<ol class="steps" data-ubc-layout="side">
<li><a href="side.html">About you</a> <small>Done</small></li>
<li><a href="problems.html">Your courses</a> <strong>2 problems</strong></li>
<li><a href="side.html">Why you want to come</a> <small>Done</small></li>
<li aria-current="step">Health and safety</li>
<li>Money</li>
<li>Check and send</li>
</ol>
</nav>
<div>
<h1>Step 4 of 6: Health and safety</h1>
```

After the heading comes the form. Then close the two `div` elements.

- Write the list as `<ol class="steps">`, directly in a `<nav aria-label="Steps">`.
- Put the `nav` and then the page in `<div class="steps-page">`.
- Write that wrapper always, also for `line`. Then `line` and `side` change with one word.
- In a flex row of your own, give the wrapper `flex: 1`. Without it, `side` is narrow there.
- A step that a person can open is a link. A step that they cannot open has no link.
- Write `aria-current="step"` on the step of this page, with no link.
- Write any note in `<small>`, such as “Done”, “Optional” or a date.
- Write “Done” on each finished step. The dark line only says that a step has a link, or is before this one.
- Write a note that needs care in `<strong>`, such as “2 problems”.
- Say each state in words. Colour is never the only sign.
- Say “Step 2 of 3” and the name of the step in the heading and in the `<title>`.

### The HTML of sentence {#html-sentence}

Put the same `nav` in a `<details class="steps-fold">`, below the heading. It needs no wrapper.

```html
<h1>Step 4 of 6: Health and safety</h1>
<details class="steps-fold">
<summary>Next: <b>Money</b>. <strong>2 problems in step 2.</strong> <u>See all 6 steps</u></summary>
<nav aria-label="Steps">
<ol class="steps" data-ubc-layout="sentence">
<li><a href="side.html">About you</a> <small>Done</small></li>
<li><a href="problems.html">Your courses</a> <strong>2 problems</strong></li>
<li><a href="side.html">Why you want to come</a> <small>Done</small></li>
<li aria-current="step">Health and safety</li>
<li>Money</li>
<li>Check and send</li>
</ol>
</nav>
</details>
```

Your app writes the `<summary>`: the next step, and “See all 6 steps” in `<u>`.

When another step has a problem, name it in the summary, in `<strong>`. The list is closed, so nothing else shows it.

### The HTML of place {#html-place}

There is no `nav` and no wrapper. Each `li` has an `h2`, and the form is inside the current step.

```html
<ol class="steps" data-ubc-layout="place" role="list">
<li>
<h2>Your report</h2>
<p>How fast is the Nooksack glacier melting? With Sam Okafor.</p>
<a href="line.html" aria-label="Change your report">Change</a>
</li>
<li aria-current="step">
<h2>Step 2 of 3: Your files</h2>
<div>
<form method="post" action="check.html" enctype="multipart/form-data">
<label>Your report, as a PDF <input type="file" name="report" accept=".pdf" required></label>
<label>Your measurements, as a CSV file <input type="file" name="measurements" accept=".csv" required></label>
<button name="go" value="next">Next</button>
<button class="quiet" name="go" value="back" formnovalidate>Back</button>
</form>
</div>
</li>
<li>
<h2>Check and hand in</h2>
</li>
</ol>
```

- Write `role="list"` on the list. Without it, Safari does not tell a screen reader that it is a list.
- The `h1` names the whole task.
- A finished step has its `h2`, a short line about what was written, and a link “Change”.
- Give each “Change” link an `aria-label` that says what it changes.
- Write a problem as `<p><strong>2 problems</strong></p>`, in the place of the short line.
- The current step has `aria-current="step"`, and an `h2` such as “Step 2 of 3: Your files”.
- Put the form of the current step in a `div`. A step to come has its `h2` only.

## Settings {#settings}

Write these on the list. They are attributes in your HTML.

| Write | What it does |
|---|---|
| `data-ubc-layout="line"` | The other values are `side`, `sentence` and `place`. Without the attribute, you get `line`. |
| `data-ubc-names="all"` | All the names always show, also where only figures would show. |
| `data-ubc-figures="none"` | No figures. In a small space, the names then show. |

## Problems {#problems}

When an answer is wrong, send the same step again, and keep what the person wrote.

- Write the number of problems in `<strong>` in that step.
- Write it first in the `<title>` too, such as “2 problems, Step 2 of 6: Your courses”.
- Above the form, write a [ubc-message](ubc-message.md) with `kind="failed"`, and a link to each wrong field.
- Mark each wrong field with `aria-invalid="true"`. Write what is wrong in `<p class="ubc-error">`, and tie it to the field with `aria-describedby`.
- That class is for an ordinary `input`, `select` or `textarea`. [ubc-choice](ubc-choice.md) and [ubc-writing](ubc-writing.md) write their own words when an answer is missing. When only your server finds the mistake, say it in the ubc-message.
- In a band with your own colours, give that class a `color` that is easy to read there.

### A step with 2 problems

[Example: A step with 2 problems](examples/steps/problems.html)

problems.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>2 problems, Step 2 of 6: Your courses, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps">
          <li><a href="side.html">About you</a> <small>Done</small></li>
          <li aria-current="step">Your courses <strong>2 problems</strong></li>
          <li><a href="side.html">Why you want to come</a> <small>Done</small></li>
          <li><a href="six.html">Health and safety</a></li>
          <li>Money</li>
          <li>Check and send</li>
        </ol>
      </nav>
      <div>
        <h1>Step 2 of 6: Your courses</h1>
        <ubc-message kind="failed">
          <p>2 answers need a change: <a href="#biology">your biology course</a> and <a href="#grade">your grade in it</a>.</p>
        </ubc-message>
        <form method="post" action="six.html">
          <label for="biology">Your biology course</label>
          <input id="biology" name="biology" required aria-invalid="true" aria-describedby="biology-problem">
          <p id="biology-problem" class="ubc-error">Write the number of a course, such as BIOL 230.</p>
          <label for="grade">Your grade in it, in percent</label>
          <input id="grade" name="grade" value="A lot" required aria-invalid="true" aria-describedby="grade-problem">
          <p id="grade-problem" class="ubc-error">Write a number from 0 to 100.</p>
          <label>Other courses that help <input name="others" value="EOSC 210"></label>
          <button name="go" value="next">Next</button>
          <button class="quiet" name="go" value="back" formnovalidate>Back</button>
        </form>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

## The list of answers {#answers}

A list with the class `answers` shows what a person wrote, with a way to change each answer. It works alone, on any page.

```html
<dl class="answers">
<div>
<dt>Title</dt>
<dd>How fast is the Nooksack glacier melting?</dd>
<dd><a href="line.html" aria-label="Change title">Change</a></dd>
</div>
<div>
<dt>Who you worked with</dt>
<dd>Sam Okafor</dd>
<dd><a href="line.html" aria-label="Change who you worked with">Change</a></dd>
</div>
</dl>
```

- Write one `div` for each answer, with a `dt`, a `dd`, and a `dd` for the link.
- Give each link or button an `aria-label` that starts with “Change”, such as “Change title”. Without it, it looks like a part of the answer.
- Change can also be a `button`, or a `form` with one button. Write it alone in the last `dd`.
- One question can have more than one answer. Write a `dd` for each, before the one with Change.
- Write a problem with an answer in `<strong>`.
- Write `<br>` for each line break that a person wrote. Escape their words first, and then add it.
- Without Change, the list is only for reading.

### Check every answer, then hand in

[Example: Check every answer, then hand in](examples/steps/check.html)

check.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Step 3 of 3: Check and hand in, EOSC 340 field report</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="EOSC 340 field report" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps">
          <li><a href="line.html">Your report</a> <small>Done</small></li>
          <li><a href="line.html">Your files</a> <small>Done</small></li>
          <li aria-current="step">Check and hand in</li>
        </ol>
      </nav>
      <div>
        <h1>Step 3 of 3: Check and hand in</h1>
        <h2>Your report</h2>
        <dl class="answers">
          <div>
            <dt>Title</dt>
            <dd>How fast is the Nooksack glacier melting?</dd>
            <dd><a href="line.html" aria-label="Change title">Change</a></dd>
          </div>
          <div>
            <dt>Who you worked with</dt>
            <dd>Sam Okafor</dd>
            <dd><a href="line.html" aria-label="Change who you worked with">Change</a></dd>
          </div>
        </dl>
        <h2>Your files</h2>
        <dl class="answers">
          <div>
            <dt>Report</dt>
            <dd>report.pdf, 2.4 MB</dd>
            <dd><a href="line.html" aria-label="Change report">Change</a></dd>
          </div>
          <div>
            <dt>Measurements</dt>
            <dd>measurements.csv, 88 KB</dd>
            <dd><a href="line.html" aria-label="Change measurements">Change</a></dd>
          </div>
        </dl>
        <form method="post" action="sent.html">
          <p>After you hand it in, you can change it until Friday at 17:00.</p>
          <button name="go" value="next">Hand in</button>
          <button class="quiet" name="go" value="back" formnovalidate>Back</button>
        </form>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

### One page, checked before it is sent

[Example: One page, checked before it is sent](examples/steps/booking.html)

booking.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Check your booking, office hours for EOSC 340</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="EOSC 340 office hours" person="Ada Lee" sign-out="#signed-out">
    <h1>Check your booking</h1>
    <p>You meet with Dr. Maya Chen for 20 minutes. The time is not yours until you book it.</p>
    <dl class="answers">
      <div>
        <dt>Day and time</dt>
        <dd>Thursday, January 14, from 14:30 to 14:50</dd>
        <dd><a href="booking.html" aria-label="Change day and time">Change</a></dd>
      </div>
      <div>
        <dt>Place</dt>
        <dd>Earth Sciences Building, room 4021</dd>
        <dd><a href="booking.html" aria-label="Change place">Change</a></dd>
      </div>
      <div>
        <dt>What you want to talk about</dt>
        <dd>How to show the error in my glacier measurements.<br>
          Whether EOSC 372 is a good course to take next.</dd>
        <dd><a href="booking.html" aria-label="Change what you want to talk about">Change</a></dd>
      </div>
      <div>
        <dt>Phone number</dt>
        <dd>No answer</dd>
        <dd><a href="booking.html" aria-label="Change phone number">Change</a></dd>
      </div>
    </dl>
    <form method="post" action="sent.html">
      <p>You can cancel until the day before the meeting.</p>
      <button>Book this time</button>
    </form>
  </ubc-app>
</body>
</html>
```

## Something already sent {#sent}

Steps can show how far an application or a hand-in has come. Put a date or a few words in `<small>`.

These steps have no links, because there is nothing to open. In a small space, all the names and dates show.

### Where an application is now

[Example: Where an application is now](examples/steps/sent.html)

sent.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your application is being read, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps" data-ubc-layout="side">
          <li>Sent <small>January 14</small></li>
          <li aria-current="step">Being read <small>Two people read it</small></li>
          <li>Interview <small>January 28 to 30</small></li>
          <li>Decision <small>By February 5</small></li>
        </ol>
      </nav>
      <div>
        <h1>Your application is being read</h1>
        <p>We received your application on January 14 at 10:32. If we want to talk with you, we write to you by January 26.</p>
        <h2>What you sent</h2>
        <dl class="answers">
          <div>
            <dt>Name</dt>
            <dd>Ada Lee</dd>
          </div>
          <div>
            <dt>Courses</dt>
            <dd>BIOL 230 and EOSC 210</dd>
          </div>
          <div>
            <dt>Emergency contact</dt>
            <dd>Grace Lee, 604 555 0142</dd>
          </div>
        </dl>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

### The same, in a small space

[Example: The same, in a small space](examples/steps/sent.html)

sent.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your application is being read, Bamfield field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Bamfield field school" person="Ada Lee" sign-out="#signed-out">
    <div class="steps-page">
      <nav aria-label="Steps">
        <ol class="steps" data-ubc-layout="side">
          <li>Sent <small>January 14</small></li>
          <li aria-current="step">Being read <small>Two people read it</small></li>
          <li>Interview <small>January 28 to 30</small></li>
          <li>Decision <small>By February 5</small></li>
        </ol>
      </nav>
      <div>
        <h1>Your application is being read</h1>
        <p>We received your application on January 14 at 10:32. If we want to talk with you, we write to you by January 26.</p>
        <h2>What you sent</h2>
        <dl class="answers">
          <div>
            <dt>Name</dt>
            <dd>Ada Lee</dd>
          </div>
          <div>
            <dt>Courses</dt>
            <dd>BIOL 230 and EOSC 210</dd>
          </div>
          <div>
            <dt>Emergency contact</dt>
            <dd>Grace Lee, 604 555 0142</dd>
          </div>
        </dl>
      </div>
    </div>
  </ubc-app>
</body>
</html>
```

## What your app does {#app}

The list only shows the steps. Your app does everything else:

- It saves what a person writes, at each step.
- It decides the order of the steps.
- It decides who may open which step, and so which steps are links.
- It writes each date and note in words.

Make “Back” a submit button with `formnovalidate`, after “Next”. The browser then sends the form, also when a field is empty.

```html
<button name="go" value="next">Next</button>
<button class="quiet" name="go" value="back" formnovalidate>Back</button>
```

Your server saves what it gets before it shows the step before. Then going back loses nothing.

A browser cannot put a file back into its field. Keep the file on the server, say its name, and do not require it again.

- Show every answer at the last step, before it is sent.
- Check everything again on the server when it arrives. A person can change what a page sends.
- Use at most seven steps. When you have more, join some.
- For `place`, use three to five steps.

## Change the look {#look}

Set a named value in your own stylesheet. [The look](look.md) tells how.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-steps-line` | The line of each other step. | `var(--ubc-color-line)` |
| `--ubc-steps-done-line` | The line of a step with a link, and of each step before the current one. The layouts "sentence" and "place" do not use it. | `var(--ubc-color-text)` |
| `--ubc-steps-current-line` | The line of the current step. | `var(--ubc-color-text)` |
| `--ubc-steps-line-width` | The thickness of the line of a step. The layouts "sentence" and "place" use half of it. Write the unit. | `2px` |
| `--ubc-steps-current-line-width` | The thickness of the line of the current step. Keep it thicker than the others, because colour alone is not a sign. Write the unit. | `6px` |
| `--ubc-steps-side-width` | The width of the column of steps in the layout "side". | `15rem` |
| `--ubc-steps-side-gap` | The space between that column and the page. | `var(--ubc-space-6)` |

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-answers-line` | The line between two answers of a list with the class "answers", and above and below the list. | `var(--ubc-color-line)` |
| `--ubc-answers-question-width` | The width of the questions, when the list has room for them beside the answers. | `12rem` |

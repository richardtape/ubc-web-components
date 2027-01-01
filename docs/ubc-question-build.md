# Question: build with it `ubc-question`

## The smallest example {#smallest}

### Put in order

[Example: Put in order](examples/question/order.html)

order.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Put in order, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <form method="post" action="marked.html">
      <ubc-question kind="order" required>
        <fieldset>
          <legend><h1>Water leaves the sea and comes back to it. Put the steps in order.</h1> <small>Start at the sea.</small></legend>
          <ol>
            <li><label for="condensation">Condensation</label>
              <select id="condensation" name="condensation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
            <li><label for="runoff">Runoff</label>
              <select id="runoff" name="runoff"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
            <li><label for="evaporation">Evaporation</label>
              <select id="evaporation" name="evaporation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
            <li><label for="precipitation">Precipitation</label>
              <select id="precipitation" name="precipitation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
          </ol>
        </fieldset>
      </ubc-question>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

Write `kind` on the element. It has no default. Inside, write a `<fieldset>` with the question in its `<legend>`, and then the fields.

- Begin each `<select>` with `<option value="">Choose</option>`. Without it, the first answer is already chosen.
- Give a field with no label an `aria-label`, such as “Blank 1 of 2”.
- Give each field its own `name`. The form posts the fields under these names.
- You write the form and the button. With no script, each kind is an ordinary form and posts the same fields.
- A script can change the HTML inside at any time. The look then changes too, and the person keeps their place.

### The four kinds {#kinds}

Each kind has its own HTML after the legend.

| Kind | The HTML after the legend | What the form posts |
|---|---|---|
| `order` | An `<ol>`. Each line has a `<label>` and a `<select>` with the places 1, 2 and so on. | The place of each line |
| `match` | A `<ul>`. Each line has a `<label>` and a `<select>` with all the partners. | The partner of each line |
| `blank` | A `<p>`. Each blank is a `<select>` to choose, or an `<input>` to type. | Each blank |
| `number` | A `<p>` with an `<input>`, and its unit. | The number as the person typed it, and the unit when it has a field |

### Match, with one partner left over

[Example: Match, with one partner left over](examples/question/match.html)

[match.html](code/question/match.html.txt): the whole file, 2,308 characters.

### Fill the blanks

[Example: Fill the blanks](examples/question/blank.html)

blank.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fill the blank, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <form method="post" action="marked.html">
      <ubc-question kind="blank" required>
        <fieldset>
          <legend><h1>Complete the sentence.</h1></legend>
          <p>When the price of coffee rises and nothing else changes, people usually buy
            <select name="coffee" aria-label="Blank 1 of 2"><option value="">Choose</option><option>the same amount of</option><option>less</option><option>more</option></select>
            coffee, and the demand for tea, a substitute, usually
            <select name="tea" aria-label="Blank 2 of 2"><option value="">Choose</option><option>falls</option><option>stays the same</option><option>rises</option></select>.</p>
        </fieldset>
      </ubc-question>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

### A number, with a unit that the page gives

[Example: A number, with a unit that the page gives](examples/question/number.html)

number.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A number with its unit, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <form method="post" action="marked.html">
      <ubc-question kind="number" required>
        <fieldset>
          <legend><h1>A stone falls from rest for 2.0 s. How fast does it move then?</h1> <small>Use <math><mi>g</mi><mo>=</mo><mn>9.8</mn><mspace width=".2em"/><msup><mtext>m/s</mtext><mn>2</mn></msup></math>, and ignore the air.</small></legend>
          <p><input name="speed" aria-label="Speed, in m/s" inputmode="decimal"> m/s</p>
        </fieldset>
      </ubc-question>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

## Layouts {#layouts}

<a id="looks"></a>

Write `layout` on the element. The HTML inside stays the same, so you can change your mind with one word.

- `layout="turns"`: one small question after another. This is the default. Use it on phones, on a projector, and for short choices.
- `layout="lines"`: a form with everything in sight. Use it for exams, long texts, and many questions on a page.
- `layout="pieces"`: a person presses a piece, and it goes to the next empty place. Use it for short words, formulas and pictures.

Each layout takes all four kinds, so a quiz can have one layout for all. Two pairs look the same as another one:

### Which pairs look the same {#pairs}

| Kind | `turns` | `lines` | `pieces` |
|---|---|---|---|
| `order`, `match` | Its own look | Its own look | Its own look |
| `blank`, to choose | Choices below the sentence, one blank at a time | A list in the sentence | A row of words for each blank |
| `blank`, to type | One large field below the sentence | A field in the sentence | **The same as `lines`** |
| `number` | A large field, and the units as choices | A field with its unit beside it | **The same as `turns`** |

When one blank of a sentence is an `<input>`, `pieces` shows the whole sentence as `lines`.

No layout needs a drag. In `lines`, a mouse or a finger can also drag a line by its number. In `pieces`, only a mouse can drag, because a finger scrolls there.

### The look lines, with all four kinds

[Example: The look lines, with all four kinds](examples/question/lines.html)

[lines.html](code/question/lines.html.txt): the whole file, 4,804 characters.

### The look pieces, with all four kinds

[Example: The look pieces, with all four kinds](examples/question/pieces.html)

[pieces.html](code/question/pieces.html.txt): the whole file, 4,784 characters.

### Long texts, in the look turns

[Example: Long texts, in the look turns](examples/question/long.html)

[long.html](code/question/long.html.txt): the whole file, 4,978 characters.

### On a projector {#projector}

On a [ubc-stage](ubc-stage.md), the question stands in the title. So the fieldset has no legend, and `aria-labelledby` names the title.

### The look turns on a projector

[Example: The look turns on a projector](examples/question/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Put in order, projector, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title" id="ask">Water leaves the sea and comes back to it. Put the steps in order.</h1>
    <p slot="title">Start at the sea.</p>

    <ubc-question kind="order">
      <fieldset aria-labelledby="ask">
        <ol>
          <li><label for="condensation">Condensation</label>
            <select id="condensation" name="condensation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
          <li><label for="runoff">Runoff</label>
            <select id="runoff" name="runoff"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
          <li><label for="evaporation">Evaporation</label>
            <select id="evaporation" name="evaporation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
          <li><label for="precipitation">Precipitation</label>
            <select id="precipitation" name="precipitation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
        </ol>
      </fieldset>
    </ubc-question>
  </ubc-stage>
</body>
</html>
```

## Data and events {#data}

The answer is in the fields, and the form posts them under their names. [The four kinds](#kinds) says what each kind posts.

The element has one event, `ubc-refit`. It comes when the question needs more or less space than before, and `ubc-stage` uses it.

### What is required {#settings}

Write `required` on the element when the form needs a whole answer. The element does not say this to the person. So say it before the first question, such as “Answer all four questions.”

- When a part is missing, the form does not go. The page says how many parts are left, and the focus goes to the first one.
- Without `required`, half an answer can go. Only half an order stops the form, because it says nothing.
- In `lines`, the first order on the page is not an answer yet. The person moves a line, or ticks “This order is my answer”.

### A partner for more than one line {#shared}

In a match, each partner fits one line, and partners can be left over. The same partner for two lines stops the form.

Write `shared` when two lines can have the same partner. Say in the question that a partner can be used more than once. The match in “Long texts” above has it.

### The unit of a number {#unit}

- **Given:** write it as words after the `<input>`. Put it in the `aria-label` too, such as “Speed, in m/s”.
- **Chosen:** write a `<select>` with the units, after the number.
- **Typed:** write a second `<input>`. Then your server decides which spellings are right.

Write `inputmode="decimal"` on the number, and a phone shows its keys for numbers. These keys have no `e` and no `×`. So leave it out for very large and very small numbers.

### How a number is read {#number}

The form posts what the person typed. The page changes nothing in it. For `3e8`, the page also shows how it reads that: 3 × 10⁸.

| Typed | Read as |
|---|---|
| `0.5`, `0,5`, `,5` | 0.5 |
| `3,14` | 3.14 |
| `0,125` | 0.125 |
| `1.000` | 1, because a point alone is always a decimal point |
| `1 000`, `1,234.5`, `1.234,5` | 1000, 1234.5, 1234.5 |
| `3e8`, `3 x 10^8`, `3·10⁸` | 300000000 |
| `12,500`, `1,000`, `1,602 × 10⁻¹⁹` | Unclear, so the form stops |
| `1/2`, `5 km`, `five` | Not a number, so the form stops |

`12,500` is 12500 in English and 12.5 in French. The page does not guess. It asks: “Do you mean 12500 or 12.5? Write it without a comma.”

Your server uses the same function, so both always agree: `import { readNumber } from 'ubc-web-components'`.

- `readNumber('3e8')` gives `{ number: 300000000 }`.
- `readNumber('12,500')` gives `{ problem: 'unclear' }`.
- `readNumber('five')` gives `{ problem: 'not a number' }`.

Read the number again on the server, because a post can come without the script. Your server also decides how near is right. For a fraction or a word, use a `blank`: the page does not read it as a number.

### Formulas and pictures {#formulas}

A button, an error and a screen reader need a name in words. So a formula or a picture gets one from you.

- **A line:** write `data-name` on its `<li>`, such as `data-name="Graph A"`.
- **A partner:** a list of the browser shows only words. So write the name in the `<option>`, and the drawing in a list with `data-partners`.
- `data-value` on a drawing is the `value` of its option. It is not the place in the list, so you can shuffle both.
- No name may tell the answer. “Graph A” is good, and “The wave” beside “y = sin x” is not.

A line, and the drawings of the partners:

```html
<li data-name="n squared"><label for="square"><math><msup><mi>n</mi><mn>2</mn></msup></math></label>
<select id="square" name="square" aria-label="n squared"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>

<ul data-partners>
<li data-value="square"><math><mi>y</mi><mo>=</mo><msup><mi>x</mi><mn>2</mn></msup></math></li>
<li data-value="sine"><math><mi>y</mi><mo>=</mo><mi>sin</mi><mspace width=".17em"/><mi>x</mi></math></li>
<li data-value="reciprocal"><math><mi>y</mi><mo>=</mo><mfrac><mn>1</mn><mi>x</mi></mfrac></math></li>
<li data-value="exponential"><math><mi>y</mi><mo>=</mo><msup><mi>e</mi><mi>x</mi></msup></math></li>
</ul>
```

### Formulas, graphs, blanks to type and a typed unit

[Example: Formulas, graphs, blanks to type and a typed unit](examples/question/formulas.html)

[formulas.html](code/question/formulas.html.txt): the whole file, 8,978 characters.

### Answers after a reload {#keep}

A browser can bring typed answers back after a reload. With `autocomplete="off"` on a field, it forgets them. So write that only where students share a computer.

## What your server does {#server}

It shuffles the lines and the partners. It checks that the page offered each value. Then it marks the answer, and only then it sends the marks. [A quiz and its server](question-server.md) has a whole one to copy.

The fields are ordinary fields, so two lines can have one place in a post. The server checks that too.

### The right answer is never in a page that asks {#secret}

**A student can read the source of a page.** So the right answer stays on your server until the person can no longer answer.

- Do not write it in an `id`, a `name`, a `value`, a comment or a script. A line with the name `step-1` tells its place.
- Shuffle the lines and the partners on the server.
- Shuffle fairly. Each order must be possible, also the right one. If the page never shows the right order, it tells that the order in it is wrong.

If a mark, an answer or an explanation comes in an open question, the element closes that question. It empties those parts, and warns in the console.

That is a help for you, and no protection. Until the script runs, a student can read the answer, and it stays in the source. Only your server can prevent that.

### After the answer: a marked question {#marked}

The server sends the question again, with `<fieldset disabled>`, the answer of the person, and the marks. These are the start of a marked order, and one line of it:

```html
<fieldset disabled>
<legend><h2>Water leaves the sea and comes back to it. Put the steps in order.</h2> <small>Start at the sea.</small></legend>
<p data-mark="partly">Partly right. 2 of 4 lines are right.</p>
<ol>

<li><label for="runoff">Runoff</label>
<select id="runoff" name="runoff"><option value="">Place</option><option>1</option><option>2</option><option selected>3</option><option>4</option></select>
<small data-mark="wrong">Not right.</small>
<small data-answer="4">Its place is 4.</small></li>
```

- `data-mark` is `right`, `partly` or `wrong`. Write one after the legend for the whole question, and one after each field.
- A number with a field for its unit has two marks. So a person sees that the number is right and the unit is not.
- `data-answer` has the right answer in words, after the mark. In an order and a match, its value is the right `value`.
- Without `data-answer`, the page shows only the marks.
- `data-explains="question"` on a `<div>` at the end of the fieldset says why.
- You write all these words, so they can be in any language.

### Four marked questions

[Example: Four marked questions](examples/question/marked.html)

[marked.html](code/question/marked.html.txt): the whole file, 6,280 characters.

### An exam: sent, with no result yet {#exam}

Write `<fieldset disabled>` with no marks and no answers. The person sees what they sent, and nothing else. Send the marks when the exam is over for everyone.

### An exam after it is sent

[Example: An exam after it is sent](examples/question/exam.html)

[exam.html](code/question/exam.html.txt): the whole file, 4,718 characters.

### When an exam ends in an open page {#open-page}

Do these things in this order:

1. Send the answers. `form.submit()` asks for no check, so it also takes half an answer.
2. Disable the fieldset: `fieldset.disabled = true`. A form does not post a disabled field, so this comes after the sending.
3. Write the marks, when your server gives them.

If the marks come before `disabled`, the question is still open. Then the element empties them.

## When things go wrong {#wrong}

- **A part of the answer is missing.** With `required`, the form does not go. [What is required](#settings) says what the person sees.
- **Two lines of a match have the same partner.** The form stops. [A partner for more than one line](#shared) says how to allow it.
- **A number is unclear, or is not a number.** The form stops. [How a number is read](#number) has each case.
- **A mark, an answer or an explanation comes in an open question.** The element closes that question, empties those parts, and warns in the console. [That is no protection.](#secret)
- **The `kind` or the `layout` is unknown.** The console warns, and the form still works.
- **A line with a picture has no name.** The console warns. [Formulas and pictures](#formulas) says how to name it.
- **The script does not load.** The form still posts. [Without the script](#no-script) says more.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

<a id="tested"></a>

The program tests the four kinds in the three layouts. It uses the keyboard, a mouse, and the window of a phone, a laptop and a projector. It runs the axe checker on the examples.

- A keyboard alone answers each kind in each look, and the focus is always in sight.
- No layout needs a drag.
- When a line moves, the element says its new place once, such as “Condensation, now 2 of 4”.
- Each button has a name in words, also for a formula and a picture.
- When a part is missing, the focus goes to the first part with no answer.
- Marks and right answers show beside each part, in words. A marked blank also has the shape of its mark.
- A result that comes later is said once, or gets the focus.
- In `lines`, the element says how it reads a number once, after the person stops.
- Each thing to press is 44 px high. At 320 px, and with text of 200%, nothing is cut.
- When a person asks for less motion, nothing slides.

Nobody has tried this element on a real phone or in a classroom.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The fieldset and its fields are ordinary HTML. So a person can answer each kind, and the form posts, when the script does not load.

- The post has the same fields as with the script.
- The page then reads no number. So [read the number again](#number) on your server.
- Nothing then closes an open question that has a mark. [Only your server can keep the answer away.](#secret)
- Nothing is cut at 320 px, or with text of 200%.
- Where scripts are off, a question leaves no empty room.

### When the script comes {#moves}

Before the script comes, the page shows an ordinary form. What stands above the question does not move. What is below it moves once. In most of our examples, that is less than 40 px. With long lines it goes down by up to 75 px on a phone and 155 px on a laptop. Below a question with pictures, it can go up by 250 px. On a projector, the title can move too.

## Limits {#limits}

- It gives no points and marks nothing. Your server does that.
- For a time limit, add a [ubc-timer](ubc-timer.md). This element has no clock.
- The page does not read a fraction or a word as a number. Use a `blank` for those.
- In `pieces`, only a mouse can drag, because a finger scrolls there.
- The element closes an open question that has a mark. That is a help for you, and no protection.
- The words that the element adds are in English, and your own words can be in any language.

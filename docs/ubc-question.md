# Question `ubc-question`

More than a choice: put in order, match, fill the blank, or write a number with its unit. It has three looks, and your server marks the answer.

## When to take it, and when not

- Take it when a person puts lines in order, matches them, fills a blank or writes a number.
- When a person picks from answers that you wrote, use [ubc-choice](ubc-choice.md).
- For an answer in sentences, use [ubc-writing](ubc-writing.md).
- For a time limit, add a [ubc-timer](ubc-timer.md). This element has no clock.
- It gives no points and marks nothing. Your server does that.

## The four kinds

Write `kind` on the element. It has no default. Inside, write a `<fieldset>` with the question in its `<legend>`, and then the fields.

| Kind | The HTML after the legend | What the form posts |
|---|---|---|
| `order` | An `<ol>`. Each line has a `<label>` and a `<select>` with the places 1, 2 and so on. | The place of each line |
| `match` | A `<ul>`. Each line has a `<label>` and a `<select>` with all the partners. | The partner of each line |
| `blank` | A `<p>`. Each blank is a `<select>` to choose, or an `<input>` to type. | Each blank |
| `number` | A `<p>` with an `<input>`, and its unit. | The number as the person typed it, and the unit when it has a field |

- Begin each `<select>` with `<option value="">Choose</option>`. Without it, the first answer is already chosen.
- Give a field with no label an `aria-label`, such as “Blank 1 of 2”.
- Give each field its own `name`. The form posts the fields under these names.
- You write the form and the button. With no script, each kind is an ordinary form and posts the same fields.
- A script can change the HTML inside at any time. The look then changes too, and the person keeps their place.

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

### Match, with one partner left over

[Example: Match, with one partner left over](examples/question/match.html)

match.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Match, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <form method="post" action="marked.html">
      <ubc-question kind="match" required>
        <fieldset>
          <legend><h1>Match each part of a cell to its main job.</h1> <small>One job is left over.</small></legend>
          <ul>
            <li><label for="ribosome">Ribosome</label>
              <select id="ribosome" name="ribosome"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="nucleus">Nucleus</label>
              <select id="nucleus" name="nucleus"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="chloroplast">Chloroplast</label>
              <select id="chloroplast" name="chloroplast"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="mitochondrion">Mitochondrion</label>
              <select id="mitochondrion" name="mitochondrion"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
          </ul>
        </fieldset>
      </ubc-question>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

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

## Choose a look

Write `layout` on the element. The HTML inside stays the same, so you can change your mind with one word.

- `layout="turns"`: one small question after another. This is the default. Use it on phones, on a projector, and for short choices.
- `layout="lines"`: a form with everything in sight. Use it for exams, long texts, and many questions on a page.
- `layout="pieces"`: a person presses a piece, and it goes to the next empty place. Use it for short words, formulas and pictures.

Each look takes all four kinds, so a quiz can have one look for all. Two pairs look the same as another one:

### Which pairs look the same

| Kind | `turns` | `lines` | `pieces` |
|---|---|---|---|
| `order`, `match` | Its own look | Its own look | Its own look |
| `blank`, to choose | Choices below the sentence, one blank at a time | A list in the sentence | A row of words for each blank |
| `blank`, to type | One large field below the sentence | A field in the sentence | **The same as `lines`** |
| `number` | A large field, and the units as choices | A field with its unit beside it | **The same as `turns`** |

When one blank of a sentence is an `<input>`, `pieces` shows the whole sentence as `lines`.

No look needs a drag. In `lines`, a mouse or a finger can also drag a line by its number. In `pieces`, only a mouse can drag, because a finger scrolls there.

### The look lines, with all four kinds

[Example: The look lines, with all four kinds](examples/question/lines.html)

lines.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Everything in sight, Exam</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Exam">
    <h1>Midterm exam</h1>
    <p>Answer all four questions. You can change each answer until you send them.</p>
    <form method="post" action="exam.html">
      <ubc-question kind="order" layout="lines" required>
        <fieldset>
          <legend><h2>Water leaves the sea and comes back to it. Put the steps in order.</h2> <small>Start at the sea.</small></legend>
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
      <ubc-question kind="match" layout="lines" required>
        <fieldset>
          <legend><h2>Match each part of a cell to its main job.</h2> <small>One job is left over.</small></legend>
          <ul>
            <li><label for="ribosome">Ribosome</label>
              <select id="ribosome" name="ribosome"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="nucleus">Nucleus</label>
              <select id="nucleus" name="nucleus"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="chloroplast">Chloroplast</label>
              <select id="chloroplast" name="chloroplast"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="mitochondrion">Mitochondrion</label>
              <select id="mitochondrion" name="mitochondrion"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
          </ul>
        </fieldset>
      </ubc-question>
      <ubc-question kind="blank" layout="lines" required>
        <fieldset>
          <legend><h2>Complete the sentence.</h2></legend>
          <p>When the price of coffee rises and nothing else changes, people usually buy
            <select name="coffee" aria-label="Blank 1 of 2"><option value="">Choose</option><option>the same amount of</option><option>less</option><option>more</option></select>
            coffee, and the demand for tea, a substitute, usually
            <select name="tea" aria-label="Blank 2 of 2"><option value="">Choose</option><option>falls</option><option>stays the same</option><option>rises</option></select>.</p>
        </fieldset>
      </ubc-question>
      <ubc-question kind="number" layout="lines" required>
        <fieldset>
          <legend><h2>A stone falls from rest for 2.0 s. How fast does it move then?</h2> <small>Use <math><mi>g</mi><mo>=</mo><mn>9.8</mn><mspace width=".2em"/><msup><mtext>m/s</mtext><mn>2</mn></msup></math>, and ignore the air.</small></legend>
          <p><input name="speed" aria-label="Speed, in m/s" inputmode="decimal"> m/s</p>
        </fieldset>
      </ubc-question>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

### The look pieces, with all four kinds

[Example: The look pieces, with all four kinds](examples/question/pieces.html)

pieces.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Pieces to press, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <h1>Four short questions</h1>
    <p>Answer all four questions.</p>
    <form method="post" action="marked.html">
      <ubc-question kind="order" layout="pieces" required>
        <fieldset>
          <legend><h2>Water leaves the sea and comes back to it. Put the steps in order.</h2> <small>Start at the sea.</small></legend>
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
      <ubc-question kind="match" layout="pieces" required>
        <fieldset>
          <legend><h2>Match each part of a cell to its main job.</h2> <small>One job is left over.</small></legend>
          <ul>
            <li><label for="ribosome">Ribosome</label>
              <select id="ribosome" name="ribosome"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="nucleus">Nucleus</label>
              <select id="nucleus" name="nucleus"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="chloroplast">Chloroplast</label>
              <select id="chloroplast" name="chloroplast"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
            <li><label for="mitochondrion">Mitochondrion</label>
              <select id="mitochondrion" name="mitochondrion"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
          </ul>
        </fieldset>
      </ubc-question>
      <ubc-question kind="blank" layout="pieces" required>
        <fieldset>
          <legend><h2>Complete the sentence.</h2></legend>
          <p>When the price of coffee rises and nothing else changes, people usually buy
            <select name="coffee" aria-label="Blank 1 of 2"><option value="">Choose</option><option>the same amount of</option><option>less</option><option>more</option></select>
            coffee, and the demand for tea, a substitute, usually
            <select name="tea" aria-label="Blank 2 of 2"><option value="">Choose</option><option>falls</option><option>stays the same</option><option>rises</option></select>.</p>
        </fieldset>
      </ubc-question>
      <ubc-question kind="number" layout="pieces" required>
        <fieldset>
          <legend><h2>A stone falls from rest for 2.0 s. How fast does it move then?</h2> <small>Use <math><mi>g</mi><mo>=</mo><mn>9.8</mn><mspace width=".2em"/><msup><mtext>m/s</mtext><mn>2</mn></msup></math>, and ignore the air.</small></legend>
          <p><input name="speed" aria-label="Speed, in m/s" inputmode="decimal"> m/s</p>
        </fieldset>
      </ubc-question>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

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

### Long texts, in the look turns

[Example: Long texts, in the look turns](examples/question/long.html)

long.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Long lines and a long text, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <h1>Read with care</h1>
    <p>Answer all three questions.</p>
    <form method="post" action="marked.html">
      <ubc-question kind="order" required>
        <fieldset>
          <legend><h2>Put these events in order.</h2> <small>Start with the earliest.</small></legend>
          <ol>
            <li><label for="homes">The federal government forces Japanese Canadians to leave their homes on the coast of British Columbia</label>
              <select id="homes" name="homes"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li><label for="rights">The Constitution Act recognizes and affirms existing Aboriginal and treaty rights</label>
              <select id="rights" name="rights"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li><label for="railway">British Columbia joins Confederation, with the promise of a railway to the rest of Canada</label>
              <select id="railway" name="railway"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li><label for="vote">First Nations people with status can vote in federal elections and keep that status</label>
              <select id="vote" name="vote"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li><label for="immigration">The Chinese Immigration Act stops almost all immigration from China</label>
              <select id="immigration" name="immigration"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
          </ol>
        </fieldset>
      </ubc-question>
      <ubc-question kind="match" shared required>
        <fieldset>
          <legend><h2>Which theory fits each statement best?</h2> <small>You can use a theory more than once.</small></legend>
          <ul>
            <li><label for="rule">Act only on a rule that you could want everyone to follow.</label>
              <select id="rule" name="rule"><option value="">Choose</option><option value="virtue">Virtue ethics</option><option value="kantian">Kantian ethics</option><option value="utilitarianism">Utilitarianism</option></select></li>
            <li><label for="happiness">The right act is the one that brings the most happiness to the most people.</label>
              <select id="happiness" name="happiness"><option value="">Choose</option><option value="virtue">Virtue ethics</option><option value="kantian">Kantian ethics</option><option value="utilitarianism">Utilitarianism</option></select></li>
            <li><label for="lie">It is wrong to lie, even when a lie would help more people than the truth.</label>
              <select id="lie" name="lie"><option value="">Choose</option><option value="virtue">Virtue ethics</option><option value="kantian">Kantian ethics</option><option value="utilitarianism">Utilitarianism</option></select></li>
            <li><label for="character">Ask what a person of good character would do here.</label>
              <select id="character" name="character"><option value="">Choose</option><option value="virtue">Virtue ethics</option><option value="kantian">Kantian ethics</option><option value="utilitarianism">Utilitarianism</option></select></li>
          </ul>
        </fieldset>
      </ubc-question>
      <ubc-question kind="blank" required>
        <fieldset>
          <legend><h2>Complete the report.</h2></legend>
          <p>We compared the sleep of 40 students before and after the exams. The test gave a p-value of 0.03, so at the 5% level we
            <select name="decision" aria-label="Blank 1 of 3"><option value="">Choose</option><option>do not reject</option><option>accept</option><option>reject</option></select>
            the null hypothesis. This p-value is the probability of a difference at least this large when the null hypothesis is
            <select name="when" aria-label="Blank 2 of 3"><option value="">Choose</option><option>true</option><option>false</option></select>.
            It <select name="meaning" aria-label="Blank 3 of 3"><option value="">Choose</option><option>is</option><option>is not</option></select>
            the probability that the null hypothesis is true.</p>
        </fieldset>
      </ubc-question>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

On a [ubc-stage](ubc-stage.md), the question stands in the title. So the fieldset has no legend, and `aria-labelledby` names the title.

## What is required

Write `required` on the element when the form needs a whole answer. The element does not say this to the person. So say it before the first question, such as “Answer all four questions.”

- When a part is missing, the form does not go. The page says how many parts are left, and the focus goes to the first one.
- Without `required`, half an answer can go. Only half an order stops the form, because it says nothing.
- In `lines`, the first order on the page is not an answer yet. The person moves a line, or ticks “This order is my answer”.

### A partner for more than one line

In a match, each partner fits one line, and partners can be left over. The same partner for two lines stops the form.

Write `shared` when two lines can have the same partner. Say in the question that a partner can be used more than once. The match in “Long texts” above has it.

### The unit of a number

- **Given:** write it as words after the `<input>`. Put it in the `aria-label` too, such as “Speed, in m/s”.
- **Chosen:** write a `<select>` with the units, after the number.
- **Typed:** write a second `<input>`. Then your server decides which spellings are right.

Write `inputmode="decimal"` on the number, and a phone shows its keys for numbers. These keys have no `e` and no `×`. So leave it out for very large and very small numbers.

## Formulas and pictures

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

formulas.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Formulas and pictures, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <h1>Formulas and graphs</h1>
    <p>Answer all four questions.</p>
    <form method="post" action="marked.html">
      <ubc-question kind="order" required>
        <fieldset>
          <legend><h2>For very large <math><mi>n</mi></math>, which of these grows slowest? Put them in order.</h2> <small>Start with the slowest.</small></legend>
          <ol>
            <li data-name="n squared"><label for="square"><math><msup><mi>n</mi><mn>2</mn></msup></math></label>
              <select id="square" name="square" aria-label="n squared"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li data-name="log n"><label for="log"><math><mi>log</mi><mspace width=".17em"/><mi>n</mi></math></label>
              <select id="log" name="log" aria-label="log n"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li data-name="2 to the n"><label for="power"><math><msup><mn>2</mn><mi>n</mi></msup></math></label>
              <select id="power" name="power" aria-label="2 to the n"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li data-name="n"><label for="same"><math><mi>n</mi></math></label>
              <select id="same" name="same" aria-label="n"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
            <li data-name="n log n"><label for="product"><math><mi>n</mi><mspace width=".2em"/><mi>log</mi><mspace width=".17em"/><mi>n</mi></math></label>
              <select id="product" name="product" aria-label="n log n"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></li>
          </ol>
        </fieldset>
      </ubc-question>
      <ubc-question kind="match" required>
        <fieldset>
          <legend><h2>Match each graph to its function.</h2></legend>
          <ul>
            <li data-name="Graph A"><label for="graph-a"><svg viewBox="-50 -50 100 100" role="img" aria-label="Two separate curves, one top right and one bottom left" width="96" height="96"><path d="M-46 0H46M0-46V46" stroke="currentColor" opacity=".55" stroke-width="1.5"/><path d="M-44 2.3L-43 2.3L-42 2.4L-41 2.4L-40 2.5L-39 2.6L-38 2.6L-37 2.7L-36 2.8L-35 2.9L-34 2.9L-33 3L-32 3.1L-31 3.2L-30 3.3L-29 3.4L-28 3.6L-27 3.7L-26 3.8L-25 4L-24 4.2L-23 4.3L-22 4.5L-21 4.8L-20 5L-19 5.3L-18 5.6L-17 5.9L-16 6.3L-15 6.7L-14 7.1L-13 7.7L-12 8.3L-11 9.1L-10 10L-9 11.1L-8 12.5L-7 14.3L-6 16.7L-5 20L-4 25L-3 33.3L-2 50M2 -50L3 -33.3L4 -25L5 -20L6 -16.7L7 -14.3L8 -12.5L9 -11.1L10 -10L11 -9.1L12 -8.3L13 -7.7L14 -7.1L15 -6.7L16 -6.2L17 -5.9L18 -5.6L19 -5.3L20 -5L21 -4.8L22 -4.5L23 -4.3L24 -4.2L25 -4L26 -3.8L27 -3.7L28 -3.6L29 -3.4L30 -3.3L31 -3.2L32 -3.1L33 -3L34 -2.9L35 -2.9L36 -2.8L37 -2.7L38 -2.6L39 -2.6L40 -2.5L41 -2.4L42 -2.4L43 -2.3L44 -2.3" fill="none" stroke="currentColor" stroke-width="3.5"/></svg></label>
              <select id="graph-a" name="graph-a"><option value="">Choose</option><option value="square">y = x squared</option><option value="sine">y = sin x</option><option value="reciprocal">y = 1 over x</option><option value="exponential">y = e to the x</option></select></li>
            <li data-name="Graph B"><label for="graph-b"><svg viewBox="-50 -50 100 100" role="img" aria-label="A curve, almost flat on the left, that rises faster and faster" width="96" height="96"><path d="M-46 0H46M0-46V46" stroke="currentColor" opacity=".55" stroke-width="1.5"/><path d="M-44 -0.1L-43 -0.1L-42 -0.1L-41 -0.2L-40 -0.2L-39 -0.2L-38 -0.2L-37 -0.2L-36 -0.3L-35 -0.3L-34 -0.3L-33 -0.4L-32 -0.4L-31 -0.5L-30 -0.5L-29 -0.6L-28 -0.6L-27 -0.7L-26 -0.7L-25 -0.8L-24 -0.9L-23 -1L-22 -1.1L-21 -1.2L-20 -1.4L-19 -1.5L-18 -1.7L-17 -1.8L-16 -2L-15 -2.2L-14 -2.5L-13 -2.7L-12 -3L-11 -3.3L-10 -3.7L-9 -4.1L-8 -4.5L-7 -5L-6 -5.5L-5 -6.1L-4 -6.7L-3 -7.4L-2 -8.2L-1 -9L0 -10L1 -11.1L2 -12.2L3 -13.5L4 -14.9L5 -16.5L6 -18.2L7 -20.1L8 -22.3L9 -24.6L10 -27.2L11 -30L12 -33.2L13 -36.7L14 -40.6L15 -44.8L16 -49.5" fill="none" stroke="currentColor" stroke-width="3.5"/></svg></label>
              <select id="graph-b" name="graph-b"><option value="">Choose</option><option value="square">y = x squared</option><option value="sine">y = sin x</option><option value="reciprocal">y = 1 over x</option><option value="exponential">y = e to the x</option></select></li>
            <li data-name="Graph C"><label for="graph-c"><svg viewBox="-50 -50 100 100" role="img" aria-label="A curve that comes down to the centre and goes up again" width="96" height="96"><path d="M-46 0H46M0-46V46" stroke="currentColor" opacity=".55" stroke-width="1.5"/><path d="M-22 -48.4L-21 -44.1L-20 -40L-19 -36.1L-18 -32.4L-17 -28.9L-16 -25.6L-15 -22.5L-14 -19.6L-13 -16.9L-12 -14.4L-11 -12.1L-10 -10L-9 -8.1L-8 -6.4L-7 -4.9L-6 -3.6L-5 -2.5L-4 -1.6L-3 -0.9L-2 -0.4L-1 -0.1L0 0L1 -0.1L2 -0.4L3 -0.9L4 -1.6L5 -2.5L6 -3.6L7 -4.9L8 -6.4L9 -8.1L10 -10L11 -12.1L12 -14.4L13 -16.9L14 -19.6L15 -22.5L16 -25.6L17 -28.9L18 -32.4L19 -36.1L20 -40L21 -44.1L22 -48.4" fill="none" stroke="currentColor" stroke-width="3.5"/></svg></label>
              <select id="graph-c" name="graph-c"><option value="">Choose</option><option value="square">y = x squared</option><option value="sine">y = sin x</option><option value="reciprocal">y = 1 over x</option><option value="exponential">y = e to the x</option></select></li>
            <li data-name="Graph D"><label for="graph-d"><svg viewBox="-50 -50 100 100" role="img" aria-label="A wave" width="96" height="96"><path d="M-46 0H46M0-46V46" stroke="currentColor" opacity=".55" stroke-width="1.5"/><path d="M-44 -9.5L-43 -9.2L-42 -8.7L-41 -8.2L-40 -7.6L-39 -6.9L-38 -6.1L-37 -5.3L-36 -4.4L-35 -3.5L-34 -2.6L-33 -1.6L-32 -0.6L-31 0.4L-30 1.4L-29 2.4L-28 3.3L-27 4.3L-26 5.2L-25 6L-24 6.8L-23 7.5L-22 8.1L-21 8.6L-20 9.1L-19 9.5L-18 9.7L-17 9.9L-16 10L-15 10L-14 9.9L-13 9.6L-12 9.3L-11 8.9L-10 8.4L-9 7.8L-8 7.2L-7 6.4L-6 5.6L-5 4.8L-4 3.9L-3 3L-2 2L-1 1L0 0L1 -1L2 -2L3 -3L4 -3.9L5 -4.8L6 -5.6L7 -6.4L8 -7.2L9 -7.8L10 -8.4L11 -8.9L12 -9.3L13 -9.6L14 -9.9L15 -10L16 -10L17 -9.9L18 -9.7L19 -9.5L20 -9.1L21 -8.6L22 -8.1L23 -7.5L24 -6.8L25 -6L26 -5.2L27 -4.3L28 -3.3L29 -2.4L30 -1.4L31 -0.4L32 0.6L33 1.6L34 2.6L35 3.5L36 4.4L37 5.3L38 6.1L39 6.9L40 7.6L41 8.2L42 8.7L43 9.2L44 9.5" fill="none" stroke="currentColor" stroke-width="3.5"/></svg></label>
              <select id="graph-d" name="graph-d"><option value="">Choose</option><option value="square">y = x squared</option><option value="sine">y = sin x</option><option value="reciprocal">y = 1 over x</option><option value="exponential">y = e to the x</option></select></li>
          </ul>
          <ul data-partners>
            <li data-value="square"><math><mi>y</mi><mo>=</mo><msup><mi>x</mi><mn>2</mn></msup></math></li>
            <li data-value="sine"><math><mi>y</mi><mo>=</mo><mi>sin</mi><mspace width=".17em"/><mi>x</mi></math></li>
            <li data-value="reciprocal"><math><mi>y</mi><mo>=</mo><mfrac><mn>1</mn><mi>x</mi></mfrac></math></li>
            <li data-value="exponential"><math><mi>y</mi><mo>=</mo><msup><mi>e</mi><mi>x</mi></msup></math></li>
          </ul>
        </fieldset>
      </ubc-question>
      <ubc-question kind="blank" required>
        <fieldset>
          <legend><h2>Balance the equation with the smallest whole numbers.</h2> <small>Write a number in each blank, also when it is 1.</small></legend>
          <p><input name="hydrogen" aria-label="Blank 1 of 3" size="2" inputmode="numeric"> H<sub>2</sub> + <input name="oxygen" aria-label="Blank 2 of 3" size="2" inputmode="numeric"> O<sub>2</sub> → <input name="water" aria-label="Blank 3 of 3" size="2" inputmode="numeric"> H<sub>2</sub>O</p>
        </fieldset>
      </ubc-question>
      <ubc-question kind="number" required>
        <fieldset>
          <legend><h2>What is the energy of one photon of green light with a wavelength of 500 nm?</h2> <small>Use <i>h</i> = 6.626 × 10⁻³⁴ J s and <i>c</i> = 2.998 × 10⁸ m/s. You can write 3 × 10⁸ or 3e8.</small></legend>
          <p><input name="energy" aria-label="Your number" placeholder="Number" autocapitalize="off" spellcheck="false">
            <input name="energy-unit" aria-label="Unit" placeholder="Unit" size="6" autocapitalize="off" spellcheck="false"></p>
        </fieldset>
      </ubc-question>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

## The right answer is never in a page that asks

**A student can read the source of a page.** So the right answer stays on your server until the person can no longer answer.

- Do not write it in an `id`, a `name`, a `value`, a comment or a script. A line with the name `step-1` tells its place.
- Shuffle the lines and the partners on the server.
- Shuffle fairly. Each order must be possible, also the right one. If the page never shows the right order, it tells that the order in it is wrong.

If a mark, an answer or an explanation comes in an open question, the element closes that question. It empties those parts, and warns in the console.

That is a help for you, and no protection. Until the script runs, a student can read the answer, and it stays in the source. Only your server can prevent that.

## After the answer: a marked question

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

marked.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your results, Practice quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Practice quiz">
    <h1>Your results</h1>
    <p>Three answers are partly right, and one is not right.</p>
    <ubc-question kind="order">
      <fieldset disabled>
        <legend><h2>Water leaves the sea and comes back to it. Put the steps in order.</h2> <small>Start at the sea.</small></legend>
        <p data-mark="partly">Partly right. 2 of 4 lines are right.</p>
        <ol>
          <li><label for="condensation">Condensation</label>
            <select id="condensation" name="condensation"><option value="">Place</option><option>1</option><option selected>2</option><option>3</option><option>4</option></select>
            <small data-mark="right">Right.</small></li>
          <li><label for="runoff">Runoff</label>
            <select id="runoff" name="runoff"><option value="">Place</option><option>1</option><option>2</option><option selected>3</option><option>4</option></select>
            <small data-mark="wrong">Not right.</small>
            <small data-answer="4">Its place is 4.</small></li>
          <li><label for="evaporation">Evaporation</label>
            <select id="evaporation" name="evaporation"><option value="">Place</option><option selected>1</option><option>2</option><option>3</option><option>4</option></select>
            <small data-mark="right">Right.</small></li>
          <li><label for="precipitation">Precipitation</label>
            <select id="precipitation" name="precipitation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option selected>4</option></select>
            <small data-mark="wrong">Not right.</small>
            <small data-answer="3">Its place is 3.</small></li>
        </ol>
        <div data-explains="question"><p>Water rises as vapour, becomes cloud, falls as rain or snow, and runs back to the sea.</p></div>
      </fieldset>
    </ubc-question>
    <ubc-question kind="match">
      <fieldset disabled>
        <legend><h2>Match each part of a cell to its main job.</h2> <small>One job is left over.</small></legend>
        <p data-mark="partly">Partly right. 2 of 4 lines are right.</p>
        <ul>
          <li><label for="ribosome">Ribosome</label>
            <select id="ribosome" name="ribosome"><option value="">Choose</option><option value="dna" selected>Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select>
            <small data-mark="wrong">Not right.</small>
            <small data-answer="proteins">The answer is Builds proteins.</small></li>
          <li><label for="nucleus">Nucleus</label>
            <select id="nucleus" name="nucleus"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins" selected>Builds proteins</option><option value="light">Captures light</option></select>
            <small data-mark="wrong">Not right.</small>
            <small data-answer="dna">The answer is Stores the DNA.</small></li>
          <li><label for="chloroplast">Chloroplast</label>
            <select id="chloroplast" name="chloroplast"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light" selected>Captures light</option></select>
            <small data-mark="right">Right.</small></li>
          <li><label for="mitochondrion">Mitochondrion</label>
            <select id="mitochondrion" name="mitochondrion"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy" selected>Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select>
            <small data-mark="right">Right.</small></li>
        </ul>
        <div data-explains="question"><p>The lysosome breaks down waste.</p></div>
      </fieldset>
    </ubc-question>
    <ubc-question kind="blank">
      <fieldset disabled>
        <legend><h2>Complete the sentence.</h2></legend>
        <p data-mark="partly">Partly right. 1 of 2 blanks is right.</p>
        <p>When the price of coffee rises and nothing else changes, people usually buy
          <select name="coffee" aria-label="Blank 1 of 2"><option value="">Choose</option><option>the same amount of</option><option selected>less</option><option>more</option></select> <small data-mark="right">Right.</small>
          coffee, and the demand for tea, a substitute, usually
          <select name="tea" aria-label="Blank 2 of 2"><option value="">Choose</option><option selected>falls</option><option>stays the same</option><option>rises</option></select> <small data-mark="wrong">Not right.</small> <small data-answer="rises">The answer is rises.</small>.</p>
        <div data-explains="question"><p>Some people change from coffee to tea.</p></div>
      </fieldset>
    </ubc-question>
    <ubc-question kind="number">
      <fieldset disabled>
        <legend><h2>A stone falls from rest for 2.0 s. How fast does it move then?</h2> <small>Use <math><mi>g</mi><mo>=</mo><mn>9.8</mn><mspace width=".2em"/><msup><mtext>m/s</mtext><mn>2</mn></msup></math>, and ignore the air.</small></legend>
        <p><input name="speed" aria-label="Speed, in m/s" inputmode="decimal" value="9.8"> m/s
          <small data-mark="wrong">Not right.</small>
          <small data-answer="19.6">The answer is 19.6 m/s.</small></p>
        <div data-explains="question"><p><math><mi>v</mi><mo>=</mo><mi>g</mi><mi>t</mi></math>, so 9.8 × 2.0 = 19.6 m/s.</p></div>
      </fieldset>
    </ubc-question>
  </ubc-app>
</body>
</html>
```

### An exam: sent, with no result yet

Write `<fieldset disabled>` with no marks and no answers. The person sees what they sent, and nothing else. Send the marks when the exam is over for everyone.

### An exam after it is sent

[Example: An exam after it is sent](examples/question/exam.html)

exam.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sent, with no result yet, Exam</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Exam">
    <h1>We have your answers</h1>
    <p>You get your result when the exam is over for everyone.</p>
    <ubc-question kind="order" layout="lines">
      <fieldset disabled>
        <legend><h2>Water leaves the sea and comes back to it. Put the steps in order.</h2> <small>Start at the sea.</small></legend>
        <ol>
          <li><label for="condensation">Condensation</label>
            <select id="condensation" name="condensation"><option value="">Place</option><option>1</option><option selected>2</option><option>3</option><option>4</option></select></li>
          <li><label for="runoff">Runoff</label>
            <select id="runoff" name="runoff"><option value="">Place</option><option>1</option><option>2</option><option selected>3</option><option>4</option></select></li>
          <li><label for="evaporation">Evaporation</label>
            <select id="evaporation" name="evaporation"><option value="">Place</option><option selected>1</option><option>2</option><option>3</option><option>4</option></select></li>
          <li><label for="precipitation">Precipitation</label>
            <select id="precipitation" name="precipitation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option selected>4</option></select></li>
        </ol>
      </fieldset>
    </ubc-question>
    <ubc-question kind="match" layout="lines">
      <fieldset disabled>
        <legend><h2>Match each part of a cell to its main job.</h2> <small>One job is left over.</small></legend>
        <ul>
          <li><label for="ribosome">Ribosome</label>
            <select id="ribosome" name="ribosome"><option value="">Choose</option><option value="dna" selected>Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
          <li><label for="nucleus">Nucleus</label>
            <select id="nucleus" name="nucleus"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins" selected>Builds proteins</option><option value="light">Captures light</option></select></li>
          <li><label for="chloroplast">Chloroplast</label>
            <select id="chloroplast" name="chloroplast"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy">Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light" selected>Captures light</option></select></li>
          <li><label for="mitochondrion">Mitochondrion</label>
            <select id="mitochondrion" name="mitochondrion"><option value="">Choose</option><option value="dna">Stores the DNA</option><option value="energy" selected>Releases energy from sugar</option><option value="waste">Breaks down waste</option><option value="proteins">Builds proteins</option><option value="light">Captures light</option></select></li>
        </ul>
      </fieldset>
    </ubc-question>
    <ubc-question kind="blank" layout="lines">
      <fieldset disabled>
        <legend><h2>Complete the sentence.</h2></legend>
        <p>When the price of coffee rises and nothing else changes, people usually buy
          <select name="coffee" aria-label="Blank 1 of 2"><option value="">Choose</option><option>the same amount of</option><option selected>less</option><option>more</option></select>
          coffee, and the demand for tea, a substitute, usually
          <select name="tea" aria-label="Blank 2 of 2"><option value="">Choose</option><option selected>falls</option><option>stays the same</option><option>rises</option></select>.</p>
      </fieldset>
    </ubc-question>
    <ubc-question kind="number" layout="lines">
      <fieldset disabled>
        <legend><h2>A stone falls from rest for 2.0 s. How fast does it move then?</h2> <small>Use <math><mi>g</mi><mo>=</mo><mn>9.8</mn><mspace width=".2em"/><msup><mtext>m/s</mtext><mn>2</mn></msup></math>, and ignore the air.</small></legend>
        <p><input name="speed" aria-label="Speed, in m/s" inputmode="decimal" value="9.8"> m/s</p>
      </fieldset>
    </ubc-question>
  </ubc-app>
</body>
</html>
```

### When an exam ends in an open page

Do these things in this order:

1. Send the answers. `form.submit()` asks for no check, so it also takes half an answer.
2. Disable the fieldset: `fieldset.disabled = true`. A form does not post a disabled field, so this comes after the sending.
3. Write the marks, when your server gives them.

If the marks come before `disabled`, the question is still open. Then the element empties them.

## How a number is read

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

## What your server does

It shuffles the lines and the partners. It checks that the page offered each value. Then it marks the answer, and only then it sends the marks. [A quiz and its server](question-server.md) has a whole one to copy.

## When the script comes

Before the script comes, the page shows an ordinary form. What stands above the question does not move. What is below it moves once. In most of our examples, that is less than 40 px. With long lines it goes down by up to 75 px on a phone and 155 px on a laptop. Below a question with pictures, it can go up by 250 px. On a projector, the title can move too.

## Answers after a reload

A browser can bring typed answers back after a reload. With `autocomplete="off"` on a field, it forgets them. So write that only where students share a computer.

## What we tested, and what not

A program tested the four kinds in the three looks, in Chromium, Firefox and WebKit. It used the keyboard, a mouse, and the window of a phone, a laptop and a projector. It ran the axe checker on the examples.

Nobody has tried this element with a real screen reader, on a real phone or in a classroom. [Accessibility](accessibility.md) says more. The words that the element adds are in English, and your own words can be in any language.

## How it works

**The right answer must never be in a page that is still asking.** A student can read the source of a page. So shuffle the lines and the partners, and never put the right order in an `id` or a `value`. This element cannot mark an answer.

A question that a person answers with more than a choice. They put lines in order, match them, fill the blanks, or write a number with its unit. To choose from answers that you wrote, use `ubc-choice`. The fields inside stay ordinary fields. The form posts them, with the script and without it. So two lines can have one place there, and the server checks.

Put a fieldset inside, with the question in its legend. After the legend:

- `order`: an `<ol>`. Each line has a label and a `<select>` with the places 1, 2 and so on.
- `match`: a `<ul>`. Each line has a label and a `<select>` with the partners.
- `blank`: a `<p>`. Each blank is an `<input>`, or a `<select>` to choose.
- `number`: a `<p>` with an `<input>`. Its unit is words, a `<select>` or a second `<input>`.

Each `<select>` begins with `<option value="">Choose</option>`. A field with no label needs an `aria-label`.

**A formula or a picture.** On a line, write its name for buttons and errors: `<li data-name="Graph A">`. For partners, give each option its name in words, and add a list with the drawings: `<ul data-partners><li data-value="2">…</li></ul>`. `data-value` is the `value` of the option.

**After the answer**, the server sends the question again with `<fieldset disabled>`. With no marks, it shows only what the person sent. The marks are those of `ubc-choice`: `<p data-mark="partly">` after the legend, for the whole question, and `<small data-mark="wrong">` after a field. The right answer is `<small data-answer="4">The answer is Builds proteins.</small>`, after the mark. Its value is the right `value`. A script that does this in the open page first disables the fieldset, and then writes the marks. The other way round, the marks are made empty.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `kind` | `"order" \| "match" \| "blank" \| "number"` | What a person does. It has no default. |
| `layout` | `"turns" \| "lines" \| "pieces"` | `turns` asks one small question after another, `lines` is a form with everything in sight, and `pieces` has pieces to press. The default is `turns`. |
| `required` | `boolean` | The form needs a whole answer. Without it, only half an order stops the form. |
| `shared` | `boolean` | In a match, two lines can have the same partner. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-refit` | `CustomEvent<null>` | The question needs more or less space than before. `<ubc-stage>` uses this. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A fieldset with a legend, and the fields. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-choice-background` | The background of a choice. In layout="sheet" the fallback is transparent. | `var(--ubc-color-surface)` |
| `--ubc-choice-edge` | The edge of a choice. | `var(--ubc-control-edge, var(--ubc-color-control))` |
| `--ubc-choice-edge-width` | Its thickness. Four values set each side: 0 0 1px 0 is a line below. In layout="sheet" the fallback is 0px. | `var(--ubc-control-edge-width, 2px)` |
| `--ubc-choice-radius` | The corners of a choice. In layout="sheet" the fallback is 0px. | `var(--ubc-control-radius, var(--ubc-radius))` |
| `--ubc-choice-chosen-background` | The background of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-text` | The words of the chosen choice. | `var(--ubc-color-on-action)` |
| `--ubc-choice-chosen-edge` | The edge of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-edge-width` | The thickness of that edge. In layout="sheet" the fallback is var(--ubc-choice-edge-width, 0px). | `var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))` |
| `--ubc-choice-padding` | The space between the edge of a choice and its words, at both ends of the line. A tile is small, so layout="tiles" uses a quarter of it, and layout="sheet" three quarters. Write the unit: 0px, not 0. | `1rem` |
| `--ubc-choice-gap` | The space between two choices. In layout="tiles" the space is 0.8 of it. In layout="sheet" the fallback is 0px. | `0.625rem` |
| `--ubc-choice-weight` | The weight of the words of a choice. | `600` |
| `--ubc-choice-chosen-weight` | The weight of the words of the chosen choice. | `var(--ubc-choice-weight, 600)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-warn`, `--ubc-color-bad`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-5`, `--ubc-space-6`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

# Maths and chemical equations

The element `ubc-formula` shows maths and chemical equations that are written in LaTeX. A screen reader gets the maths, and not a picture of it.

Maths needs a second package, `ubc-web-components-content`. [Install and serve](#serve) says what to do.

## When not to use it {#not}

- Do not use it to compare numbers, such as the answers of a class. Use [ubc-chart](ubc-chart.md).
- Do not use it to show a photo of handwriting. Use a picture, with words in `alt`.
- Do not use it to let a student write maths. It only shows maths.

## Install and serve {#serve}

1. Install both packages: `npm install ubc-web-components ubc-web-components-content`.
2. Serve the core at `/ui`, and this package at `/ui/content`. This is for an Express server.

```
const app = express()
app.use('/ui', express.static(assetsDir))
app.use('/ui/content', express.static(contentDir))
```

3. Put these lines in the `head` of each page that has maths.

```html
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
```

Always load `content.css`. Without it, maths has no styles, and words for a screen reader show on the page.

Load `content.js` also when your server draws all of the maths. It lets a keyboard scroll a wide equation. It also keeps the `id` of each number right.

## The smallest example {#smallest}

Write LaTeX in the element. In a line of words, write nothing more. For maths on a line of its own, write `block`.

In HTML, write `&lt;` for each `<` in the LaTeX, such as `x &lt; y`. A browser reads `x<y` as the start of a tag. The reader then sees a message, and the console names the tag.

```html
<p>The mean is <ubc-formula>\bar{x} = 6.8</ubc-formula> hours.</p>
<ubc-formula block>\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i</ubc-formula>
```

### In a line, and on a line of its own

[Example: In a line, and on a line of its own](examples/formula/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The mean of a sample, Statistics 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Statistics 1">
    <h1>The mean of a sample</h1>
    <p>The mean is <ubc-formula>\bar{x} = 6.8</ubc-formula> hours.</p>
    <ubc-formula block>\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i</ubc-formula>
  </ubc-app>
</body>
</html>
```

## Where the maths is drawn {#draw}

Draw on the server when the server has the text. The page then shows the maths without a script.

- `await formula(latex, options)` gives the HTML of one equation. The options are `block`, `number`, `describe` and `look`.
- `await drawIn(html)` draws each `ubc-formula` in a text, and leaves the rest of the text as it is. On the element, it keeps the attributes that it knows, and the console names the others.

Always write `await`. Put the HTML in the page as it is. Do not escape it.

```
// Always write `await`. Put the HTML in the page as it is, and do not escape it.
const interval = await formula('\\bar{x} \\pm t^{*} \\frac{s}{\\sqrt{n}}', { block: true, number: '2.2' })
// drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
const reading = await drawIn('<p>The mean is <ubc-formula>\\bar{x} = 6.8</ubc-formula> hours.</p>')
```

For `drawIn`, escape the LaTeX inside each element, as for any HTML. Write `&amp;` for `&`, and `&lt;` for `<`. Each element must hold only text.

Give `drawIn` whole HTML that starts outside a tag. It draws nothing in a comment, in a script or in the value of an attribute.

Draw in the browser only for text that arrives later, such as the answer of a tutor. The browser then loads a large script to draw it.

arrives.js:

```js
// Text that arrives later, such as the answer of a tutor. The browser draws it.
await customElements.whenDefined('ubc-formula')
const answer = document.querySelector('#answer')

answer.addEventListener('ubc-drawn', (event) => {
  if (!event.detail.ok) console.warn(event.detail.message)
})

const equation = document.createElement('ubc-formula')
equation.setAttribute('block', '')
equation.source = String.raw`E = mc^2 \tag{1}`
answer.append(equation)
```

## The three looks {#looks}

A look changes where an equation stands, and how large it is. The maths stays the same. The default is `lines`.

| Look | Where it stands | Use it for |
|---|---|---|
| `lines` | At the left edge, at the size of the words. The number is in front: 2.2 | Worked examples, long calculations, phones, the answer of a tutor |
| `textbook` | In the middle, a little larger. The number is at the right: (2.2) | A reading with one important equation at a time |
| `board` | Large, on a quiet ground, with “Equation 2.2” above it | A key formula, a projector |

Choose a look for one equation with the attribute `look`.

```html
<ubc-formula block number="2.2" look="board" describe="The mean, plus or minus t star times s divided by the square root of n.">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}</ubc-formula>
```

Choose a look for a page, or a part of it, with `data-formulas` on any element around the equations. This also reaches equations that a model writes.

```html
<section data-formulas="textbook">
```

The nearest one wins. So a page can be `lines`, and its key formula `board`.

### One equation in the three looks

[Example: One equation in the three looks](examples/formula/looks.html)

looks.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Three looks of one equation, Statistics 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <link rel="stylesheet" href="looks.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Statistics 1" person="Ada Lee">
    <h1>Three looks of one equation</h1>
    <div class="looks">
      <section data-formulas="lines">
        <h2>Lines</h2>
        <p>At the left edge, at the size of the words. The number is in front.</p>
        <p>For a sample of <ubc-formula>n</ubc-formula> values, the interval around the mean <ubc-formula>\bar{x}</ubc-formula> is</p>
        <ubc-formula block number="2.2" id="lines-2.2">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}</ubc-formula>
        <p>and <a href="#lines-2.2">equation 2.2</a> becomes shorter when <ubc-formula>n</ubc-formula> grows.</p>
      </section>
      <section data-formulas="textbook">
        <h2>Textbook</h2>
        <p>In the middle, a little larger. The number is at the right.</p>
        <p>For a sample of <ubc-formula>n</ubc-formula> values, the interval around the mean <ubc-formula>\bar{x}</ubc-formula> is</p>
        <ubc-formula block number="2.2" id="textbook-2.2">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}</ubc-formula>
        <p>and <a href="#textbook-2.2">equation 2.2</a> becomes shorter when <ubc-formula>n</ubc-formula> grows.</p>
      </section>
      <section data-formulas="board">
        <h2>Board</h2>
        <p>Large, on a quiet ground. The number is above.</p>
        <p>For a sample of <ubc-formula>n</ubc-formula> values, the interval around the mean <ubc-formula>\bar{x}</ubc-formula> is</p>
        <ubc-formula block number="2.2" id="board-2.2">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}</ubc-formula>
        <p>and <a href="#board-2.2">equation 2.2</a> becomes shorter when <ubc-formula>n</ubc-formula> grows.</p>
      </section>
    </div>
  </ubc-app>
</body>
</html>
```

looks.css:

```css
/* The three looks: one below the other on a phone, and beside each other on a laptop. */
:root { --ubc-page-width: 78rem }
.looks { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ubc-space-5) }
.looks > section { min-inline-size: 0 }
@media (width >= 64rem) { .looks { grid-template-columns: repeat(3, minmax(0, 1fr)) } }
```

[Open a reading with one key formula](examples/formula/reading.html)

### A projector page

[Example: A projector page](examples/formula/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>You ask four times as many students, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">You ask four times as many students. What happens to the interval?</h1>

    <ubc-formula block number="2.2" look="board">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}</ubc-formula>
    <p>Talk to the person next to you. What does <ubc-formula>\sqrt{4n}</ubc-formula> do to it?</p>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

## Numbers and links {#numbers}

An equation has a number only when you write one. Write `block` and `number`. The equation then gets an `id`, and a link can go to it.

```html
<ubc-formula block number="2.2" look="board" describe="The mean, plus or minus t star times s divided by the square root of n.">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}</ubc-formula>

<p>Put the numbers from the sleep survey into <a href="#equation-2.2">equation 2.2</a>:</p>
```

With `number="2.2"`, the `id` is `equation-2.2`. A `\tag{2.2}` at the end of the LaTeX does the same. When there are both, the attribute wins.

A number has at most 12 letters and digits. After the first one, it can also have `.`, `-` and `′`. Use each number once on a page.

## For people who cannot see it {#describe}

A screen reader gets the maths itself. Each screen reader says maths in its own way. With `describe`, you add your own words after the maths. Only a screen reader gets them.

Always write `describe` for maths in a choice, a button or a link. In Chrome, a choice with only maths had no name. A person with a screen reader could not tell the choices apart.

```html
<label><input type="radio" name="q" value="b"> <ubc-formula describe="12 plus or minus 2.02 times 3 divided by the square root of 40">12 \pm 2.02 \times \dfrac{3}{\sqrt{40}}</ubc-formula></label>
```

### Maths in the choices of a quiz

[Example: Maths in the choices of a quiz](examples/formula/quiz.html)

quiz.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Which line gives the 95% confidence interval?, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Ada Lee">
    <form method="post" action="sent.html">
      <ubc-choice name="q" required>
        <!-- Each choice has describe. Without it, Chrome gives a choice of maths no name for a screen reader. -->
    <fieldset>
          <legend><h1>Which line gives the 95% confidence interval?</h1></legend>
          <p>A sample of <ubc-formula>n = 40</ubc-formula> has the mean <ubc-formula>\bar{x} = 12</ubc-formula> and the standard deviation <ubc-formula>s = 3</ubc-formula>. Use this form:</p>
          <ubc-formula block>\bar{x} \pm 2.02 \, \frac{s}{\sqrt{n}}</ubc-formula>
          <label><input type="radio" name="q" value="a"> <ubc-formula describe="12 plus or minus 2.02 times 3 divided by 40">12 \pm 2.02 \times \dfrac{3}{40}</ubc-formula></label>
          <label><input type="radio" name="q" value="b"> <ubc-formula describe="12 plus or minus 2.02 times 3 divided by the square root of 40">12 \pm 2.02 \times \dfrac{3}{\sqrt{40}}</ubc-formula></label>
          <label><input type="radio" name="q" value="c"> <ubc-formula describe="12 plus or minus 2.02 times 3">12 \pm 2.02 \times 3</ubc-formula></label>
          <label><input type="radio" name="q" value="d"> <ubc-formula describe="12 plus or minus 3 divided by the square root of 40">12 \pm \dfrac{3}{\sqrt{40}}</ubc-formula></label>
        </fieldset>
      </ubc-choice>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

No person has tried these elements with a real screen reader yet.

### Maths in a name {#names}

Some elements take their name from the words in them. Chrome leaves maths out of such a name. So this package adds words in some of them.

| Where the maths stands | What a screen reader gets | What to do |
|---|---|---|
| `label`, `button`, `a`, `summary`, and an element with the role of a control, such as `tab`, `option` or `menuitem` | The words of `describe`, or else the LaTeX. The maths itself is hidden from it, so nobody hears it twice. | Write `describe`. The console tells you when it is not there. |
| `legend`, `th` | The same | Write `describe`. |
| `h1` to `h6`, `caption` | The maths itself. The name of the heading or of the table has only the other words. | Write `describe` when the name needs the maths. The name then has your words, and a person who reads the heading hears them after the maths. |
| `option` in a `select` | Only loose letters, and no maths | Do not put maths there. Use [ubc-choice](ubc-choice.md). |

This needs `content.js`. Without it, a name has only the words of `describe`, and the maths is not hidden.

## Wide equations {#wide}

A wide equation scrolls in its own box. The side that hides more fades. In forced colours, a line stands there. A keyboard can reach that box, and its name is its number.

Paper cannot scroll. So on paper, an equation that is wider than about 600 pixels becomes smaller, and all of it is there.

The fade, the line and the size on paper need `content.js`. Without a script, wide maths goes over the edge of the paper.

## Chemistry {#chemistry}

Write a formula or a reaction with `\ce{…}`. Write a unit with `\pu{…}`. In HTML, write `&lt;=&gt;` for `<=>`, and `-&gt;` for `->`.

Write a charge with `^`, and put a space at each side of a plus and of an arrow: `\ce{Zn + Cu^2+ -> Zn^2+ + Cu}`. Without them, a source can have two meanings. When we can tell, we draw the right one. When we cannot, the reader sees a message with the right form.

A formula does not work in `\pu{…}`. Write `\pu{5.0 g} \ce{H2O}`.

```html
<ubc-formula block number="4.1">\ce{CH3COOH(aq) + H2O(l) &lt;=&gt; CH3COO^-(aq) + H3O+(aq)}</ubc-formula>
```

[Open a chemistry reading](examples/formula/chemistry.html)

## Wrong LaTeX {#wrong}

The reader sees one sentence, and then what was written. The rest of the page stays as it is. With `block`, the sentence also gives a reason, and a link to the number still works.

The event `ubc-drawn` then has `ok: false` and the reason in `message`.

### A mistake in a line, and one with a number

[Example: A mistake in a line, and one with a number](examples/formula/wrong.html)

wrong.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Wrong LaTeX, Statistics 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Statistics 1">
    <h1>Two mistakes in the LaTeX</h1>
    <p>The standard error is <ubc-formula>\frac{s}{\sqrt{n}</ubc-formula>, and it becomes smaller when the sample grows.</p>
    <ubc-formula block number="2.5">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}</ubc-formula>
    <p>See <a href="#equation-2.5">equation 2.5</a>.</p>
  </ubc-app>
</body>
</html>
```

## Reference {#reference}

### Attributes {#attributes}

| Name | Value | What it does |
|---|---|---|
| `block` | on or off | The maths is on a line of its own. |
| `describe` | text | What the maths says, in words. |
| `number` | text, such as `2.2` | The number of the equation. Write `block` too. |
| `look` | `lines`, `textbook` or `board` | Write `block` too. With no look, it has the one of `data-formulas` around it, or `lines`. |

### Property {#properties}

`source` is the LaTeX as text. Set it in a script, and the element draws again. It is empty when the server made the drawing.

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Data | When it happens |
|---|---|---|
| `ubc-drawn` | `{ ok, message }` | The browser drew the maths, or the message for a wrong source. A drawing of the server sends none. |
| `ubc-refit` | `null` | It needs more or less space than before. [ubc-stage](ubc-stage.md) uses this. |

### Named values {#values}

Set them in your own stylesheet. Each one changes only maths on a line of its own, except the font.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-formula-font` | The font of all maths | STIX Two Math, which comes with the package |
| `--ubc-formula-size` | The size of an equation | The size of its look |
| `--ubc-formula-ground` | The colour behind an equation | The ground of its look |

## Mistakes and limits {#limits}

- Without `await`, the page shows `[object Promise]`.
- When you escape the result, the page shows HTML as text.
- Do not draw in the browser what the server has. It costs a download, and the reader first sees the LaTeX.
- In LaTeX, `%` hides the rest of its line. Write `\%`. A comment works only on a line of its own, or after `\\` or `\tag{…}`.
- A power or an index of more than one sign needs braces. Write `x^{10}` and `e^{-x}`.
- The sign `√` does not say where a root ends. Write `\sqrt{…}`.
- `\newcommand` and `\def` do not work. An equation cannot make commands of its own.
- `\begin{CD}`, for diagrams of algebra, does not work.
- Each call of `formula` knows only its own equation. So two calls can give one number twice. Without a script, a link then goes to the first.
- Without `content.css`, maths has no styles, and nothing cuts what it draws outside its box.
- A source has at most 2,000 characters. A colour can only be red, green, blue or orange.

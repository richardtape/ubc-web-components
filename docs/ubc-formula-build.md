# Maths and chemical equations: build with it `ubc-formula`

## The smallest example {#smallest}

Put this line in the `head` of each page that has maths, beside the two lines of every page. `ubc.js` loads the script of the element, so you write no other line.

```html
<link rel="stylesheet" href="/ui/content/content.css">
```

Always load `content.css`. Without it, maths has no styles, and words for a screen reader show on the page. When the script comes, it adds the stylesheet and the console tells you. The page can jump then.

Write LaTeX in the element. In a line of words, write nothing more. For maths on a line of its own, write `block`.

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

In HTML, write `&lt;` for each `<` in the LaTeX, such as `x &lt; y`. A browser reads `x<y` as the start of a tag. The reader then sees a message, and the console names the tag.

## Layouts {#layouts}

Maths with `block` has three looks. Maths in a line of words has none.

### The three looks {#looks}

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

[looks.html](code/formula/source/looks.html.txt): the whole file, 2,155 characters.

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

### Wide equations {#wide}

A wide equation scrolls in its own box. The side that hides more fades. In forced colours, a line stands there. A keyboard can reach that box, and its name is its number.

Paper cannot scroll. So on paper, an equation that is wider than about 600 pixels becomes smaller, and all of it is there.

[Without the script](#no-script) says what of this needs the script.

### Change how it looks {#change}

Set a named value in your own stylesheet. `--ubc-formula-font` is the font of all maths. `--ubc-formula-size` and `--ubc-formula-ground` change only maths on a line of its own: its size, and the colour behind it. Without a change, they are those of its look.

[The reference](ubc-formula-reference.md#own-values) lists them, and [The look](look.md) shows how to set them.

## Data and events {#data}

The data is the LaTeX, as text in the element. In a script, set `source`, and the element draws again. It is empty when the server made the drawing.

- `ubc-drawn` comes when the browser drew the maths, or the message for a wrong source. Its `event.detail` is `{ ok, message }`. A drawing of the server sends none.
- `ubc-refit` comes when it needs more or less space than before. [ubc-stage](ubc-stage.md) uses this.

### Numbers and links {#numbers}

An equation has a number only when you write one. Write `block` and `number`. The equation then gets an `id`, and a link can go to it.

```html
<ubc-formula block number="2.2" look="board" describe="The mean, plus or minus t star times s divided by the square root of n.">\bar{x} \pm t^{*} \frac{s}{\sqrt{n}}</ubc-formula>

<p>Put the numbers from the sleep survey into <a href="#equation-2.2">equation 2.2</a>:</p>
```

With `number="2.2"`, the `id` is `equation-2.2`. A `\tag{2.2}` at the end of the LaTeX does the same. When there are both, the attribute wins.

A number has at most 12 letters and digits. After the first one, it can also have `.`, `-` and `′`. Use each number once on a page.

### Chemistry {#chemistry}

Write a formula or a reaction with `\ce{…}`. Write a unit with `\pu{…}`. In HTML, write `&lt;=&gt;` for `<=>`, and `-&gt;` for `->`.

Write a charge with `^`, and put a space at each side of a plus and of an arrow: `\ce{Zn + Cu^2+ -> Zn^2+ + Cu}`. Without them, a source can have two meanings. When we can tell, we draw the right one. When we cannot, the reader sees a message with the right form.

A formula does not work in `\pu{…}`. Write `\pu{5.0 g} \ce{H2O}`.

```html
<ubc-formula block number="4.1">\ce{CH3COOH(aq) + H2O(l) &lt;=&gt; CH3COO^-(aq) + H3O+(aq)}</ubc-formula>
```

[Open a chemistry reading](examples/formula/chemistry.html)

## What your server does {#server}

It serves one folder. It also draws the maths of each text that it has.

### Serve the files {#serve}

1. Install the package: `npm install ubc-web-components`.
2. Serve the whole folder `assetsDir` at `/ui`. This is for an Express server.

```
const app = express()
app.use('/ui', express.static(assetsDir))
```

That folder also has the files for maths, at `/ui/content`. So there is no second folder to serve.

### Where the maths is drawn {#draw}

Draw on the server when the server has the text. The page then shows the maths without a script. Import `formula` and `drawIn` from `ubc-web-components/content`.

- `await formula(latex, options)` gives the HTML of one equation. The options are `block`, `number`, `describe` and `look`.
- `await drawIn(html)` draws each `ubc-formula` in a text, and leaves the rest of the text as it is. On the element, it keeps the attributes that it knows, and the console names the others.

Always write `await`. Put the HTML in the page as it is. Do not escape it.

server.js:

```js
import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { drawIn, formula } from 'ubc-web-components/content'

const app = express()
app.use('/ui', express.static(assetsDir))

app.get('/interval.html', async (request, response) => {
  // Always write `await`. Put the HTML in the page as it is, and do not escape it.
  const interval = await formula('\\bar{x} \\pm t^{*} \\frac{s}{\\sqrt{n}}', { block: true, number: '2.2' })
  // drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
  const reading = await drawIn('<p>The mean is <ubc-formula>\\bar{x} = 6.8</ubc-formula> hours.</p>')

  response.send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>The interval</title>
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
<h1>The interval</h1>
${reading}
${interval}`)
})

app.listen(process.env.PORT ?? 3000)
```

For `drawIn`, escape the LaTeX inside each element, as for any HTML. Write `&amp;` for `&`, and `&lt;` for `<`. Each element must hold only text.

Give `drawIn` whole HTML that starts outside a tag. It draws nothing in a comment, in a script or in the value of an attribute.

Load `ubc.js` also when your server draws all of the maths. Its script lets a keyboard scroll a wide equation. It also keeps the `id` of each number right.

### Text that arrives later {#later}

Draw in the browser only for text that arrives later, such as the answer of a tutor. The browser then loads a large script to draw it.

arrives.js:

```js
// Text that arrives later, such as the answer of a tutor. The browser draws it.
const answer = document.querySelector('#answer')

answer.addEventListener('ubc-drawn', (event) => {
  if (!event.detail.ok) console.warn(event.detail.message)
})

const equation = document.createElement('ubc-formula')
equation.setAttribute('block', '')
equation.source = String.raw`E = mc^2 \tag{1}`
answer.append(equation)
```

Do not wait for `customElements.whenDefined` before the first element is in the page. Nothing loads the script before that, so the wait never ends.

## When things go wrong {#wrong}

For wrong LaTeX, the reader sees one sentence, and then what was written. The rest of the page stays as it is. With `block`, the sentence also gives a reason, and a link to the number still works.

When the browser draws it, the event `ubc-drawn` then has `ok: false` and the reason in `message`.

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

- Without `await`, the page shows `[object Promise]`.
- When you escape the result, the page shows HTML as text.
- Without `content.css`, maths has no styles, and nothing cuts what it draws outside its box.
- When the part that draws does not load, the reader sees a message and the LaTeX.
- Each call of `formula` knows only its own equation. So two calls can give one number twice. Without a script, a link then goes to the first.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- A keyboard can reach and scroll the box of a wide equation. An equation that fits is no stop.
- That box has the number of its equation as its name, or the word “Equation” when there is none. The ring of the focus is whole.
- A screen reader gets the same in the three looks.
- In forced colours, `board` keeps an edge.
- At 320 px, and with text of 200%, the page does not scroll sideways.
- On a page from right to left, the number changes its side, and the maths does not turn.

### Your own words {#describe}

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

### Maths in a name {#names}

Some elements take their name from the words in them. Chrome leaves maths out of such a name. So `ubc-formula` adds words in some of them.

| Where the maths stands | What a screen reader gets | What to do |
|---|---|---|
| `label`, `button`, `a`, `summary`, and an element with the role of a control, such as `tab`, `option` or `menuitem` | The words of `describe`, or else the LaTeX. The maths itself is hidden from it, so nobody hears it twice. | Write `describe`. The console tells you when it is not there. |
| `legend`, `th` | The same | Write `describe`. |
| `h1` to `h6`, `caption` | The maths itself. The name of the heading or of the table has only the other words. | Write `describe` when the name needs the maths. The name then has your words, and a person who reads the heading hears them after the maths. |
| `option` in a `select` | Only loose letters, and no maths | Do not put maths there. Use [ubc-choice](ubc-choice.md). |

This needs the script. Without it, a name has only the words of `describe`, and the maths is not hidden.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

Maths that your server drew shows without the script, with its look, its number and its links. Maths that nobody drew shows as LaTeX.

- The fade of a wide equation, its line in forced colours and its size on paper need the script. Without a script, wide maths goes over the edge of the paper.
- The script makes the box of a wide equation a stop for the keyboard, and gives it a name.
- The script adds the words for [maths in a name](#names).

## Limits {#limits}

- It only shows maths. A student cannot write maths in it.
- Do not draw in the browser what the server has. It costs a download, and the reader first sees the LaTeX.
- In LaTeX, `%` hides the rest of its line. Write `\%`. A comment works only on a line of its own, or after `\\` or `\tag{…}`.
- A power or an index of more than one sign needs braces. Write `x^{10}` and `e^{-x}`.
- The sign `√` does not say where a root ends. Write `\sqrt{…}`.
- `\newcommand` and `\def` do not work. An equation cannot make commands of its own.
- `\begin{CD}`, for diagrams of algebra, does not work.
- A source has at most 2,000 characters. A colour can only be red, green, blue or orange.

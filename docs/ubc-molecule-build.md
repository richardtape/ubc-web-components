# Molecules: build with it `ubc-molecule`

## The smallest example {#smallest}

Put this line in the `head` of each page that has a molecule, beside the lines for `theme.css` and `ubc.js`. `ubc.js` loads the script of the element, so you write no other line.

```html
<link rel="stylesheet" href="/ui/content/content.css">
```

Always load `content.css`. Without it, a drawing has no styles, and words for a screen reader show on the page. When the script comes, it adds the stylesheet and the console tells you. The page can jump then.

Write SMILES in the element, and always write `name`. A screen reader says the name in place of the drawing.

### One molecule

[Example: One molecule](examples/molecule/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A molecule, Chemistry 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Chemistry 1" person="Ada Lee">
    <h1>The molecule of this week</h1>
    <ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>
  </ubc-app>
</body>
</html>
```

Never put it in a `<p>`. The browser ends the paragraph there, and the drawing loses its styles. Use a `<div>`, a `<figure>`, an `<li>` or a `<label>`.

Do not write SMILES from memory, and do not let a model write them alone. Copy them from a database, such as PubChem. A wrong SMILES can draw a real molecule that is not yours.

## Layouts {#layouts}

A molecule has three looks.

### The three looks {#looks}

A look changes the lines, the size, and where the words stand. The molecule stays the same. The default is `figure`.

| Look | What it is | In a `ubc-choice` | Use it for |
|---|---|---|---|
| `figure` | Thin lines, with the name below. All molecules have one scale, so a large one looks larger. | Two in a row | Readings, long quizzes, pages with many molecules |
| `board` | Bold lines in the middle of a quiet ground, with the name above. | Four in a row, and two on a phone | A projector, one key molecule, comparing four |
| `beside` | The words stand beside the drawing, and below it when there is no room. The list of a molecule with fewer than 12 atoms is open. | One in a row | Teaching how to read a structure |

Choose a look for one molecule with the attribute `look`. Choose a look for a page, or a part of it, with `data-molecules` on any element around the molecules. The nearest one wins.

```html
<section data-molecules="board">
```

### One molecule in the three looks

[Example: One molecule in the three looks](examples/molecule/looks.html)

looks.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Three looks of one molecule, Chemistry 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Chemistry 1" person="Ada Lee">
    <h1>Three looks of one molecule</h1>
    <section data-molecules="figure">
      <h2>Figure</h2>
      <ubc-molecule name="Acetylcholine" describe="It carries a signal from a nerve to a muscle.">CC(=O)OCC[N+](C)(C)C</ubc-molecule>
    </section>
    <section data-molecules="board">
      <h2>Board</h2>
      <ubc-molecule name="Acetylcholine" describe="It carries a signal from a nerve to a muscle.">CC(=O)OCC[N+](C)(C)C</ubc-molecule>
    </section>
    <section data-molecules="beside">
      <h2>Beside</h2>
      <ubc-molecule name="Acetylcholine" look="beside" describe="It carries a signal from a nerve to a muscle.">CC(=O)OCC[N+](C)(C)C</ubc-molecule>
    </section>
  </ubc-app>
</body>
</html>
```

### A reading

[Example: A reading](examples/molecule/reading.html)

reading.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Small molecules in the body, Chemistry 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Chemistry 1" person="Ada Lee">
    <h1>Small molecules in the body</h1>
    <p>Adenosine is a molecule that builds up while you are awake, and it makes you sleepy. The two joined rings of caffeine look like those of adenosine. So caffeine fits the same places on a nerve cell, and adenosine cannot get in.</p>
    <ubc-molecule name="Caffeine" describe="It fits the receptors for adenosine, and blocks them.">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>
    <h2>Shape matters</h2>
    <p>Ibuprofen has two forms. Each is the mirror image of the other, and they have the same formula. Mostly the (S) form eases pain.</p>
    <ubc-molecule name="(S)-Ibuprofen" stereo mark="11" describe="The marked carbon has four different parts around it. In the mirror form, it is (R).">CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O</ubc-molecule>
    <h2>A larger molecule</h2>
    <p>Cholesterol has four joined rings and a tail of carbons. All of that mixes badly with water. Only its one OH group mixes well with it, so in the wall of a cell that end points to the water.</p>
    <ubc-molecule name="Cholesterol" mark="24 26" describe="The OH group, and the carbon that it joins, are marked.">C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C</ubc-molecule>
  </ubc-app>
</body>
</html>
```

On a projector, write `brief`. The drawing then takes the free room of the [stage](ubc-stage.md).

### A projector page

[Example: A projector page](examples/molecule/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>What is the marked group called?, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">What is the marked group of acetaminophen called?</h1>

    <ubc-molecule name="Acetaminophen" look="board" brief caption="name" mark="2-4" describe="A benzene ring has an OH. On the opposite side, an NH joins the ring to a carbon. That carbon has a double bond to an oxygen, and joins a CH3. The NH, that carbon and its oxygen are marked.">CC(=O)Nc1ccc(O)cc1</ubc-molecule>
    <p>Talk to the person next to you. Where else did you see this group?</p>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### Wide molecules {#wide}

A drawing that is too wide for its place shrinks, until its letters are 12 pixels high. Then it scrolls in its own box. A keyboard can reach that box, and the name of the box is the `name` of the molecule.

In a label, a button, a link or a stage, and on paper, it shrinks until it fits. So there is no box to scroll, and no extra stop for the keyboard.

### Change how it looks {#change}

Set a named value in your own stylesheet, on `:root` or on any element around the molecules. There is one for the length of a bond, and others for the lines, the letters, the ground and the mark. Without a change, each one follows the look and the colours of the page.

[The reference](ubc-molecule-reference.md#own-values) lists them, and [The look](look.md) shows how to set them.

In a main button and in a filled answer, the drawing has the colour of the words there. A mark is then only an edge, in dashes.

## Data and events {#data}

The data is the SMILES, as text in the element. In a script, set `source`, and the element draws again. It is empty when the server made the drawing.

- `ubc-drawn` comes when the browser drew the molecule, or the message for a wrong source. Its `event.detail` is `{ ok, message }`. A drawing of the server sends none.
- `ubc-refit` comes when it needs more or less space than before. [ubc-stage](ubc-stage.md) uses this.

### The settings {#settings}

Each setting is an attribute. For one that is on or off, write the name alone. [The reference](ubc-molecule-reference.md#attributes) lists all of them.

### Each setting

[Example: Each setting](examples/molecule/settings.html)

settings.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The settings of a molecule, Chemistry 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Chemistry 1" person="Ada Lee">
    <h1>The settings of a molecule</h1>
    <h2>Every hydrogen</h2>
    <ubc-molecule name="Ethanol" hydrogens>CCO</ubc-molecule>
    <h2>A marked part</h2>
    <ubc-molecule name="Lactic acid" mark="4-6">CC(O)C(=O)O</ubc-molecule>
    <h2>The letters (R), (S), (E) and (Z)</h2>
    <ubc-molecule name="(S)-Lactic acid" stereo>C[C@H](O)C(=O)O</ubc-molecule>
    <ubc-molecule name="(E)-But-2-ene" stereo>C/C=C/C</ubc-molecule>
    <h2>Colours for elements</h2>
    <ubc-molecule name="Glycine" colors>NCC(=O)O</ubc-molecule>
    <h2>Only the name beside it</h2>
    <ubc-molecule name="Toluene" caption="name">Cc1ccccc1</ubc-molecule>
    <h2>The list starts open</h2>
    <ubc-molecule name="Sodium acetate" open>CC(=O)[O-].[Na+]</ubc-molecule>
  </ubc-app>
</body>
</html>
```

### Mark a part {#mark}

Write `mark` with the numbers of the atoms. `mark="2-4 7"` puts a band around atoms 2, 3, 4 and 7. The list says “marked” beside each of them.

- The numbers are those of the list *Read as text*. Look there when you are not sure.
- They follow the SMILES from left to right. Hydrogens in a bracket, as in `[C@H]`, do not count. A plain `[H]` that joins one other atom does not count either.
- In `CC(=O)Oc1ccccc1C(=O)O`, atoms 2, 3 and 4 are `C(=O)O`, the first group with two oxygens.
- When you write the same molecule with another SMILES, the numbers change.

```html
<ubc-molecule name="Aspirin" mark="2-4">CC(=O)Oc1ccccc1C(=O)O</ubc-molecule>
```

### (R), (S), (E) and (Z) {#stereo}

The drawing always has its wedges and its dashed bonds, and the list names them. Write `stereo` to add the letters too, on the drawing and in the list. They are off, because they can be the answer of a question.

A SMILES can leave out the sides of a double bond, as `CC=CC` does. The drawing then shows that bond as two crossed lines, and the list says that the sides are not known.

Write `/` and `\` to give the sides. `C/C=C/C` has its ends on opposite sides, and `C/C=C\C` has them on the same side.

### Colours {#colors}

With `colors`, oxygen, nitrogen and other elements have a colour. The letters stay, so nobody needs the colour.

### Every hydrogen {#hydrogens}

With `hydrogens`, the drawing has a letter and a line for each hydrogen, when there is room. In a crowded molecule there is none: tert-butanol, `CC(C)(C)O`, keeps its short form. So do neopentane and adamantane. It also keeps that form when the hydrogens would cover a part of the drawing or hide a wedge. The console then says that `hydrogens` does nothing.

A SMILES such as `CC=N` does not say on which side the hydrogen of the nitrogen is. With `hydrogens`, that double bond has two crossed lines.

### What people see beside it {#caption}

Write any of `name`, `formula` and `describe` in `caption`, with a space between them, or `none`. Without it, all three show. With `brief` and no `caption`, none of them shows.

```html
<ubc-molecule name="Acetaminophen" look="board" brief caption="name" mark="2-4" describe="A benzene ring has an OH. On the opposite side, an NH joins the ring to a carbon. That carbon has a double bond to an oxygen, and joins a CH3. The NH, that carbon and its oxygen are marked.">CC(=O)Nc1ccc(O)cc1</ubc-molecule>
```

A `caption` only changes what people see. A screen reader still gets the `name` and `describe`. Without `brief`, the list stays too.

## What your server does {#server}

It serves one folder, and draws the molecule of each text that it has. For a quiz, you keep the answer out of the page there.

### Serve the files {#serve}

1. Install the package: `npm install ubc-web-components`.
2. Serve the whole folder `assetsDir` at `/ui`. This is for an Express server.

```
const app = express()
app.use('/ui', express.static(assetsDir))
```

That folder also has the files for molecules, at `/ui/content`. So there is no second folder to serve.

Compress the files that you serve. Express does not do it by itself. The package `compression` does it, or the server in front of your app. The file that draws molecules is 1.1 MB, and about 360 KB when it is compressed.

### Where the molecule is drawn {#draw}

Draw on the server when the server has the text. Import `molecule` and `drawIn` from `ubc-web-components/content`.

- `await molecule(smiles, options)` gives the HTML of one molecule. The options have the names of the [attributes](ubc-molecule-reference.md#attributes), and `name` is required.
- `await drawIn(html)` draws each `ubc-molecule` in a text, and leaves the rest of the text as it is. It also draws maths and diagrams. On the element, it keeps the attributes that it knows, and the console names the others.

server.js:

```js
import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { drawIn, molecule } from 'ubc-web-components/content'

const app = express()
app.use('/ui', express.static(assetsDir))

app.get('/molecules.html', async (request, response) => {
  // Always write `await`. Put the HTML in the page as it is, and do not escape it.
  const aspirin = await molecule('CC(=O)Oc1ccccc1C(=O)O', { name: 'Aspirin', look: 'board', mark: '2-4' })
  // drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
  const reading = await drawIn('<h2>In coffee</h2><ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>')

  response.send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Two molecules</title>
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
<h1>Two molecules</h1>
${aspirin}
${reading}`)
})

app.listen(process.env.PORT ?? 3000)
```

Always write `await`. Without it, the page shows `[object Promise]`. Put the HTML in the page as it is. When you escape it, the page shows HTML as text.

For `drawIn`, put only the SMILES between the tags. It can stand on a line of its own. A space inside the SMILES is a mistake.

```html
<ubc-molecule name="Acetylcholine" look="beside" describe="It carries a signal from a nerve to a muscle.">CC(=O)OCC[N+](C)(C)C</ubc-molecule>
```

Give `drawIn` whole HTML that starts outside a tag. It draws nothing in a comment, in a script or in the value of an attribute.

### Text that arrives later {#later}

Draw in the browser only for text that arrives later, such as the answer of a tutor. The browser then loads the large file, one time. A page with only drawings of the server never loads it.

arrives.js:

```js
// Text that arrives later, such as the answer of a tutor. The browser draws it.
const answer = document.querySelector('#answer')

answer.addEventListener('ubc-drawn', (event) => {
  if (!event.detail.ok) console.warn(event.detail.message)
})

const molecule = document.createElement('ubc-molecule')
molecule.setAttribute('name', 'Acetic acid')
molecule.source = 'CC(=O)O'
answer.append(molecule)
```

Do not wait for `customElements.whenDefined` before the first element is in the page. Nothing loads the script before that, so the wait never ends.

### Molecules in a question {#choices}

Put a molecule in each `<label>` of a [ubc-choice](ubc-choice.md). You add no class and no styles.

- Write `brief`. Without it, your server puts a list to open in the label, and a press on that list is not an answer.
- Write `describe` too. Without it, a screen reader gets the whole list for each choice.
- Write a letter in `<b>` before the molecule. Then people can talk about “B”.
- Write `data-molecules` on the `ubc-choice` to change the look of all choices.

These lines and files are the source, before a server draws it. They hold the SMILES, so never send them to a browser as they are. [Keep an answer secret](#secret) says what to send.

```html
<label><input type="radio" name="ketone" value="b"> <b>B</b> <ubc-molecule name="Molecule B" brief describe="Three carbons in a chain. The middle carbon has a double bond to an oxygen.">CC(C)=O</ubc-molecule></label>
```

### Molecules in the choices of a quiz

[Example: Molecules in the choices of a quiz](examples/molecule/choices.html)

[choices.html](code/molecule/source/choices.html.txt): the whole file, 2,968 characters.

### After the answer is marked

[Example: After the answer is marked](examples/molecule/marked.html)

[marked.html](code/molecule/source/marked.html.txt): the whole file, 2,160 characters.

### Keep an answer secret {#secret}

The element shows many facts by itself, and each one can be the answer of your question. Before you send the page, look at each of these:

| What tells it | When it gives the answer | What to do |
|---|---|---|
| `name` | “Which of these is acetone?” | Write `name="Molecule B"`. A screen reader says the name, also when nobody sees it. Do not leave it out: a screen reader then says the formula. |
| The formula | “What is the formula?” | Write `brief` and `describe`, and no `caption`. `caption="name"` without `brief` is not enough, because the list still has each atom and its hydrogens. |
| The list in words | “How many hydrogens does it have?” | Write `brief` and `describe`, and no `caption`. Without `describe`, a screen reader still gets the list, and it is in the HTML. |
| `hydrogens` | “How many hydrogens does it have?” | Leave it out. It draws each hydrogen, so a student can count them. |
| `stereo` | “Is this (R) or (S)?” | Leave it out. The drawing still has its wedges. |
| `mark` | “Which group makes it an acid?” | Leave it out, and show it after the answer. |
| `describe` | “What is the marked group called?” | Say what the drawing shows: “a double bond to an oxygen”, not “a ketone”. It is in the HTML, also when `caption` leaves it out. |
| The SMILES | A student can search for it | Make the drawing with `molecule()` on the server. Then the SMILES of a molecule that it draws is not in the page. |

A molecule that the browser draws has its SMILES in the page. `drawIn` takes the SMILES out of each molecule that it draws. It leaves the SMILES in one that it cannot read, such as one with no end tag. So use `molecule()` in a quiz, with the same settings as in the examples here.

A SMILES that `molecule()` or `drawIn` cannot draw always shows, also a right one, such as one with more than 150 atoms. So look at each drawing first.

Give the same facts to each person. When `describe` takes the place of the list, it must say all that the drawing shows and the question needs.

```html
<ubc-molecule name="The molecule of question 2" brief describe="A benzene ring. At position 1 it has a carbon with a double bond to an oxygen. At position 3 it has an oxygen, and then one more carbon. At position 4 it has an OH. No other hydrogen is drawn.">COc1cc(C=O)ccc1O</ubc-molecule>
```

### A marked group, and a formula that stays secret

[Example: A marked group, and a formula that stays secret](examples/molecule/question.html)

[question.html](code/molecule/source/question.html.txt): the whole file, 2,349 characters.

Keep the right answer itself on the server. [ubc-choice](ubc-choice-build.md#secret) says why.

## When things go wrong {#wrong}

For wrong SMILES, the reader sees one sentence with a reason, and then what was written. The rest of the page stays as it is. When the browser draws it, the event `ubc-drawn` has `ok: false`, and the reason in `message`.

An atom with too many bonds is not a mistake of the form. So the drawing shows, and a sentence under it says which atom is not usual. With `brief`, only the console says it, because it could give an answer away.

### Two mistakes, and a carbon with five bonds

[Example: Two mistakes, and a carbon with five bonds](examples/molecule/wrong.html)

wrong.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Wrong SMILES, Chemistry 1</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Chemistry 1" person="Ada Lee">
    <h1>Two mistakes, and one odd molecule</h1>
    <h2>A name in place of SMILES</h2>
    <ubc-molecule name="Aspirin">aspirin</ubc-molecule>
    <h2>A ring that is not closed</h2>
    <ubc-molecule name="Aspirin">CC(=O)Oc1ccccC(=O)O</ubc-molecule>
    <h2>A carbon with five bonds</h2>
    <ubc-molecule name="A carbon with one bond too many">CC(C)(C)(C)C</ubc-molecule>
  </ubc-app>
</body>
</html>
```

When the part that draws does not load, the reader sees a message and the SMILES.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- A click on a drawing in a label chooses that answer, and so does the keyboard. The drawing is no stop of its own.
- A screen reader gets the same in the three looks.
- At 320 px, and with text of 200%, the page does not scroll sideways.
- In forced colours, each line and letter has the colour of the words. A mark is a ring, and `board` has an edge.
- On a page from right to left, the letters and the formula stay as they are from left to right.

### Your own words {#describe}

- The list names each atom, its hydrogens, its charge and the atoms that it joins. A program makes it from the SMILES, and the page says so.
- Write `describe` to say what matters in the drawing. Everybody sees it, unless you write `brief` or a `caption` without it.
- With `brief`, a screen reader gets `describe` in place of the list.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

A molecule that your server drew shows without the script, with its look, and a person can open its list. A molecule that nobody drew shows as SMILES.

- With `data-molecules="beside"`, only the script opens a short list, because the server does not know the look around a molecule. To have it open from the start, write `look="beside"` or `open` on the molecule itself.
- The script makes the box of a [wide molecule](#wide) a stop for the keyboard, and gives it a name.

## Limits {#limits}

- Nobody has seen them on a real projector.
- A SMILES has at most 300 characters, and a molecule at most 150 atoms.
- In a cell of a table, a wide molecule needs a box that scrolls around the table. [ubc-table](ubc-table.md) has one. A long molecule in a CSS grid needs columns of `minmax(0, 1fr)`, because `1fr` alone grows with it.
- It does not draw a circle in benzene, or groups written as CH3.
- It refuses what it cannot draw right, and says why. One example is a net of very many small rings, or an atom that joins more than 8 others. Another is a trans double bond in a ring of fewer than 8 atoms.
- It refuses a sulfur or a phosphorus that has `@` and no atom before it, as in `[S@](C)(=O)CC`. Programs do not agree on what that means. Write another atom first.
- In a molecule with bridges, such as camphor, bonds can cross. The console tells you. Look at the drawing before you use it.
- It cannot show the turn of an allene, such as `CC=C=CC`. The list says that the turn is not known.
- It does not know a name. `aspirin` in place of SMILES is a mistake.

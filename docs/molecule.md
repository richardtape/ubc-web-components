# Molecules

The element `ubc-molecule` draws a molecule from SMILES. SMILES is a line of text that says which atoms join. The page shows the drawing, its name and formula, and a list of the same facts in words.

Molecules need a second package, `ubc-web-components-content`. [Install and serve](#serve) says what to do.

[Limits, and what is not tested](#limits) says what it cannot draw.

## When not to use it {#not}

- Do not use it for a reaction. Write that with `\ce{…}` in [ubc-formula](formula.md#chemistry).
- Do not use it for a formula in a sentence, such as H2O. Write that in HTML with `<sub>`.
- Do not use it to let a student draw a molecule, or press an atom. It only shows molecules.
- Do not use it for a protein or a shape in three dimensions. A molecule has at most 150 atoms.

## Install and serve {#serve}

1. Install both packages: `npm install ubc-web-components ubc-web-components-content`.
2. Serve the core at `/ui`, and this package at `/ui/content`. This is for an Express server.

```
const app = express()
app.use('/ui', express.static(assetsDir))
app.use('/ui/content', express.static(contentDir))
```

3. Put these lines in the `head` of each page that has a molecule.

```html
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
```

Compress the files that you serve. Express does not do it by itself. The package `compression` does it, or the server in front of your app. The file that draws molecules is 1.1 MB, and about 360 KB when it is compressed.

Always load `content.css`. Without it, a drawing has no styles, and words for a screen reader show on the page.

## The smallest example {#smallest}

Write SMILES in the element, and always write `name`. A screen reader says the name in place of the drawing.

```html
<ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>
```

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

## Where the molecule is drawn {#draw}

Draw on the server when the server has the text. The page then shows the molecule without a script.

- `await molecule(smiles, options)` gives the HTML of one molecule. The options have the names of the [attributes](#attributes), and `name` is required.
- `await drawIn(html)` draws each `ubc-molecule` and each `ubc-formula` in a text, and leaves the rest of the text as it is. On the element, it keeps the attributes that it knows, and the console names the others.

For `drawIn`, put only the SMILES between the tags. It can stand on a line of its own. A space inside the SMILES is a mistake.

```html
<ubc-molecule name="Acetylcholine" look="beside" describe="It carries a signal from a nerve to a muscle.">CC(=O)OCC[N+](C)(C)C</ubc-molecule>
```

Give `drawIn` whole HTML that starts outside a tag. It draws nothing in a comment, in a script or in the value of an attribute.

Always write `await`. Put the HTML in the page as it is. Do not escape it.

```
// Always write `await`. Put the HTML in the page as it is, and do not escape it.
const aspirin = await molecule('CC(=O)Oc1ccccc1C(=O)O', { name: 'Aspirin', look: 'board', mark: '2-4' })
// drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
const reading = await drawIn('<h2>In coffee</h2><ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>')
```

Draw in the browser only for text that arrives later, such as the answer of a tutor. The browser then loads the large file, one time. A page with only drawings of the server never loads it.

arrives.js:

```js
// Text that arrives later, such as the answer of a tutor. The browser draws it.
await customElements.whenDefined('ubc-molecule')
const answer = document.querySelector('#answer')

answer.addEventListener('ubc-drawn', (event) => {
  if (!event.detail.ok) console.warn(event.detail.message)
})

const molecule = document.createElement('ubc-molecule')
molecule.setAttribute('name', 'Acetic acid')
molecule.source = 'CC(=O)O'
answer.append(molecule)
```

## The three looks {#looks}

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

With `data-molecules="beside"`, only the script opens a short list, because the server does not know the look around a molecule. To have it open from the start, write `look="beside"` or `open` on the molecule itself.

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

## Molecules in a question {#choices}

Put a molecule in each `<label>` of a [ubc-choice](ubc-choice.md). You add no class and no styles.

- Write `brief`. Without it, the label holds a list to open, and a press on that list is not an answer.
- Write a letter in `<b>` before the molecule. Then people can talk about “B”.
- Write `data-molecules` on the `ubc-choice` to change the look of all choices.

```html
<label><input type="radio" name="ketone" value="b"> <b>B</b> <ubc-molecule name="Molecule B" brief describe="Three carbons in a chain. The middle carbon has a double bond to an oxygen.">CC(C)=O</ubc-molecule></label>
```

### Molecules in the choices of a quiz

[Example: Molecules in the choices of a quiz](examples/molecule/choices.html)

choices.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Which molecule is it?, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Ada Lee">
    <h1>Which molecule is it?</h1>
    <p>Answer both questions.</p>
    <form method="post" action="sent.html">
      <!-- Each name is only a letter, and each describe says what the drawing shows. No name says what the molecule is. -->
      <ubc-choice name="ketone" required>
        <fieldset>
          <legend><h2>Which of these is a ketone?</h2></legend>
          <label><input type="radio" name="ketone" value="a"> <b>A</b> <ubc-molecule name="Molecule A" brief describe="Three carbons in a chain. An end carbon has a double bond to an oxygen.">CCC=O</ubc-molecule></label>
          <label><input type="radio" name="ketone" value="b"> <b>B</b> <ubc-molecule name="Molecule B" brief describe="Three carbons in a chain. The middle carbon has a double bond to an oxygen.">CC(C)=O</ubc-molecule></label>
          <label><input type="radio" name="ketone" value="c"> <b>C</b> <ubc-molecule name="Molecule C" brief describe="Three carbons in a chain. The middle carbon has a single bond to an OH.">CC(C)O</ubc-molecule></label>
          <label><input type="radio" name="ketone" value="d"> <b>D</b> <ubc-molecule name="Molecule D" brief describe="A carbon joins a CH3. It has a double bond to one oxygen, and a single bond to a second oxygen. The second oxygen joins another CH3.">COC(C)=O</ubc-molecule></label>
        </fieldset>
      </ubc-choice>
      <ubc-choice name="base" required data-molecules="board">
        <fieldset>
          <legend><h2>Which of these is the strongest base in water?</h2></legend>
          <label><input type="radio" name="base" value="a"> <b>A</b> <ubc-molecule name="Molecule A" brief describe="Two carbons in a chain. The second has a double bond to an oxygen, and a single bond to an OH.">CC(=O)O</ubc-molecule></label>
          <label><input type="radio" name="base" value="b"> <b>B</b> <ubc-molecule name="Molecule B" brief describe="Two carbons in a chain. The second has a single bond to an OH.">CCO</ubc-molecule></label>
          <label><input type="radio" name="base" value="c"> <b>C</b> <ubc-molecule name="Molecule C" brief describe="Two carbons in a chain. The second has a single bond to an NH2.">CCN</ubc-molecule></label>
          <label><input type="radio" name="base" value="d"> <b>D</b> <ubc-molecule name="Molecule D" brief describe="An oxygen with a chain of two carbons on each side.">CCOCC</ubc-molecule></label>
        </fieldset>
      </ubc-choice>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

### After the answer is marked

[Example: After the answer is marked](examples/molecule/marked.html)

marked.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your result, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Ada Lee">
    <h1>Your result</h1>
    <ubc-choice name="ketone">
      <fieldset disabled>
        <legend><h2>Which of these is a ketone?</h2></legend>
        <p data-mark="wrong">Not right.</p>
        <label><input type="radio" name="ketone" value="a" checked> <b>A</b> <ubc-molecule name="Molecule A" brief describe="Three carbons in a chain. An end carbon has a double bond to an oxygen.">CCC=O</ubc-molecule> <small data-mark="wrong">You chose this. It is not right.</small></label>
        <label><input type="radio" name="ketone" value="b"> <b>B</b> <ubc-molecule name="Molecule B" brief describe="Three carbons in a chain. The middle carbon has a double bond to an oxygen.">CC(C)=O</ubc-molecule> <small data-mark="right">Right, and you did not choose it.</small></label>
        <label><input type="radio" name="ketone" value="c"> <b>C</b> <ubc-molecule name="Molecule C" brief describe="Three carbons in a chain. The middle carbon has a single bond to an OH.">CC(C)O</ubc-molecule></label>
        <label><input type="radio" name="ketone" value="d"> <b>D</b> <ubc-molecule name="Molecule D" brief describe="A carbon joins a CH3. It has a double bond to one oxygen, and a single bond to a second oxygen. The second oxygen joins another CH3.">COC(C)=O</ubc-molecule></label>
      </fieldset>
    </ubc-choice>
    <h2>Why it is B</h2>
    <p>A ketone has a carbon with a double bond to an oxygen, and that carbon joins two other carbons. That carbon and its oxygen are marked here.</p>
    <ubc-molecule name="Acetone" look="beside" mark="2 4" describe="In molecule A, that carbon joins only one other carbon, and a hydrogen. That is an aldehyde.">CC(C)=O</ubc-molecule>
  </ubc-app>
</body>
</html>
```

## Keep an answer secret {#secret}

The element shows many facts by itself, and each one can be the answer of your question. Before you send the page, look at each of these:

| What tells it | When it gives the answer | What to do |
|---|---|---|
| `name` | “Which of these is acetone?” | Write `name="Molecule B"`. A screen reader says the name, also when nobody sees it. |
| The formula | “What is the formula?” | Write `caption="name"`, or `brief`. |
| The list in words | “How many hydrogens does it have?” | Write `brief` and `describe`. Without `describe`, a screen reader still gets the list. |
| `stereo` | “Is this (R) or (S)?” | Leave it out. The drawing still has its wedges. |
| `mark` | “Which group makes it an acid?” | Leave it out, and show it after the answer. |
| `describe` | “What is the marked group called?” | Say what the drawing shows: “a double bond to an oxygen”, not “a ketone”. |
| The SMILES | A student can search for it | In a quiz, make the drawing with `molecule()` on the server. Then no form can go wrong, and the SMILES is not in the page. Only a SMILES with a mistake shows, so look at each drawing first. |

Give the same facts to each person. When `describe` takes the place of the list, it must say all that the drawing shows and the question needs.

```html
<ubc-molecule name="The molecule of question 2" brief describe="A benzene ring. At position 1 it has a carbon with a double bond to an oxygen. At position 3 it has an oxygen, and then one more carbon. At position 4 it has an OH. No other hydrogen is drawn.">COc1cc(C=O)ccc1O</ubc-molecule>
```

### A marked group, and a formula that stays secret

[Example: A marked group, and a formula that stays secret](examples/molecule/question.html)

question.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Functional groups, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Ada Lee">
    <h1>Functional groups</h1>
    <p>Answer both questions.</p>
    <form method="post" action="sent.html">
      <ubc-choice name="group" required>
        <fieldset>
          <legend><h2>Water slowly breaks aspirin apart at the marked group. What is this group called?</h2></legend>
          <ubc-molecule name="Aspirin" mark="2-4">CC(=O)Oc1ccccc1C(=O)O</ubc-molecule>
          <label><input type="radio" name="group" value="ether"> Ether</label>
          <label><input type="radio" name="group" value="ester"> Ester</label>
          <label><input type="radio" name="group" value="ketone"> Ketone</label>
          <label><input type="radio" name="group" value="acid"> Carboxylic acid</label>
        </fieldset>
      </ubc-choice>
      <ubc-choice name="formula" required>
        <fieldset>
          <legend><h2>What is the molecular formula of this molecule?</h2></legend>
          <!-- brief takes away the formula and the list, because both would give the answer. describe says what the drawing shows. -->
          <ubc-molecule name="The molecule of question 2" brief describe="A benzene ring. At position 1 it has a carbon with a double bond to an oxygen. At position 3 it has an oxygen, and then one more carbon. At position 4 it has an OH. No other hydrogen is drawn.">COc1cc(C=O)ccc1O</ubc-molecule>
          <label><input type="radio" name="formula" value="a"> C<sub>8</sub>H<sub>6</sub>O<sub>3</sub></label>
          <label><input type="radio" name="formula" value="b"> C<sub>7</sub>H<sub>8</sub>O<sub>3</sub></label>
          <label><input type="radio" name="formula" value="c"> C<sub>8</sub>H<sub>8</sub>O<sub>3</sub></label>
          <label><input type="radio" name="formula" value="d"> C<sub>8</sub>H<sub>10</sub>O<sub>3</sub></label>
        </fieldset>
      </ubc-choice>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

Keep the right answer itself on the server. [ubc-choice](ubc-choice-build.md#secret) says why.

## The settings {#settings}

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

With `hydrogens`, the drawing has a letter and a line for each hydrogen, when there is room. In a crowded molecule there is none: tert-butanol, `CC(C)(C)O`, keeps its short form. So do neopentane and adamantane. The console then says that `hydrogens` does nothing.

A SMILES such as `CC=N` does not say on which side the hydrogen of the nitrogen is. With `hydrogens`, that double bond has two crossed lines.

### What people see beside it {#caption}

Write any of `name`, `formula` and `describe` in `caption`, with a space between them, or `none`. Without it, all three show. With `brief`, none of them shows.

```html
<ubc-molecule name="Acetaminophen" look="board" brief caption="name" mark="2-4" describe="A benzene ring has an OH. On the opposite side, an NH joins the ring to a carbon. That carbon has a double bond to an oxygen, and joins a CH3. The NH, that carbon and its oxygen are marked.">CC(=O)Nc1ccc(O)cc1</ubc-molecule>
```

A `caption` only changes what people see. A screen reader still gets the `name` and `describe`.

## For people who cannot see it {#describe}

- The list names each atom, its hydrogens, its charge and the atoms that it joins. A program makes it from the SMILES, and the page says so.
- Write `describe` to say what matters in the drawing. Everybody sees it, unless you write `brief` or `caption`.
- With `brief`, a screen reader gets `describe`. Without `describe`, it gets the whole list, which is long in a choice.

## Wrong SMILES {#wrong}

The reader sees one sentence with a reason, and then what was written. The rest of the page stays as it is. The event `ubc-drawn` then has `ok: false`, and the reason in `message`.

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

## Reference {#reference}

### Attributes {#attributes}

For an attribute that is on or off, write the name alone.

| Name | Value | What it does |
|---|---|---|
| `name` | text | What a person calls it. Every molecule needs one. |
| `describe` | text | What the drawing means, in words. |
| `brief` | on or off | There is no list to open, and no caption. It is for a label, a button or a projector. |
| `look` | `figure`, `board` or `beside` | With no look, it has the one of `data-molecules` around it, or `figure`. |
| `mark` | numbers, such as `2-4 7` | Puts a band around these atoms. |
| `hydrogens` | on or off | Draws every hydrogen, when there is room for them. |
| `stereo` | on or off | Writes (R), (S), (E) and (Z). |
| `colors` | on or off | Gives elements such as oxygen a colour. |
| `caption` | any of `name formula describe`, or `none` | What people see beside the drawing. The default is all three, and `none` with `brief`. |
| `open` | on, or `open="false"` | The list in words starts open. `open="false"` keeps it closed in `beside`. |

### Property {#properties}

`source` is the SMILES as text. Set it in a script, and the element draws again. It is empty when the server made the drawing.

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Data | When it happens |
|---|---|---|
| `ubc-drawn` | `{ ok, message }` | The browser drew the molecule, or the message for a wrong source. A drawing of the server sends none. |
| `ubc-refit` | `null` | It needs more or less space than before. [ubc-stage](ubc-stage.md) uses this. |

### Named values {#values}

Set them in your own stylesheet, on `:root` or on any element around the molecules. Without a change, each one follows the look and the colours of the page.

| Name | What it sets |
|---|---|
| `--ubc-molecule-size` | The length of one bond. It is never less than 1.2875rem, and never less than 20.6px, so that people can read the letters. With `stereo`, the least is 1.6375rem and 26.2px, because its letters are smaller. A drawing that is too wide for its place shrinks. One that is wider than 28 bonds always has the least length, except on a stage. |
| `--ubc-molecule-line` | The colour of the bonds |
| `--ubc-molecule-line-width` | How wide the line of a bond is, in units of the drawing. A bond is 24 units long, so `2px` is a twelfth of its length. |
| `--ubc-molecule-label` | The colour of the letters |
| `--ubc-molecule-ground` | The colour behind the drawing and its words. It does nothing in a label, a button, a link or a `summary`. |
| `--ubc-molecule-mark` | The colour of the band around marked atoms |
| `--ubc-molecule-mark-edge` | The colour of the edge of that band |

In a main button and in a filled answer, the drawing has the colour of the words there. A mark is then only an edge, in dashes.

When you change a colour, keep the letters at 4.5 to 1 against what is behind them, and the lines at 3 to 1.

## Limits, and what is not tested {#limits}

- No person has tried them with a real screen reader yet, and nobody has seen them on a real projector.
- A SMILES has at most 300 characters, and a molecule at most 150 atoms.
- In a cell of a table, a wide molecule needs a box that scrolls around the table. [ubc-table](ubc-table.md) has one. A long molecule in a CSS grid needs columns of `minmax(0, 1fr)`, because `1fr` alone grows with it.
- It does not draw reactions, a circle in benzene, or groups written as CH3.
- It refuses what it cannot draw right, and says why. One example is a net of very many small rings, or an atom that joins more than 8 others. Another is a trans double bond in a ring of fewer than 8 atoms.
- It refuses a sulfur or a phosphorus that has `@` and no atom before it, as in `[S@](C)(=O)CC`. Programs do not agree on what that means. Write another atom first.
- In a molecule with bridges, such as camphor, bonds can cross. The console says so. Look at the drawing before you use it.
- It cannot show the turn of an allene, such as `CC=C=CC`. The list says that the turn is not known.
- When `hydrogens` would cover a part of the drawing or hide a wedge, it draws the molecule without them, and the console says so.
- It does not know a name. `aspirin` in place of SMILES is a mistake.
- Without `await`, the page shows `[object Promise]`. When you escape the result, the page shows HTML as text.

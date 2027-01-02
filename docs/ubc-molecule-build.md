# Molecules: build with it `ubc-molecule`

## The smallest example {#smallest}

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

Load `content.css` on each page that has one, also when your server draws it.

## Layouts {#layouts}

### The three looks {#looks}

`look` is `figure`, `board` or `beside`. The default is `figure`.

## Data and events {#data}

### The settings {#settings}

`name` is what a person calls the molecule. Every molecule needs one.

### Mark a part {#mark}

`mark="2-4 7"` puts a band around atoms 2, 3, 4 and 7.

### (R), (S), (E) and (Z) {#stereo}

With `stereo`, the drawing and the list have these letters.

### Colours {#colors}

With `colors`, oxygen, nitrogen and other elements have a colour. The letters stay.

### Every hydrogen {#hydrogens}

With `hydrogens`, the drawing has each hydrogen, when there is room.

### What people see beside it {#caption}

Write any of `name`, `formula` and `describe` in `caption`, or `none`.

## What your server does {#server}

### Serve the files {#serve}

Serve the folder `assetsDir` at `/ui`. It also has the files for maths, molecules and diagrams, at `/ui/content`.

### Where the molecule is drawn {#draw}

`await molecule(smiles, options)` and `await drawIn(html)` draw on your server, and the browser draws what arrives later.

### Molecules in a question {#choices}

Put a molecule in each `<label>` of a [ubc-choice](ubc-choice.md). Write `brief` and `describe`.

### Keep an answer secret {#secret}

The element shows many facts by itself, and each one can be the answer of your question.

## When things go wrong {#wrong}

For wrong SMILES, the reader sees one sentence with a reason, and then what was written.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

### Your own words {#describe}

Write `describe` to say what matters in the drawing. With `brief` and no `describe`, a screen reader gets the whole list.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

A molecule that your server drew shows without the script.

## Limits {#limits}

A SMILES has at most 300 characters, and a molecule at most 150 atoms.

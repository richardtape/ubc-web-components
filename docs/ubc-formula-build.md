# Maths and chemical equations: build with it `ubc-formula`

## The smallest example {#smallest}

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

Load `content.css` on each page that has one, also when your server draws it.

## Layouts {#layouts}

### The three looks {#looks}

`look` is `lines`, `textbook` or `board`. The default is `lines`.

### Wide equations {#wide}

A wide equation scrolls in its own box.

## Data and events {#data}

### Numbers and links {#numbers}

Write `block` and `number`, and a link can go to the equation.

### Chemistry {#chemistry}

Write a formula or a reaction with `\ce{…}`. Write a unit with `\pu{…}`.

## What your server does {#server}

### Serve the files {#serve}

Serve the folder `assetsDir` at `/ui`. It also has the files for maths, molecules and diagrams, at `/ui/content`.

### Where the maths is drawn {#draw}

`await formula(latex, options)` and `await drawIn(html)` draw on your server, and the browser draws what arrives later.

## When things go wrong {#wrong}

For wrong LaTeX, the reader sees one sentence, and then what was written.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

### Your own words {#describe}

With `describe`, you add your own words after the maths. Only a screen reader gets them.

### Maths in a name {#names}

Always write `describe` for maths in a choice, a button or a link.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

Maths that your server drew shows without the script.

## Limits {#limits}

A source has at most 2,000 characters.

# Diagrams: build with it `ubc-diagram`

## The smallest example {#smallest}

### A flowchart with a name

[Example: A flowchart with a name](examples/diagram/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>How a request is answered, Web systems</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Web systems">
    <h1>How a request is answered</h1>
    <ubc-diagram name="How a request is answered">
flowchart TD
  A([Request arrives]) --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]
  C --> E[(Database)]
  E --> F[Send the page]
    </ubc-diagram>
  </ubc-app>
</body>
</html>
```

Load `content.css` on each page that has one, also when your server draws it.

## Layouts {#layouts}

### The three looks {#looks}

`look` is `figure`, `key` or `board`. The default is `figure`.

## Data and events {#data}

### Settings {#settings}

Write a setting on the element, or give it to `diagram()`.

### Name and description {#name}

`name` is what a person calls the diagram. `describe` says what the drawing means.

### You are here {#current}

`current="B"` marks the box where the reader is.

### Direction {#direction}

`direction` is `down`, `up`, `right` or `left`. It changes the way a flowchart runs.

### A narrow place {#narrow}

With `fit="scroll"`, a wide flowchart keeps its form, and scrolls in its own box.

### The list in words {#words}

The element writes the diagram as a list, and names it “Read as text”. With `brief`, there is no list to open. A screen reader then gets `describe`, or the whole list when there is none.

### The three marks {#marks}

`:::important`, `:::warning` and `:::quiet` make one box stand out.

### What to write in Mermaid {#write}

It draws five kinds of diagram: flowchart, sequence, state, class and entity relationship.

### Flowchart {#flowchart}

Start with `flowchart TD` for down, or `flowchart LR` for right.

### Sequence {#sequence}

Start with `sequenceDiagram`.

### State {#state}

Start with `stateDiagram-v2`.

### Class {#class}

Start with `classDiagram`.

### Entity relationship {#er}

Start with `erDiagram`.

## What your server does {#server}

### Serve the files {#serve}

Serve the folder `assetsDir` at `/ui`. It also has the files for maths, molecules and diagrams, at `/ui/content`.

### Where the diagram is drawn {#draw}

`await diagram(source, options)` and `await drawIn(html)` draw on your server, and the browser draws what arrives later.

## When things go wrong {#wrong}

For a mistake in the text, the reader sees one sentence, and then what was written.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

A diagram that your server drew shows without the script, with its words.

## Limits {#limits}

A text has at most 10,000 characters, 200 boxes, 300 arrows and 10 levels of groups.

### What is not tested {#tested}

Nobody has tried it on a real phone or in a real Safari yet.

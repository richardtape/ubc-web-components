# Diagrams: build with it `ubc-diagram`

## The smallest example {#smallest}

Put this line in the `head` of each page that has a diagram, beside the lines for `theme.css` and `ubc.js`. `ubc.js` loads the script of the element, so you write no other line.

```html
<link rel="stylesheet" href="/ui/content/content.css">
```

Always load `content.css`. Without it, a drawing of the server has no styles. When the script comes, it adds the stylesheet and the console tells you. The page can jump then.

Write Mermaid in the element. Give each diagram a `name` that a person knows.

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

Put a diagram in a `div`, a `figure` or an `li`. Never put it in a `p`. The browser ends the `p` before the drawing, and the drawing loses its styles.

## Layouts {#layouts}

A diagram has three looks.

### The three looks {#looks}

A look changes how a diagram is painted. The text and the words stay the same. The default is `figure`.

| Look | What it is | Use it for |
|---|---|---|
| `figure` | Thin outlines and soft corners. The name is below, and the list is closed. | Readings, chat, most pages |
| `key` | Each box has a number, the same as in the list. The list is open, and beside the drawing when there is room. | Long diagrams, lessons |
| `board` | Solid boxes, thick lines, and a large name on top | A projector, one main diagram |

Choose a look for one diagram with the attribute `look`.

```html
<ubc-diagram name="How a request is answered" look="key" current="B">
```

Choose a look for a page, or a part of it, with `data-diagrams` on any element around the diagrams. This also reaches diagrams that a model writes.

```html
<div data-diagrams="key">
```

The nearest one wins. So a page can be `figure`, and its main diagram `board`.

### One flowchart in the three looks

[Example: One flowchart in the three looks](examples/diagram/looks.html)

looks.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Three looks of one diagram, Web systems</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Web systems">
    <h1>Three looks of one diagram</h1>
    <p>The text of each diagram is the same. Only the look is different. The reader is at the question about the token.</p>

    <h2>Figure</h2>
    <p>Thin outlines and soft corners. The name is below, and the list in words is closed.</p>
    <ubc-diagram name="How a request is answered" look="figure" current="B">
flowchart TD
  A([Request arrives]):::quiet --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]:::warning
  C --> E[(Database)]:::important
  E --> F[Send the page]
    </ubc-diagram>

    <h2>Key</h2>
    <p>Each box has a number, the same as in the list. The list is open.</p>
    <ubc-diagram name="How a request is answered" look="key" current="B">
flowchart TD
  A([Request arrives]):::quiet --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]:::warning
  C --> E[(Database)]:::important
  E --> F[Send the page]
    </ubc-diagram>

    <h2>Board</h2>
    <p>Solid boxes and thick lines, with a large name on top.</p>
    <ubc-diagram name="How a request is answered" look="board" current="B">
flowchart TD
  A([Request arrives]):::quiet --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]:::warning
  C --> E[(Database)]:::important
  E --> F[Send the page]
    </ubc-diagram>
  </ubc-app>
</body>
</html>
```

### A long flowchart with groups, in the key look

[Example: A long flowchart with groups, in the key look](examples/diagram/lesson.html)

lesson.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>What happens to your answer, Web systems</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Web systems" person="Ada Lee">
    <h1>What happens to your answer</h1>
    <p>Follow one answer from the browser to storage. Say the number of a box when you ask about it.</p>
    <div data-diagrams="key">
      <ubc-diagram name="The path of one answer" current="b4" describe="The browser posts the answer. The server checks the session, the deadline and the length, and then saves it. Storage keeps a copy.">
flowchart LR
  subgraph client [Browser]
    a1[Student writes an answer] --> a2{Is it empty?}
    a2 -->|yes| a3[Show a message]
    a3 --> a1
    a2 -->|no| a4[Post the form]
  end
  subgraph server [Server]
    b1[Read the session] --> b2{Signed in?}
    b2 -->|no| b3[Go to sign-in]:::warning
    b2 -->|yes| b4{Before the deadline?}
    b4 -->|no| b5[Mark as late]
    b4 -->|yes| b6[Mark as on time]
    b5 --> b7[Check the length]
    b6 --> b7
    b7 --> b8{Too long?}
    b8 -->|yes| b9[Refuse with a reason]:::warning
    b8 -->|no| b10[Save the answer]:::important
  end
  subgraph store [Storage]
    c1[(Answers)] --> c2[Copy to the backup]:::quiet
    c2 --> c3[(Backup)]:::quiet
  end
  a4 --> b1
  b9 -.-> a3
  b10 --> c1
  c1 ==> d1[Show Saved]
  d1 --> d2([Done])
      </ubc-diagram>
    </div>
  </ubc-app>
</body>
</html>
```

### A sequence, classes and a database in a reading

[Example: A sequence, classes and a database in a reading](examples/diagram/reading.html)

[reading.html](code/diagram/source/reading.html.txt): the whole file, 2,453 characters.

### A projector page {#projector}

On a projector page, write `brief` and `describe`. Put the diagram directly in the [ubc-stage](ubc-stage.md), and not in another element. The drawing then fills the free room, in a window of at least 48rem by 30rem.

```html
<ubc-diagram name="The states of a process" look="board" brief current="Blocked" describe="The scheduler starts a Ready process, and it is Running. A Running process goes back to Ready when its time is up, or it waits and is Blocked. A Blocked process becomes Ready when its data is here.">
```

When a drawing there has words smaller than 24 pixels, the element warns that it has too many boxes. Use fewer boxes.

### A state diagram on a projector page

[Example: A state diagram on a projector page](examples/diagram/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The states of a process, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Why can a Blocked process not go straight to Running?</h1>

    <ubc-diagram name="The states of a process" look="board" brief current="Blocked" describe="The scheduler starts a Ready process, and it is Running. A Running process goes back to Ready when its time is up, or it waits and is Blocked. A Blocked process becomes Ready when its data is here.">
stateDiagram-v2
  direction LR
  Ready --> Running: start
  Running --> Ready: time is up
  Running --> Blocked: wait
  Blocked --> Ready: data is here
    </ubc-diagram>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

### A narrow place {#narrow}

With `fit="turn"`, the default, a flowchart that is too wide is drawn downwards, with narrower boxes. With `fit="scroll"`, it keeps its form and scrolls in its own box.

Words are never smaller than the text of the page. A drawing that is still too wide scrolls in its own box. Only paper, and a [projector page](#projector) in a large window, can make a drawing smaller, so that all of it shows.

In a label, a button or a link, the element does not make the box of a wide drawing a stop. Some browsers still let a keyboard scroll it, and others do not. Use a diagram there that fits the narrowest window without scrolling.

### Change how it looks {#change}

Set a named value in your own stylesheet, on `:root` or on any element around the diagrams. There is one for the inside, the words and the edge of a box. Others are for the lines, the words outside a box, the colour behind the drawing, and a group. With no value, each one has the colour or the size of its look.

[The reference](ubc-diagram-reference.md#own-values) lists them, and [The look](look.md) shows how to set them. The colours of the Mermaid text do nothing.

## Data and events {#data}

The data is the Mermaid text, as text in the element. In a script, set `source`, and the element draws again. It is empty when the server made the drawing.

- `ubc-drawn` comes when the browser drew the diagram, or the message for a wrong source. Its `event.detail` is `{ ok, message }`. A drawing of the server sends none.
- `ubc-refit` comes when it needs more or less space than before. [ubc-stage](ubc-stage.md) uses this.

### Settings {#settings}

Write a setting on the element, or give it to `diagram()`. [The reference](ubc-diagram-reference.md#attributes) lists all of them. In a script, each one is also a property. The property of `words-first` is `wordsFirst`.

### Name and description {#name}

`name` is what a person calls the diagram. `describe` says what the drawing means, in your words. Do not write the answer of a question in it.

With no `name`, the element makes one, such as “Flowchart, 6 boxes”, and warns in the console.

`accTitle` and `accDescr` in the Mermaid text also give a name and a description. The attributes win.

When a student or a model wrote the Mermaid text, write `name` and `describe` yourself. Without them, the words of that text show as the name and the description, and look like yours.

### You are here {#current}

`current="B"` marks the box where the reader is. Use the id of the box in the Mermaid text. The box says “Here”, and the list says “you are here”. In `figure` and `key`, the box is also filled. In `board`, it has a thick edge, because the other boxes are filled.

In a script, write `element.current = 'B'`. An id that is not in the diagram gives a warning. So does any `current` on a sequence, which has no such box.

### Direction {#direction}

`direction` is `down`, `up`, `right` or `left`. It changes the way a flowchart runs, whatever the text says. Other kinds give a warning.

### The list in words {#words}

The element writes the diagram as a list, and names it “Read as text”. The list comes from the Mermaid text. No person checks it.

- `open` shows the list at the start. `open="false"` keeps it closed in the `key` look.
- `words-first` puts the words before the drawing.
- `brief` gives no list to open. Use it in a button, a choice or a projector page. Write `describe` too. Without it, a screen reader gets the whole list.
- `caption="false"` hides the name that people see. With `brief`, nobody sees the name, unless you write `caption`.

When a part of a diagram has no form in words, the reader sees the Mermaid text in place of the list. The list never has a part missing.

```html
<ubc-diagram name="The classes of the quiz program" words-first>
```

### The three marks {#marks}

A mark makes one box stand out, or one group. Write it after the box in the Mermaid text. For a group, write `class server warning` on a line of its own, after the group. A group of classes cannot have a mark.

- `:::important` is for the box that matters most.
- `:::warning` is for an error or a danger.
- `:::quiet` is for a box that matters less.

Each mark has its own edge or sign as well as a colour, and the list says it. A flowchart, a state diagram, classes and a database can have marks. A sequence cannot.

```
flowchart TD
A([Request arrives]):::quiet --> B{Token valid?}
B -->|yes| C[Read the class list]
B -->|no| D[Send 401]:::warning
C --> E[(Database)]:::important
E --> F[Send the page]
```

### What to write in Mermaid {#write}

The first line says which kind it is. The next five parts have the signs of each kind. They show the text as Mermaid reads it. In HTML, write `&lt;` for each `<`, such as `Animal &lt;|-- Dog`.

Text that arrives later is written in the same way. This is the start of an answer from a tutor, which the browser draws.

```html
<div id="answer" data-diagrams="figure">
<p>The server does not call your browser. The page asks again and again. This is called polling.</p>
<ubc-diagram name="How the page asks for feedback">
sequenceDiagram
participant S as Your page
participant P as Server
participant D as Database
S->>P: Send answer
P->>D: Save it
```

### Flowchart {#flowchart}

- Start with `flowchart TD` for down, or `flowchart LR` for right.
- Write `A[Read the list]` for a step, and `B{Token valid?}` for a question.
- Write `C([Done])` for a start or an end, and `D[(Database)]` for a store.
- Write `E@{ shape: doc, label: "Report" }` for a document.
- Write `A --> B` for an arrow, and `B -->|yes| C` for an arrow with words.
- Write `-.->` for a dotted arrow, and `==>` for a thick one.
- Write `subgraph server [Server]`, the boxes, and then `end` for a group.

The list says these meanings, as in “Database (a store)”. It also says documents, a comment, a person, a cloud, a browser, a terminal and a folder.

It names these signs too: a small circle, a filled circle, a circle in a circle, and a circle with a cross. It also names a bar, an hourglass, a lightning bolt, an anchor and a choice.

All other shapes are only looks, such as an ordinary circle, a hexagon or a slanted box. The list does not say them. When such a shape means something, write that in the words of the box.

### Sequence {#sequence}

- Start with `sequenceDiagram`.
- Name each part with `participant S as Student`.
- Write `S->>P: Send answer` for a message, and `P-->>S: Saved` for a reply.
- Write `loop`, `alt` with `else`, `opt` or `par` for a part. Close it with `end`.
- Write `Note over S,P: The page stays open` for a note.
- Write `activate P` and `deactivate P` to show when a part works.

### State {#state}

- Start with `stateDiagram-v2`.
- Write `[*] --> Ready` for the start, and `Running --> [*]` for the end.
- Write `Ready --> Running: start` for a change, with its cause.
- Write `state Busy {`, the states inside it, and then `}`.
- Write `state Check <<choice>>` for a choice, before the arrows that use it. The list says it, and also `<<fork>>` and `<<join>>`.

### Class {#class}

- Start with `classDiagram`.
- Write `class Dog {`, one member on each line, and then `}`.
- Start a member with `+` for public, `-` for private or `#` for protected.
- Write `Animal <|-- Dog` when a Dog is a kind of Animal.
- Write `Quiz "1" *-- "1..*" Question : has` for a part of a whole, with its numbers.

### Entity relationship {#er}

- Start with `erDiagram`.
- Write `CUSTOMER ||--o{ ORDER : places` for one customer and zero or more orders.
- Write `||` for one, `o|` for zero or one, `|{` for one or more, and `o{` for zero or more.
- Write `CUSTOMER {`, one field on each line such as `int id PK`, and then `}`.
- Write `PK`, `FK` or `UK` for a key. Write a comment in quotes after it.

## What your server does {#server}

It serves one folder, and draws the diagram of each text that it has.

### Serve the files {#serve}

1. Install the package: `npm install ubc-web-components`.
2. Serve the whole folder `assetsDir` at `/ui`. This is for an Express server.

```
const app = express()
app.use('/ui', express.static(assetsDir))
```

That folder also has the files for diagrams, at `/ui/content`. So there is no second folder to serve.

### Where the diagram is drawn {#draw}

Draw on the server when the server has the text. Import `diagram` and `drawIn` from `ubc-web-components/content`.

- `await diagram(source, options)` gives the HTML of one diagram.
- `await drawIn(html)` draws each `ubc-diagram` in a text, and leaves the rest of the text as it is. It also draws maths and molecules. On the element, it keeps the attributes that it knows, and the console names the others.

The options of `diagram` are `name`, `describe`, `brief`, `look`, `current`, `direction`, `fit`, `open`, `wordsFirst` and `caption`.

server.js:

```js
import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { diagram, drawIn } from 'ubc-web-components/content'

const app = express()
app.use('/ui', express.static(assetsDir))

app.get('/request.html', async (request, response) => {
  // Always write `await`. Put the HTML in the page as it is, and do not escape it.
  const figure = await diagram('flowchart TD\n  A([Request arrives]) --> B{Token valid?}', { name: 'The first check', look: 'key' })
  // drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
  const reading = await drawIn('<ubc-diagram name="The answer">flowchart LR\n  C[Read the list] --> D[Send the page]</ubc-diagram>')

  response.send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>A request</title>
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
<h1>A request</h1>
${figure}
${reading}`)
})

app.listen(process.env.PORT ?? 3000)
```

Always write `await`. Without it, the page shows `[object Promise]`. Put the HTML in the page as it is. When you escape it, the page shows HTML as text.

For `drawIn`, escape the Mermaid text inside each element, as for any HTML. Write `&amp;` for `&`, and `&lt;` for `<`. Each element must hold only text.

Give `drawIn` whole HTML that starts outside a tag. It draws nothing in a comment, in a script or in the value of an attribute.

A person can write a text that takes a long time to draw. So limit the length of a text before `drawIn`, and give the text of each person a call of its own.

A server and a browser make the same drawing from the same text.

### Text that arrives later {#later}

Draw in the browser only for text that arrives later, such as the answer of a tutor. For a text that the server has, it costs a large download, and the reader first sees the Mermaid text.

Make the element, set its `name` and its `source`, and add it when its text is complete. With half of a text, the reader sees a mistake that is not there.

Do not wait for `customElements.whenDefined` before the first element is in the page. Nothing loads the script before that, so the wait never ends.

## When things go wrong {#wrong}

For a mistake in the text, the reader sees one sentence, with the line of the mistake, and then what was written. The rest of the page stays as it is. When the browser draws it, the event `ubc-drawn` then has `ok: false` and the reason in `message`.

- Another kind of diagram, such as a Gantt chart or a pie chart, gives a sentence that names our five kinds.
- A drawing that is too large shows a sentence that says so, and the Mermaid text.
- When a file of the package does not load, the reader sees that, and the Mermaid text. A new `source` tries again. In Safari, only a new load of the page tries again.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- A keyboard can reach and scroll the box of a wide drawing, outside a label, a button or a link. The name of that box is the `name` of the diagram. A drawing that fits is no stop.
- When a diagram changes, a list that a person opened stays open, and the focus stays on it.
- A mark differs from a plain box without its colour, also in forced colours.
- At 320 px, with text of 200%, and with more space between letters, the page does not scroll sideways.

[A narrow place](#narrow) says what happens in a label, a button or a link.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

A diagram that your server drew shows without the script, with its look, and a person can open its list. A diagram that nobody drew shows as Mermaid text.

- With `data-diagrams="key"`, the diagram has the look, but the list stays closed. Write `look="key"` or `open` on the diagram to have it open.
- The script makes the box of a wide drawing a stop for the keyboard, and gives it a name. So load `ubc.js` also when your server draws all of the diagrams.

## Limits {#limits}

- `style`, `classDef`, `linkStyle`, `click`, `%%{init}%%` and front matter do nothing. Only a `title` in front matter counts, as the name. The console tells you, one time for each.
- HTML in a label shows as words.
- Words in a flowchart box are not bold, and the hand-drawn style of Mermaid does nothing.
- A text has at most 10,000 characters, 200 boxes, 300 arrows and 10 levels of groups. A class diagram has at most 500 `{`.
- A small circle, a bar and some other shapes show no words. The list has their words, and the element warns.

### What is not tested {#tested}

Nobody has tried it on a real phone or in a real Safari yet.

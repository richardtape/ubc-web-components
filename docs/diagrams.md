# Diagrams

The element `ubc-diagram` draws a diagram that is written in Mermaid. It gives the same facts in words too.

Diagrams need a second package, `ubc-web-components-content`. [Install and serve](#serve) says what to do.

It draws five kinds of diagram: flowchart, sequence, state, class and entity relationship.

## When not to use it {#not}

- Do not use it to compare numbers. Use [ubc-chart](ubc-chart.md).
- Do not use it for a short list of steps. Write an ordinary `ol`.
- Do not use it for boxes that people press. It has no buttons and no links.
- Do not use it when the exact place of each box matters. Use a picture, with words in `alt`.

## Install and serve {#serve}

1. Install both packages: `npm install ubc-web-components ubc-web-components-content`.
2. Serve the core at `/ui`, and this package at `/ui/content`. This is for an Express server.

```
const app = express()
app.use('/ui', express.static(assetsDir))
app.use('/ui/content', express.static(contentDir))
```

3. Put these lines in the `head` of each page that has a diagram.

```html
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
```

Always load `content.css`. Without it, a drawing of the server has no styles.

Load `content.js` also when your server draws all of the diagrams. It lets a keyboard scroll a wide drawing.

## The smallest example {#smallest}

Write Mermaid in the element. Give each diagram a `name` that a person knows.

```html
<ubc-diagram name="How a request is answered">
flowchart TD
A([Request arrives]) --> B{Token valid?}
B -->|yes| C[Read the class list]
B -->|no| D[Send 401]
C --> E[(Database)]
E --> F[Send the page]
</ubc-diagram>
```

Put a diagram in a `div`, a `figure` or an `li`. Never put it in a `p`. The browser ends the `p` before the drawing, and the drawing loses its styles.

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

## Where the diagram is drawn {#draw}

Draw on the server when the server has the text. The page then shows the diagram and its words without a script.

- `await diagram(source, options)` gives the HTML of one diagram.
- `await drawIn(html)` draws each `ubc-diagram` in a text, and leaves the rest of the text as it is. On the element, it keeps the attributes that it knows, and the console names the others.

The options of `diagram` are `name`, `describe`, `brief`, `look`, `current`, `direction`, `fit`, `open`, `wordsFirst` and `caption`.

Always write `await`. Put the HTML in the page as it is. Do not escape it.

```
// Always write `await`. Put the HTML in the page as it is, and do not escape it.
const figure = await diagram('flowchart TD\n  A([Request arrives]) --> B{Token valid?}', { name: 'The first check', look: 'key' })
// drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
const reading = await drawIn('<ubc-diagram name="The answer">flowchart LR\n  C[Read the list] --> D[Send the page]</ubc-diagram>')
```

For `drawIn`, escape the Mermaid text inside each element, as for any HTML. Write `&amp;` for `&`, and `&lt;` for `<`. Each element must hold only text.

Give `drawIn` whole HTML that starts outside a tag. It draws nothing in a comment, in a script or in the value of an attribute.

A person can write a text that takes a long time to draw. So limit the length of a text before `drawIn`, and give the text of each person a call of its own.

Draw in the browser only for text that arrives later, such as the answer of a tutor. The browser then loads a large script to draw it.

Add the element when its text is complete. With half of a text, the reader sees a mistake that is not there.

A server and a browser make the same drawing from the same text.

## The three looks {#looks}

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

With no script, `data-diagrams="key"` gives the look, but the list stays closed. Write `look="key"` or `open` to have it open.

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

reading.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A quiz on a course site, Web systems</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="/ui/content/content.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/ui/content/content.js"></script>
</head>
<body>
  <ubc-app name="Web systems">
    <h1>A quiz on a course site</h1>
    <p>A small course site has to know who you are, and it has to keep your answers. This reading shows both.</p>

    <h2>Sign in</h2>
    <p>The course site never gets your password. The sign-in service of the university checks it, and gives the site a code.</p>
    <ubc-diagram name="Sign in with the university service">
sequenceDiagram
  participant B as Browser
  participant C as Course site
  participant I as Sign-in service
  B->>C: Ask for the quiz
  C-->>B: Go to the sign-in service
  B->>I: Name and password
  I-->>B: Go back with a code
  B->>C: Bring the code
  C->>I: Exchange the code
  I-->>C: Who the person is
  C-->>B: Session cookie and the quiz
    </ubc-diagram>

    <h2>The classes</h2>
    <p>The program has a class for each thing that it works with. Two kinds of person use it.</p>
    <ubc-diagram name="The classes of the quiz program" words-first>
classDiagram
  class Person {
    +String name
    +String email
  }
  class Student {
    +int studentNumber
    +answer(question) void
  }
  class Instructor {
    +publish(quiz) void
  }
  class Quiz {
    +String title
    +Date closes
    +isOpen() bool
  }
  class Question {
    +String text
  }
  Person &lt;|-- Student
  Person &lt;|-- Instructor
  Instructor "1" --> "0..*" Quiz : writes
  Quiz "1" *-- "1..*" Question : has
    </ubc-diagram>

    <h2>The database</h2>
    <p>The database has one table for each kind of record. A foreign key points to a record in another table.</p>
    <ubc-diagram name="The tables of the quiz database">
erDiagram
  QUIZ ||--|{ QUESTION : contains
  QUESTION ||--o{ ANSWER : gets
  STUDENT ||--o{ ANSWER : writes
  QUIZ {
    int id PK
    string title
  }
  QUESTION {
    int id PK
    int quiz_id FK
    string text
  }
  STUDENT {
    int id PK
    string email UK "university address"
  }
  ANSWER {
    int id PK
    int question_id FK
    int student_id FK
    string text
  }
    </ubc-diagram>
  </ubc-app>
</body>
</html>
```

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

## Settings {#settings}

Write a setting on the element, or give it to `diagram()`.

### Name and description {#name}

`name` is what a person calls the diagram. `describe` says what the drawing means, in your words. Write `describe` for each diagram that matters.

With no `name`, the element makes one, such as “Flowchart, 6 boxes”, and warns in the console.

`accTitle` and `accDescr` in the Mermaid text also give a name and a description. The attributes win.

When a student or a model wrote the Mermaid text, write `name` and `describe` yourself. Without them, the words of that text show as the name and the description, and look like yours.

### You are here {#current}

`current="B"` marks the box where the reader is. Use the id of the box in the Mermaid text. The box is filled and says “Here”, and the list says “you are here”.

In a script, write `element.current = 'B'`. An id that is not in the diagram gives a warning.

### Direction {#direction}

`direction` is `down`, `up`, `right` or `left`. It changes the way a flowchart runs, whatever the text says. Other kinds give a warning.

### A narrow place {#narrow}

With `fit="turn"`, the default, a flowchart that is too wide is drawn downwards, with narrower boxes. With `fit="scroll"`, it keeps its form and scrolls in its own box.

Words are never smaller than the text of the page. A drawing that is still too wide scrolls in its own box.

### The list in words {#words}

The element writes the diagram as a list, and names it “Read as text”. The list comes from the Mermaid text. No person checks it.

- `open` shows the list at the start. `open="false"` keeps it closed in the `key` look.
- `words-first` puts the words before the drawing.
- `brief` gives no list to open. Use it in a button, a choice or a projector page. A screen reader then gets `describe`.
- `caption="false"` hides the name that people see. With `brief`, `caption` shows it.

When a part of a diagram has no form in words, the reader sees the Mermaid text in place of the list. The list never has a part missing.

```html
<ubc-diagram name="The classes of the quiz program" words-first>
```

On a projector page, write `brief` and `describe`.

```html
<ubc-diagram name="The states of a process" look="board" brief current="Blocked" describe="The scheduler starts a Ready process, and it is Running. A Running process goes back to Ready when its time is up, or it waits and is Blocked. A Blocked process becomes Ready when its data is here.">
```

When a drawing there has words smaller than 24 pixels, the element warns that it has too many boxes. Use fewer boxes.

## The three marks {#marks}

A mark makes one box stand out, or one group. Write it after the box in the Mermaid text. For a group, write `class server warning` on a line of its own, after the group. A group of classes cannot have a mark.

- `:::important` is for the box that matters most.
- `:::warning` is for an error or a danger.
- `:::quiet` is for a box that matters less.

Each mark has its own edge or sign as well as a colour, and the list says it. A flowchart, a state diagram, classes and a database can have marks. A sequence cannot.

```
A([Request arrives]):::quiet --> B{Token valid?}
B -->|yes| C[Read the class list]
B -->|no| D[Send 401]:::warning
C --> E[(Database)]:::important
E --> F[Send the page]
```

## What to write in Mermaid {#write}

### Flowchart {#flowchart}

- Start with `flowchart TD` for down, or `flowchart LR` for right.
- Write `A[Read the list]` for a step, and `B{Token valid?}` for a question.
- Write `C([Done])` for a start or an end, and `D[(Database)]` for a store.
- Write `E@{ shape: doc, label: "Report" }` for a document.
- Write `A --> B` for an arrow, and `B -->|yes| C` for an arrow with words.
- Write `-.->` for a dotted arrow, and `==>` for a thick one.
- Write `subgraph server [Server]`, the boxes, and then `end` for a group.

The list says these meanings, as in “Database (a store)”. It also says a comment, a person, a cloud, a browser, a terminal and a folder.

All other shapes are only looks, such as a circle, a hexagon or a slanted box. The list does not say them. When such a shape means something, write that in the words of the box.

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

## Your own colours and sizes {#colours}

Set these named values in your own stylesheet. The colours of the Mermaid text do nothing.

| Name | What it sets |
|---|---|
| `--ubc-diagram-box` | The inside of a box |
| `--ubc-diagram-box-text` | The words in a box |
| `--ubc-diagram-edge` | The edge of a box |
| `--ubc-diagram-line` | The lines and arrows |
| `--ubc-diagram-line-width` | The width of a line |
| `--ubc-diagram-text` | The words outside a box |
| `--ubc-diagram-background` | The colour behind the drawing |
| `--ubc-diagram-group` | A group of boxes |

With no value, each one has the colour or the size of its look. Keep 4.5 to 1 for words, and 3 to 1 for lines and edges.

## A mistake in the text {#wrong}

The reader sees one sentence, with the line of the mistake, and then what was written. The rest of the page stays as it is.

The event `ubc-drawn` then has `ok: false` and the reason in `message`.

When a file of the package does not load, the reader sees that, and the Mermaid text. A new `source` tries again. In Safari, only a new load of the page tries again.

## Reference {#reference}

### Attributes {#attributes}

In a script, each one is also a property. The property of `words-first` is `wordsFirst`.

| Name | Value | What it does |
|---|---|---|
| `name` | text | What a person calls the diagram. |
| `describe` | text | What the drawing means, in words. |
| `brief` | on or off | There is no list to open. |
| `look` | `figure`, `key` or `board` | With no look, it has the one of `data-diagrams` around it, or `figure`. |
| `current` | the id of a box | The box where the reader is. |
| `direction` | `down`, `up`, `right` or `left` | The way a flowchart runs. |
| `fit` | `turn` or `scroll` | What a wide flowchart does in a narrow place. |
| `open` | on or off | The list starts open. |
| `words-first` | on or off | The words come before the drawing. |
| `caption` | on or off | The name that people see. It is on, except with `brief`. |

### Property {#properties}

`source` is the Mermaid text. Set it in a script, and the element draws again. It is empty when the server made the drawing.

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Data | When it happens |
|---|---|---|
| `ubc-drawn` | `{ ok, message }` | The browser drew the diagram, or the message for a wrong source. A drawing of the server sends none. |
| `ubc-refit` | `null` | It needs more or less space than before. [ubc-stage](ubc-stage.md) uses this. |

## What we do not draw, and limits {#limits}

- Other kinds, such as a Gantt chart or a pie chart, give a sentence that names our five kinds.
- `style`, `classDef`, `linkStyle`, `click`, `%%{init}%%` and front matter do nothing. The element warns once for each.
- HTML in a label shows as words.
- Words in a flowchart box are not bold, and the hand-drawn style of Mermaid does nothing.
- A text has at most 10,000 characters, 200 boxes, 300 arrows and 10 levels of groups. A class diagram has at most 500 `{`.
- A drawing that is too large shows a sentence that says so, and the Mermaid text.
- A small circle, a bar and some other shapes show no words. The list has their words, and the element warns.
- Without `await`, the page shows `[object Promise]`.
- When you escape the result, the page shows HTML as text.
- Do not draw in the browser what the server has. It costs a large download, and the reader first sees the Mermaid text.

## What is not tested {#tested}

- No person has tried this element with a real screen reader yet.
- Nobody has tried it on a real phone or in a real Safari yet.
- We do not claim that the elements conform to WCAG. [Accessibility](accessibility.md) says what we test.

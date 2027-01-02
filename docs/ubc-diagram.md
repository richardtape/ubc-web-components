# Diagrams `ubc-diagram`

Draws a diagram that is written in Mermaid. It gives the same facts in words too.

Accessibility checks:

- [✓ **Automated** passed 0.8.0](accessibility.md#check-ubc-diagram)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-diagram)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-diagram)
- [– **Phone** not yet](accessibility.md#check-ubc-diagram)

[Example: A flowchart with a name](examples/diagram/smallest.html)

smallest.html:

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

It draws five kinds of diagram: flowchart, sequence, state, class and entity relationship. When your server draws it, the page shows the diagram and its words without a script.

## Use it when {#when}

- A reading shows steps, messages, classes or a database.
- A lesson has a long diagram, and people talk about its boxes by number.
- A projector shows one main diagram.
- The answer of a tutor has a diagram, and arrives later.

## Use something else when {#not}

- You compare numbers. Use [ubc-chart](ubc-chart.md).
- You have a short list of steps. Write an ordinary `ol`.
- People press the boxes. It has no buttons and no links.
- The exact place of each box matters. Use a picture, with words in `alt`.

## What your app must provide {#need}

- The whole folder `assetsDir`, served at `/ui`.
- The line for `content.css` in each page that has a diagram, also when your server draws it.
- The Mermaid text, with `&lt;` for each `<` when it is in HTML.
- A `name` for each diagram.
- Your own words in `describe`, for each diagram that matters.
- A limit for the length of a text, when people write the Mermaid text.

[Where the diagram is drawn](ubc-diagram-build.md#draw) has a server to copy. [What to write in Mermaid](ubc-diagram-build.md#write) has the signs for each kind.

## The other pages {#pages}

[Build with it](ubc-diagram-build.md) has these parts:

- [The smallest example](ubc-diagram-build.md#smallest)
- [Layouts](ubc-diagram-build.md#layouts)
- [Data and events](ubc-diagram-build.md#data)
- [What your server does](ubc-diagram-build.md#server)
- [When things go wrong](ubc-diagram-build.md#wrong)
- [Keyboard and screen reader](ubc-diagram-build.md#keyboard)
- [Without the script](ubc-diagram-build.md#no-script)
- [Limits](ubc-diagram-build.md#limits)

[Reference](ubc-diagram-reference.md) lists each setting, event, slot, part and named value.

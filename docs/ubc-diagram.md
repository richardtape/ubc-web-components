# Diagrams `ubc-diagram`

Draws a diagram that is written in Mermaid. It gives the same facts in words too.

Accessibility checks:

- [– **Automated** not yet](accessibility.md#check-ubc-diagram)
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

## Use something else when {#not}

- You compare numbers. Use [ubc-chart](ubc-chart.md).
- You have a short list of steps. Write an ordinary `ol`.
- People press the boxes. It has no buttons and no links.
- The exact place of each box matters. Use a picture, with words in `alt`.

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

# Projector page `ubc-stage`

A page for a projector. It fits the screen without scrolling, and it makes its words as large as the space allows.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-stage)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-stage)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-stage)
- [– **Phone** not yet](accessibility.md#check-ubc-stage)

[Example: A question and its answers, in a small window](examples/stage/smallest.html)

smallest.html:

```html
<ubc-stage>
  <h1 slot="title">Which gas has the largest effect?</h1>
  <ubc-chart>
    <table>
      <tr><th scope="row">Water vapour</th><td>12</td></tr>
      <tr><th scope="row">Carbon dioxide</th><td>9</td></tr>
      <tr><th scope="row">Methane</th><td>2</td></tr>
    </table>
  </ubc-chart>
  <p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```

The question goes in `slot="title"`, and its answers go below it. A line at the bottom says how to join.

The window of this example is small, so the page is an ordinary page that scrolls. [The smallest example](ubc-stage-build.md#smallest) shows it as on a projector.

## Use it when {#when}

- A projector shows one question, and one chart, table or list.
- People read it from the back row. On a projector, the words are never smaller than 24 px.
- The content changes while the class looks. The stage finds the size again.

## Use something else when {#not}

- People read the page on a phone or a laptop. Use [ubc-app](ubc-app.md).
- The presenter needs controls. Put them on a laptop page, and not on the stage.

## What your app must provide {#need}

- A page for the stage alone. Put it alone in the `body`, and never inside [ubc-app](ubc-app.md).
- One main thing: one question, and one chart, table or list.
- The public address of the app, the one that a phone can open.
- A laptop page with the controls for the presenter.

## The other pages {#pages}

[Build with it](ubc-stage-build.md) has these parts:

- [The smallest example](ubc-stage-build.md#smallest)
- [Layouts](ubc-stage-build.md#layouts)
- [Data and events](ubc-stage-build.md#data)
- [What your server does](ubc-stage-build.md#server)
- [When things go wrong](ubc-stage-build.md#wrong)
- [Keyboard and screen reader](ubc-stage-build.md#keyboard)
- [Without the script](ubc-stage-build.md#no-script)
- [Limits](ubc-stage-build.md#limits)

[Reference](ubc-stage-reference.md) lists each setting, event, slot, part and named value.

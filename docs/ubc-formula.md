# Maths and chemical equations `ubc-formula`

Shows maths and chemical equations that are written in LaTeX. A screen reader gets the maths, and not a picture of it.

Accessibility checks:

- [✓ **Automated** passed 0.8.0](accessibility.md#check-ubc-formula)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-formula)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-formula)
- [– **Phone** not yet](accessibility.md#check-ubc-formula)

[Example: In a line, and on a line of its own](examples/formula/smallest.html)

smallest.html:

```html
<p>The mean is <ubc-formula>\bar{x} = 6.8</ubc-formula> hours.</p>
<ubc-formula block>\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i</ubc-formula>
```

Maths stands in a line of words, or on a line of its own. When your server draws it, the page shows the maths without a script.

## Use it when {#when}

- A reading, a worked example or a long calculation has maths.
- A page has chemical formulas, reactions or units.
- The answer of a tutor has maths, and arrives later.
- A projector shows a key formula.
- The choices of a quiz have maths.

## Use something else when {#not}

- You compare numbers, such as the answers of a class. Use [ubc-chart](ubc-chart.md).
- You have a photo of handwriting. Use a picture, with words in `alt`.
- A student writes maths. This element only shows it.

## What your app must provide {#need}

- The whole folder `assetsDir`, served at `/ui`.
- The line for `content.css` in each page that has maths, also when your server draws it.
- The LaTeX, with `&lt;` for each `<` when it is in HTML.
- Your own words in `describe`, for maths in a choice, a button or a link.
- One number for one equation, when links go to your equations.

[Where the maths is drawn](ubc-formula-build.md#draw) has a server to copy. It draws the maths before the page goes out.

## The other pages {#pages}

[Build with it](ubc-formula-build.md) has these parts:

- [The smallest example](ubc-formula-build.md#smallest)
- [Layouts](ubc-formula-build.md#layouts)
- [Data and events](ubc-formula-build.md#data)
- [What your server does](ubc-formula-build.md#server)
- [When things go wrong](ubc-formula-build.md#wrong)
- [Keyboard and screen reader](ubc-formula-build.md#keyboard)
- [Without the script](ubc-formula-build.md#no-script)
- [Limits](ubc-formula-build.md#limits)

[Reference](ubc-formula-reference.md) lists each setting, event, slot, part and named value.

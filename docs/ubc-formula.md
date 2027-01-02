# Maths and chemical equations `ubc-formula`

Shows maths and chemical equations that are written in LaTeX. A screen reader gets the maths, and not a picture of it.

Accessibility checks:

- [– **Automated** not yet](accessibility.md#check-ubc-formula)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-formula)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-formula)
- [– **Phone** not yet](accessibility.md#check-ubc-formula)

[Example: In a line, and on a line of its own](examples/formula/smallest.html)

smallest.html:

```html
<p>The mean is <ubc-formula>\bar{x} = 6.8</ubc-formula> hours.</p>
<ubc-formula block>\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i</ubc-formula>
```

## Use something else when {#not}

- You compare numbers, such as the answers of a class. Use [ubc-chart](ubc-chart.md).
- You have a photo of handwriting. Use a picture, with words in `alt`.
- A student writes maths. This element only shows it.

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

# Sources `ubc-sources`

What your app says about a text from an AI: its sources, what you checked, and that a long text was cut.

Accessibility checks:

- [↻ **Automated** changed since 0.7.0](accessibility.md#check-ubc-sources)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-sources)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-sources)
- [– **Phone** not yet](accessibility.md#check-ubc-sources)

[Example: A text, and its source after it](examples/prose/from-markdown.html)

from-markdown.html:

```html
<ubc-prose links="/notes" heading="2"><p>The answer needs JavaScript.</p></ubc-prose>
<ubc-sources></ubc-sources>
```

Write it after the text, and never inside it. A text can copy each of our words. Only the place shows a reader who says them.

## Use it when {#when}

- A page shows a text from an AI, in [ubc-prose](ubc-prose.md).
- The text names sources, and a reader must see what your app checked.
- A text can be too long to show whole.

## Use something else when {#not}

- You want this list inside `ubc-prose`. Do not put it there, because a text can copy each of our words.
- You have a list of links of your own. Write an ordinary list.

## What your app must provide {#need}

- A [ubc-prose](ubc-prose.md) with the text, before this element.
- The sources. Your server says which ones your app found itself, and which quotations it found in the source.
- On a server, the words of this element, from `notesToHtml`.
- An [edge around the text](ubc-sources-build.md#edge), in any page with text from an AI.

## The other pages {#pages}

[Build with it](ubc-sources-build.md) has these parts:

- [The smallest example](ubc-sources-build.md#smallest)
- [Layouts](ubc-sources-build.md#layouts)
- [Data and events](ubc-sources-build.md#data)
- [What your server does](ubc-sources-build.md#server)
- [When things go wrong](ubc-sources-build.md#wrong)
- [Keyboard and screen reader](ubc-sources-build.md#keyboard)
- [Without the script](ubc-sources-build.md#no-script)
- [Limits](ubc-sources-build.md#limits)

[Reference](ubc-sources-reference.md) lists each setting, event, slot, part and named value.

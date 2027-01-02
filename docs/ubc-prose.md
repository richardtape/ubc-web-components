# AI text `ubc-prose`

Long text that an AI or a person wrote in Markdown, made safe to show. HTML in the text shows as words.

Accessibility checks:

- [✓ **Automated** passed 0.8.0](accessibility.md#check-ubc-prose)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-prose)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-prose)
- [– **Phone** not yet](accessibility.md#check-ubc-prose)

[Example: The server wrote it](examples/prose/smallest.html)

smallest.html:

```html
<!-- The server wrote what is in ubc-prose, with markdownToHtml(feedback, { heading: 2 }). notesToHtml gave nothing to write. -->
<ubc-prose><h2 dir="ltr">What works</h2><p dir="ltr">Your first paragraph says <strong>what you will show</strong>. Each part then keeps to it.</p><h2 dir="ltr">What to change</h2><ol dir="ltr"><li>Give the year of the study.</li><li>Say who took part in it.</li></ol></ubc-prose>
<ubc-sources></ubc-sources>
```

Your server writes the text into the page, or a script gives it, also in pieces while a reply arrives. Both ways give the same page.

Do not use another Markdown package for the words of an AI or of a person. Many of them let HTML, pictures and links through.

## Use it when {#when}

- An AI writes a long text, such as an answer or feedback.
- A person writes a long text in Markdown, such as a draft with notes.
- A reply arrives in pieces, and shows while it arrives.
- The text names its sources.

## Use something else when {#not}

- You wrote the text yourself. Write ordinary HTML.
- Many people give short answers. Use [ubc-cards](ubc-cards.md).
- The text has more than 50,000 characters. Put a longer reading in an ordinary page.

## What your app must provide {#need}

- The text, as Markdown. Your server writes it into the page, or a script gives it.
- The sites and pages that a link can go to. With no list, no link in the text works.
- A [ubc-sources](ubc-sources.md) after the text, for the sources and for what your app checked.
- The stylesheet `/ui/content/content.css`, when the text can have [maths or a diagram](ubc-prose-build.md#maths).
- A limit for the length of a text on your server, if strangers can write in your app.

## The other pages {#pages}

[Build with it](ubc-prose-build.md) has these parts:

- [The smallest example](ubc-prose-build.md#smallest)
- [Layouts](ubc-prose-build.md#layouts)
- [Data and events](ubc-prose-build.md#data)
- [What your server does](ubc-prose-build.md#server)
- [When things go wrong](ubc-prose-build.md#wrong)
- [Keyboard and screen reader](ubc-prose-build.md#keyboard)
- [Without the script](ubc-prose-build.md#no-script)
- [Limits](ubc-prose-build.md#limits)

[Reference](ubc-prose-reference.md) lists each setting, event, slot, part and named value.

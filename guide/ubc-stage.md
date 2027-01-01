# ubc-stage
A page for a projector, with words as large as the window allows. Put it alone in the page, never in `ubc-app`.

```html
<ubc-stage>
<h1 slot="title">What helps you learn?</h1>
<ubc-chart></ubc-chart>
<p slot="aside">Join at <strong>poll.example.ca</strong></p>
</ubc-stage>
```

- `scheme="dark"`: for a dark room. `slot="title"`: the question, in a heading.
- `slot="aside"`: a line at the bottom, such as how to join.
- `slot="side"`: beside the question, such as a join code. `guide/join-code.md` has it. `slot="timer"`: a timer.
- With no slot: one main thing, such as a chart.

Do not set a height or a font size. Write the public join address, not `location`. If the data changes by itself, put a Pause button in the aside. Other controls go on another page.

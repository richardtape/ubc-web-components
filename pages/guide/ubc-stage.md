# ubc-stage
A page for a projector, with words as large as the window allows. Put it alone in the page, never in `ubc-app`.

<!-- part stage/live.html | <ubc-stage> | </ubc-stage> -->

Answers that arrive need a Pause button. Your server sends `/results` as `text/event-stream`:

<!-- part stage/live.js -->

- `scheme="dark"`: for a dark room. `slot="title"`: the question, in a heading.
- `slot="aside"`: lines at the bottom, such as how to join, the Pause button and a message.
- `slot="side"`: beside the question, such as a join code. `guide/join-code.md` has it. `slot="timer"`: a timer. Pause does not stop it. All slots work together.
- With no slot: one main thing, such as a chart.

Do not set a height or a font size. Write the public join address, not `location`. Other controls go on another page.

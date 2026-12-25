# Design: `ubc-timer`

> **Status: Rich said yes on 2026-12-23: *"yes, please build with sub agents, parallelizing as much as you can"*.** It changes Task 4 of `2026-12-22-running-a-class.md`. Where the two differ, this page wins. The rules of fairness there still stand.
> The drawings: https://claude.ai/artifact/8Ufd7pPvAUXEbKbfM3XkSN

## What it is for
A clock for a class activity or a quiz, fair to everyone. The moment that matters most is 2 to 10 minutes of talk in pairs, with the question still on the projector. It must work as well for a quiz, with one limit for the whole quiz or one for each question.

## What Rich chose
| Question | Answer |
|---|---|
| Which design? | Rich asked if the component can handle all three, as an option for the developer. Then, to that proposal: *"I think it's fine, you can continue with writing the plan."* |
| How exact? | Seconds, all the time, in every look |
| Who controls it? | The controls work on a laptop and a phone. The class briefly sees words such as *1 minute added* |
| The end, on a projector | The instructor chooses for each activity: large or quiet. Large if nothing is chosen (our decision, told to Rich) |
| *More time* | A fixed amount. **The button is optional**: the app puts it in, or not |
| Extra time for one person | The app's work. The timer shows a person their own end, and nothing about others. We design no page for it |

## Approaches
1. **One element, one setting for the look (chosen).** The clock, the warnings and the end are written once. It costs size and tests.
2. One look only. The smallest, but no look is best both for a loud room and for one anxious person.
3. Three elements. Simple files, but an agent must choose between three names, and the same rules are in three places.

## What people see
| | `clock` | `line` | `sentence` |
|---|---|---|---|
| Projector | Its own side, a third of the screen | A line across the top. The figures are at its end | Words below the question |
| Phone, laptop | Large at the top, then a thin bar while the page scrolls | A strip that stays at the top | Words in the page. It stays in sight in the last minute only |
| Last minute | Bolder figures, *Last minute* | The same, and a thicker line | The same words, bold |
| Paused | *Paused* | *Paused*, and a hollow line | *Paused, with 4:12 left.* |
| The end, large | The side grows, and the question moves over | A band across the top half | *Time is up* and the question change places |
| The end, quiet | *Time is up*, where the clock was. The same in each look | | |

- **The default:** `clock` in a `ubc-stage`, and `line` everywhere else. Any look works in both.
- On a page that is not a stage there is one end: *Time is up*, in the timer.
- Nothing flashes, nothing is red, and there is no ring and no sound. The side does not slide when it grows.

## How a developer uses it
```html
<ubc-stage>
  <ubc-timer slot="timer" ends="2027-01-14T18:05:00Z" now="2027-01-14T18:00:00Z" total="300"><p>Talk until 11:05.</p></ubc-timer>
  <h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
</ubc-stage>
```
| Attribute | Meaning |
|---|---|
| `ends`, `now` | As in Task 4 |
| `left` | Seconds left, for a timer that is paused. Then no `ends` |
| `total` **(new)** | The whole time, in seconds. The line needs it. Without it, `line` shows figures and no line |
| `look` **(new)** | `clock`, `line` or `sentence` |
| `finish` **(new)** | `large` or `quiet`, on a stage. The default is `large` |
| `exception` | As in Task 4, and `open` **(new)**: nothing closes at the end. Without a form or this attribute, a timer that is not on a stage warns the developer. A timer on a stage never warns: the room's clock closes nothing |

- **`time`** (property) sets `now`, `ends` or `left`, and `total` together. When the new end is later, the timer says *1 minute added* (or the true number) for 4 seconds. After the end it does not say how much was added, because it cannot be sure: it shows and says what is left.
- **Inside it:** a paragraph with the end in words, and any form: *Get 10 more minutes*, or the presenter's *Pause* and *Add a minute*. They are the app's buttons, and they post to the app.
- **`data-ubc-more` (new)**, on the app's button for more time: the warnings then name that button, and it becomes the main button in the last minute.
- **`slot="up"` (new):** words for after the end, such as *Send your answers now.* They show only then.
- The paragraph shows while the time runs, and not in the last minute, when paused or at the end. **A form always stays**, because a person can be on its button. The drawings took *Get 10 more minutes* away at the end: the app now decides that.
- Named values: `--ubc-timer-size`, `--ubc-timer-weight`, `--ubc-timer-background`, `--ubc-timer-text`, `--ubc-timer-line`, `--ubc-timer-line-size` (`0px` gives a strip with only figures).

## What changes from Task 4
- It is not in the stage's `aside`. **`ubc-stage` gets a slot, `timer`**, and puts it where the look needs it. See *The side of the stage*.
- The words are *Last minute*, not *1 minute left*, which is wrong beside `0:48`. The screen reader still hears *"1 minute left"*, at 1 minute.
- In a quiz, a strip stays at the top. Task 4 said that nothing floats over the page. So the page keeps free room for it when the focus moves (2.4.11). In a low window, or with large text, the strip does not stay.
- `examples/timer/accommodation.html` is not made. The documentation keeps the rule: the server sends a person only their own end.

## The side of the stage, shared with the join code
The coordinator decided this on 2026-12-23, because Rich chose a layout for `ubc-join` that also needs room beside the question. **The stage gets one column at the side, and both use it.**
- **Slot `side`**: anything that an app puts beside the question, such as the join code.
- **Slot `timer`**: with `clock` it stands in that same column, above what is in `side`. With `line` it is at the top. With `sentence` it is below the question.
- With both slots empty, nothing changes, not by one pixel.
- **Agreed with ubc-join:** the column is 23% of the window with a join code alone, as Rich approved there, and 33% with a clock in it (`--ubc-stage-side-width`). Its background is `--ubc-color-surface`, to the edges of the window.
- When it is too full, its words get smaller, to 24 px and no less. Then a page can hide a picture there (`ubc-stage:state(side-full)`). Only after that does it scroll.
- At a large end, the clock's part grows to the left. A join code below it keeps its size and its place, because people may be scanning it.
- Tests: only `side`, only `timer`, and both, at 1024 × 768 and 1920 × 1080, with a long question and with a chart of eight bars. Nothing is under 24 px.

## Its own file
**Rich decided on 2026-12-23 that the timer is not in `ubc.js`.** It is an extra, `dist/timer.js`. The core loads it by itself when a page has a `<ubc-timer>`, from its own folder. An app writes nothing more than before. The side of the stage stays in the core, because it is a part of `ubc-stage`.
- `timer.js` may have 8,000 bytes, with its own copy of the base.
- It arrives a moment after the core. Until then the words inside the timer show. **The page must not jump when the timer draws**, on a stage above all. If the file cannot load, the words with the end still stand.
- What an app set in `time` before that is kept.

## Steps
Each is test first, and one commit.
1. **The side of the stage**, before any drawing of the timer: the two slots, their tests, the docs and one example, in one commit. The coordinator merges it at once, for `ubc-join`.
2. **The clock's sums**, with no drawing: time left, a computer that slept, a wrong clock, pause, `time`, `ubc-time-ask`, `ubc-time-up`. Measure.
3. **`line` on a page**: figures, *Hide the time*, the slots, the last minute, the end, words for a screen reader. Then the quiz examples: one limit, and one for each question without the button.
4. **The strip that stays**, alone, because it needs the most care: focus is never under it, also with a phone's keyboard open and in a `ubc-app` with its own header.
5. **`clock` on a stage**: beside a question, beside a chart, alone, with a join code, both ends, dark. 60 ticks fit the stage no more than once. Measure.
6. **`line` on a stage, `clock` on a page, then `sentence`** in both places.
7. **The presenter's example**, on a laptop and a phone: start, pause, add a minute, choose the end. With real posts to `tests/class-server.ts`, whose clock goes on by itself. Then ten times *More time*, with the script and without it.
8. **Fairness and access**, each look in light and dark: axe, 320 px, 200% text, text spacing, forced colours, keyboard, contrast at each moment, the four themes.
9. **The documentation**: a page, the examples, what happens when an app forgets `total`, and a section of at most 900 characters for the guide.
10. **A fresh reviewer, the three browsers, then Rich**: the stage on a projector, a quiz on a phone, and a laptop closed for two minutes.

## Changed after the review (2026-12-25)
- **No time comes back.** A slow page, a late script or a slow answer does not move the end. `src/elements/timer.ts` has the rule in a comment.
- **`time` can have a `round`.** Another round is a new time, such as the next question. Then the timer does not say that time was added.
- **The app brings each change to the open pages.** `ask.js` asks every five seconds, and at the end. It also changes the words with the end.
- **The button for more time still comes into the strip in the last minute,** as in the drawings. For half a second after that, a press on it counts only where the button was. A keyboard and a screen reader are not held back.
- A paused time that is hidden says *Paused, time hidden*. After a pause, a screen reader hears that the time goes on.
- `timer.js` may have 11,500 bytes. The last 500 are for these points.

## Left out
Sound. A stopwatch. Groups with different ends on one stage. A page for extra time. Words in other languages. A way for the timer to pause itself: only the server can.

## Not known yet
The true size. How the figures read from a real back row. What a real screen reader says.

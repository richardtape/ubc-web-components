# Design: `ubc-timer`

> **Status: written 2026-12-23. It waits for Rich's yes. Nothing is built.** It changes Task 4 of `2026-12-22-running-a-class.md`. Where the two differ, this page wins. The rules of fairness there still stand.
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
  <ubc-timer slot="timer" ends="2027-01-14T19:05:00Z" now="2027-01-14T19:00:00Z" total="300"><p>Talk until 11:05.</p></ubc-timer>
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
| `exception` | As in Task 4 |

- **`time`** (property) sets `now`, `ends` or `left`, and `total` together. When the new end is later, the timer says *1 minute added* (or the true number) for 4 seconds.
- **Inside it:** a paragraph with the end in words, and any form: *Get 10 more minutes*, or the presenter's *Pause* and *Add a minute*. They are the app's buttons, and they post to the app.
- **`slot="up"` (new):** words for after the end, such as *Send your answers now.* They show only then.
- The paragraph shows while the time runs, and not in the last minute, when paused or at the end. **A form always stays**, because a person can be on its button. The drawings took *Get 10 more minutes* away at the end: the app now decides that.
- Named values: `--ubc-timer-size`, `--ubc-timer-weight`, `--ubc-timer-background`, `--ubc-timer-text`, `--ubc-timer-line`, `--ubc-timer-line-size` (`0px` gives a strip with only figures).

## What changes from Task 4
- It is not in the stage's `aside`. **`ubc-stage` gets a slot, `timer`**, and puts it at the side, at the top or below the question, to suit the look. A stage without a timer does not change by one pixel, and a test compares them.
- The words are *Last minute*, not *1 minute left*, which is wrong beside `0:48`. The screen reader still hears *"1 minute left"*, at 1 minute.
- In a quiz, a strip stays at the top. Task 4 said that nothing floats over the page. So the page keeps free room for it when the focus moves (2.4.11). In a low window, or with large text, the strip does not stay.
- `examples/timer/accommodation.html` is not made. The documentation keeps the rule: the server sends a person only their own end.

## Size
Task 4 gave 2 KB. Three looks and the slot need more: **a guess of 3 KB, not measured**. `ubc.js` is 30,936 of 40,000 bytes. The coordinator must agree. If it does not fit, `sentence` comes later, and no app has to change.

## Steps
Each is test first, and one commit.
1. **The clock's sums**, with no drawing: time left, a computer that slept, a wrong clock, pause, `time`, `ubc-time-ask`, `ubc-time-up`. The first two and the last of Task 4's groups of tests belong here. Measure.
2. **`line` on a page**: figures, *Hide the time*, the slots, the last minute, the end, words for a screen reader, the strip that stays. Then the quiz examples: one limit, and one for each question without the button.
3. **The slot in `ubc-stage`, then `clock`**: beside a question, beside a chart, alone, both ends, dark. 60 ticks fit the stage no more than once. Measure. **Stop here and ask if the size is over 2.5 KB.**
4. **`line` on a stage, then `sentence`** in both places.
5. **The presenter's example**, on a laptop and a phone: start, pause, add a minute, choose the end. With real posts to `tests/class-server.ts`, whose clock goes on by itself. Then ten times *More time*, with the script and without it.
6. **Fairness and access**, each look in light and dark: axe, 320 px, 200% text, text spacing, forced colours, keyboard, focus never under the strip, contrast at each moment, the four themes.
7. **The documentation**: a page, the examples, and a section of at most 900 characters for the guide.
8. **A fresh reviewer, the three browsers, then Rich**: the stage on a projector, a quiz on a phone, and a laptop closed for two minutes.

## Left out
Sound. A stopwatch. Groups with different ends on one stage. A page for extra time. Words in other languages. A way for the timer to pause itself: only the server can.

## Not known yet
The true size. How the figures read from a real back row. What a real screen reader says.

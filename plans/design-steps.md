# Design: Steps

> **Status: Rich said yes on 2026-12-23.** It changes Task 5 of `2026-12-22-running-a-class.md`. Where the two differ, this page wins.
> The drawings: https://claude.ai/artifact/LkAizNJc9f5wKz9Ukn2UVt

## What it is for
Steps shows where a person is in something with three or more pages, such as an application or a hand-in. It also follows something already sent: *Sent, Being read, Decision*, with dates. Developers and coding agents use it in many kinds of apps. So the layouts are ours, and the rules of a form are the app's.

## What Rich chose (2026-12-23)
| Question | Answer |
|---|---|
| Only pages that a person fills in? | Those, and something already sent. No projector in this version |
| The list of answers with *Change* | A second small class, which works alone |
| Figures | Yes, plain ones, not in circles. An app can turn them off |
| Which design? | *"yes I like all of these designs. Is it possible to keep them, and make them layout options in the component?"* |
| Small screens | *"I trust your judgement on what should happen with smaller screens for each layout."* |

## Approaches
1. **A class on an ordinary list, and one attribute for the layout (chosen).** No script, and nothing in `ubc.js`. Two layouts need more HTML around the list.
2. An element, `<ubc-steps layout="side">`. It could hide the extra HTML, but it costs script, and it shows nothing better before the script loads.
3. One layout only. The smallest, but no layout is best for three short steps, seven long names and dates.

## The four layouts
`data-ubc-layout` on the list. The default is `line`.

| Layout | On a laptop | In a small space | HTML |
|---|---|---|---|
| `line` | Across the top | Three steps stay across, with names. Four or five show figures only under 30rem, six under 49rem, seven or more under 58rem: the heading has the name | The list in a `nav` |
| `side` | A column beside the page | Under 46rem, up to four steps: a short list above the page. Five or more: `line` | The same list, and a wrapper around it and the page |
| `sentence` | *Next: Money. See all 6 steps.* The list opens | The same | The same list, in a `<details>`. The app writes the sentence |
| `place` | The page is the list. The step opens in it | One column under 46rem: the name, then what was written, with *Change* beside it | Its own: the form is inside the current step |

Our decisions for a small space:
- **Small is the room that the steps have**, not the window. So steps in a narrow part of a wide page are right too.
- **Six or seven names need more room**, about 8rem each. With less, long words broke in the middle. Our decision after we looked at pictures.
- **No problem is hidden.** *2 problems* stays below its figure. The page of a step with problems says them in its message.
- **A date is never without its name.** If a step without a link has a note, all the names show. Four or more steps then make a list. This is what something already sent needs.
- `data-ubc-names="all"` always shows all the names.
- When only figures show, a screen reader still hears each name and note.
- In an app whose own links are in a column (`ubc-app layout="side"`), `side` becomes `line` while that column shows. There are never two columns of links.
- The wrapper of `side` changes nothing in `line`. An app that always writes it changes between the two with one word.

## How a developer uses it
```html
<div class="steps-page">
  <nav aria-label="Steps">
    <ol class="steps" data-ubc-layout="side">
      <li><a href="/apply/1">About you</a> <small>Done</small></li>
      <li><a href="/apply/2">Your courses</a> <strong>2 problems</strong></li>
      <li aria-current="step">Money</li>
      <li>Check and send</li>
    </ol>
  </nav>
  <div><h1>Step 3 of 4: Money</h1> … the form … </div>
</div>
```
- A step that a person can open is a link. The app decides which. A step without a link never looks like something to press.
- `<small>` is any note: *Done*, *Optional*, a date. `<strong>` is a note that needs care: *2 problems*. Both are words, so colour is never alone.
- `sentence`: `<details class="steps-fold"><summary>Next: Check and send. <u>See all 4 steps</u></summary>`, then the same `nav`. The sentence names a problem in another step.
- `place`: each `li` has an `h2`. A finished step has a short line and *Change*. The current step holds its heading, *Step 2 of 3: Your files*, and the form. The `h1` names the whole task.
- `data-ubc-figures="none"` turns the figures off. In a small space the names then show, because nothing else would.
- The classes work only on `ol.steps` and `dl.answers`, because an app can use the same words for something else.
- The figures are in the name of a link, so a person who sees only *1* can say *1*. A browser leaves a counter out of the name, so 1 to 9 are strings.
- **The list of answers**: `<dl class="answers">`, one `div` for each answer, with `dt`, `dd` and a `dd` for *Change*. The app writes `<br>` for a line break of a person. Without *Change*, the list is only for reading.
- Named values: the line, the current line, its thickness, the width of the side column, the space beside it, and the line between two answers. Each has a fallback to a base value.

## What the documentation says, and we do not enforce
Which layout for which need. Going back loses nothing. The last step shows every answer before *Hand in*. The server checks again. More than seven steps: join some. `place`: three to five steps.

## What is different from Task 5
Four layouts, not one. The list of answers is a class. Following something sent is a use of it. With little room, `line` with four or more steps is figures, not a column. Whether a person can open step 3 first is the app's rule.

## Left out
A projector. A script of any kind. Saving, the order of steps and dates in words: the app does these.

## What it costs
Nothing in `ubc.js`. The draft styles are about 2 KB compressed in `theme.css`. Each layout is tested in three browsers: keyboard, 320 px, 200% text, text spacing, forced colours, light and dark, no script, and axe. One page of documentation, with one whole example for each layout, and one each for problems, checking and something sent.

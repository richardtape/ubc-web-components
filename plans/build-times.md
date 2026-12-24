# Time slots: build plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Rich approved the design on 2026-12-23 and asked for subagents, as parallel as possible. Tasks 1 to 4 share no file and each has a worktree of its own.

**Goal:** `ubc-choice` shows times to book in three layouts, limits how many a person chooses, and tells a person about a time that is gone.

**Architecture:** `src/elements/choice.ts` gets `layout`, `max` and `unavailable`. All looks are in `src/theme.css`, on light-DOM parts. The only part that the script adds for a look is one button for each day in `layout="days"`. Examples in `examples/times/` are fixed first, and every task reads them.

**Spec:** `plans/design-times.md`. **Bind every task:** *Design guidance*, *Global Constraints* and *What Rich added* in `plans/web-components.md`.

## Global Constraints

- **With no `layout`, nothing changes**: `ubc-choice` draws the same to the pixel as 0.1.0, and the script adds and changes nothing in the page.
- `layout`, `max` and `unavailable` together add at most **1,500 bytes** to `dist/ubc.js` (`gzip -9c dist/ubc.js | wc -c`; the start is 30,936). Measure after each one. Over it: stop and report.
- The app writes every word that a person reads, except error words that `ubc-choice` already has the manner of. English words that the element adds get `lang="en"` (`setLanguage`).
- The strict policy: no inline style or script. Words go in with `textContent`/`setText`.
- WCAG 2.2 AA: keyboard alone, visible focus, 4.5 to 1 for words (also of disabled choices), 3 to 1 for edges, 44 px to press, 320 px with no sideways scroll, 200% text, the spacing of 1.4.12, forced colours, reduced motion, light and dark, print.
- New rules in `theme.css` go in one block, are in `@layer ubc`, and every selector starts with `ubc-choice[layout`, `.ubc-why`-only parts of `ubc-choice`, or `.week`. New named values use a fallback and are listed in the comment at the top.
- Comments and documentation: plain words, one instruction a sentence, in the manner of the files around them.
- Tests run through the turn tool only: `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh npx playwright test tests/<yours>.spec.ts --project=chromium --workers=2 --output=<scratch>`. Then once in firefox and once in webkit. Read the counts. Never the whole suite.
- Install nothing. Never push, merge, or use `git stash`. Stage by name. Never touch `SKILL.md`, `GUIDE.md`, `pages/GUIDE.md`, `src/node.js`, `scripts/`, or another worktree. Do not commit `dist/`, `docs/` or `custom-elements.json` (Task 5 makes them).

## The contract between script and look

```html
<ubc-choice name="slot" layout="tiles|days|sheet" required>
  <fieldset>                                  <!-- the question -->
    <legend>…</legend>
    <nav class="week">…</nav>                 <!-- the app's, optional -->
    <fieldset>                                <!-- a group: a day -->
      <legend>Thursday 14 January <small>3 free, 10:30 to 11:15 am</small></legend>
      <button type="button" class="ubc-open" aria-expanded="false" aria-labelledby="LEGEND-ID OWN-ID">…</button>
      <label><input type="radio" name="slot" value="14-1030"> 10:30 am <small>Room 214</small> <small class="ubc-why">Just taken</small></label>
      <details><summary>5 taken</summary><p>10:00, 10:15, … am</p></details>
    </fieldset>
```
- **`button.ubc-open`** is made by the script, only in `layout="days"`, right after the legend of each group that has an input which is not disabled. Its words are empty, or `Chosen: 10:45 am` when a choice in the group is checked. The button covers the legend, so that the whole line can be pressed.
- **A closed group** is `fieldset:has(> .ubc-open[aria-expanded="false"])`. CSS then hides every child except the legend and the button. No other attribute marks it. With no script there is no button, so every day is open.
- **`small.ubc-why`** is made by the script from `unavailable`, last in the label. A choice that is gone but still chosen is `label:has(> input:checked):has(> .ubc-why)`.

## Review Focus

1. **A required question whose only days are closed**: a press on the form's button must open a day, show the error and move the focus, in all three browsers. *(Task 1)*
2. **An app that replaces a day** (new legend words, new labels) while the person has it open: it stays open, and the choice and focus stay when their nodes stay. *(Task 1)*
3. **A tile with long words** (a place name, or German) and 200% text at 320 px: it grows, and nothing is cut. *(Task 2)*
4. **An open day above the one that is pressed closes**: the pressed line must stay under the finger. *(Task 1)*
5. **A person changes to a time that is taken in the same second**: the old booking stays. *(Task 3)*

---

### Task 1: The element

**Files:** Modify `src/elements/choice.ts`, `src/answer.ts` (small); Create `tests/times.spec.ts`. No CSS: tests put their own rule `fieldset:has(> .ubc-open[aria-expanded="false"]) > :not(legend, .ubc-open) { display: none }` where they need it.

**Produces:** `layout: 'tiles' | 'days' | 'sheet' | null`, `max: number | null` (attributes, by `declare` as the others are), and the property
```ts
get unavailable(): { value: string; why: string }[]
set unavailable(value)   // replaces the last list; [] makes all free again; the wrong shape warns and changes nothing
```

- [ ] **`layout`.** Tests: a wrong value warns with the three right ones; with `kind="rating"` it warns, and no button is made; `days` with no groups warns, says to put a `<fieldset>` with a `<legend>` around each day, and shows all choices; no `layout` leaves `outerHTML` as it was; `layout` removed or changed takes the buttons away.
- [ ] **`layout="days"`.** One day is open: at first the one with a checked input, else the first with a free one. A press opens a day and closes the other; a press on the open one closes it. Tests: Enter and Space; `aria-expanded`; the button's name is the legend's words and then the chosen ones; the group's name has the legend's words once; `Chosen: 10:45 am` follows the choice (the words of the label with no `small`); a day with no free input has no button; the pressed line is at the same place on the screen after (scroll by the difference); Review Focus 1 and 2; arrow keys on radios never leave the focus on a hidden input (a choice made that way opens its day); going back in the browser history to a page with a restored choice opens its day.
- [ ] **`max`**, for `kind="many"`. With more checked, the error is *"Choose at most 2."* It shows and is announced (once, politely) at the choice that is one too many, not only when the form is sent. The form does not send. Nothing is disabled. It goes when the number is right. With `required` and none chosen, the message is still *"Choose at least one answer."* `max` on another kind, or one that is not a whole number of 1 or more, warns and does nothing.
- [ ] **`unavailable`.** A listed choice that is not checked gets `disabled` and `small.ubc-why` with the words of `why`. One that is checked stays checked and enabled, gets the same `small`, and is announced once, politely: its words, then `why` (`10:45 am. Just taken. Choose another.`), in the language of the page. When the person chooses another, the first one becomes disabled. The focus stays and nothing is made again. When a value leaves the list, only what we disabled is enabled. A value that no input has is ignored. In `days`, the day of a checked one that is gone opens. The same list set twice says nothing twice.
- [ ] Doc comments on the class for all of it: the analyser makes the reference from them. State what `layout` needs (choices in groups), and that the app says the limit in words before the first choice.
- [ ] Commit after each part: `feat: a layout for choices in groups`, `feat: at most so many choices`, `feat: a choice that is gone while a person looks`. Record the size after each.

### Task 2: The look

**Files:** Modify `src/theme.css`; Create `tests/times-look.spec.ts`. The approved pictures and their CSS: `/Users/rich/Developer/ubc-web-components/.superpowers/sdd/times/site/` (`a.css` tiles, `b.css` days, `c.css` sheet, `frame.css` shared; open `index.html` and the pages there). Match them in look. That CSS is a sketch: write it again properly for the HTML of the contract, which is a little different.

- [ ] **`tiles`**: small tiles, 3 on a line at 390 px; days side by side from 60rem of room, one tile on a line. The radio is not drawn; a chosen tile has the fill and a tick. More than one `<small>` stacks.
- [ ] **`days`**: each day a line of at least 4.25rem with an arrow that turns; the legend's `<small>` below the day; `Chosen: …` in the action colour. An open day has choices at least 9.5rem wide with their radio. From 60rem of room, the open day's times are beside its line. The button covers its legend with no measuring in script (a legend with `float` is a grid item).
- [ ] **`sheet`**: one line for each choice, the first `<small>` at the end of the line, a thin line between, `<details>` and plain `<p>` in the same columns. From 48rem of room the day is at the left.
- [ ] Shared: `details` and `summary`; `.ubc-why`, and a chosen choice that is gone (the page's colour, an edge and words in `--ubc-color-bad`); `.week` (three parts on one line, links at least 44 px); the error state; checkboxes too. Rows use the room of `ubc-choice`, not of the window, if a container query does it with no change to a page that has no `layout`; else the window.
- [ ] Tests, on `examples/times/*.html` and on HTML with the contract's button written by hand: Review Focus 3; columns at 390 and 1280; 40 times at 320 px; every pressed part is 44 px; contrast of disabled words; forced colours show the chosen one; an app's one-class rule wins; each `--ubc-choice-*` value still works in each layout; the five themes in `examples/themes/`; **every selector of the new block starts as Global Constraints says**.
- [ ] Look at pictures at 390 and 1280, light and dark, beside the approved ones, and fix what differs. Commit: `feat: three looks for times to book`.

### Task 3: A server that gives the last place once

**Files:** Create `examples/times/server.js`, `tests/bookings.spec.ts`.

- [ ] `server.js` is an example to copy, like `examples/whole/server.js` (Express, short, comments for a reader who builds an app). It holds times in memory: `{ id, day, time, place, places }` with the words written by the app. `GET /times`, `POST /bookings`, `POST /bookings/cancel`. A comment shows how the same rule is one write in a database: a document `_id: "<sheet>:<person>"`, `place: "<sheet>:<slot>:<n>"`, and a unique index on `place`; a duplicate key means that place is gone, so try the next. It shows the one line that stops an app with old time zone data: 18:00 UTC on 2027-01-15 must be 11 am in `America/Vancouver`.
- [ ] Make the rules testable without Express (it is not installed; check `node_modules` first): put them in `examples/times/bookings.js` with no import, used by `server.js` and by the test through `startClass({ routes })` from `tests/class-server.ts`.
- [ ] Tests: `30 people post for one place at once: one 303, 29 answers of 409, one booking`; `the same person posts twice at once: one booking, and both answers show it`; `a change that fails keeps the old booking, and the page says so`; `a past time, and one that is not offered, are refused`; `no page for a student holds the name of another person` (the whole HTML); `a taken time is not in the page as a choice`; `books, changes and cancels, with the script and without it`; `a browser in Asia/Tokyo and one in America/Vancouver show the same words`. A refused post answers 409 with `ubc-message kind="failed"` first, a fresh list, and nothing chosen.
- [ ] Commit: `docs: a server that gives the last place once`.

### Task 4: The documentation

**Files:** Modify `pages/ubc-choice.html`; Create `pages/times.html` if `scripts/docs.ts` takes a page that is not an element (as `look.html` is), else a section. Modify the examples in `examples/times/` where the words or the HTML can be better, and keep the contract.

- [ ] A person or an agent learns: which layout to use (tiles first), the HTML, how to write taken times, the person's own time (it says so in words), a week with none, `max` in general with `topics.html` (**the limit is in words before the first choice**), `unavailable`, what is the app's, and the server's rule. `layout` here is for choices in groups. It is not the `layout` of `ubc-app`.
- [ ] In the manner of Simplified Technical English. Every example is live in the documentation, as `tests/docs.spec.ts` wants.
- [ ] A section of at most 900 characters for the guide, in neutral words, in the report. Not in `pages/GUIDE.md`.
- [ ] Commit: `docs: times to book`.

### Task 5: Together (the controller)

- [ ] Merge 1 to 4 into `times`. `npm run docs`, commit what it makes. `npx tsc`. Add `checkExamples` for `examples/times/*.html` to `tests/times.spec.ts`.
- [ ] Compare pictures of every page in `examples/` that has `ubc-choice` and no `layout`, 0.1.0 against now, at 390 and 1280, light and dark: 0 pixels differ.
- [ ] Run `times`, `times-look`, `bookings`, `answers`, `docs`, `theme`, `themes`, `page`, `class-server` in three browsers, one turn each.
- [ ] A fresh reviewer, one round of fixes. Then show Rich.

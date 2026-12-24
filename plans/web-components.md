# UBC Web Components Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Status: written 2026-12-22 for Rich to hand to an agent of its own.** Agreed with him: web components, in TypeScript shipped as plain JavaScript, flexible and well documented, installed as a versioned package and never copied. Two things to ask him first: may the repository be `~/Developer/ubc-web-components` (new, local, no remote until he makes one), and is the npm name `ubc-web-components` right? It was free that day. **He publishes; you never do.**

> **Working copy.** The original is in the Manifest repository and stays as it was. Rich, 2026-12-22: the repository is `~/Developer/ubc-web-components`; the npm name is `ubc-web-components`. His additions that day are the section *What Rich added*, and they bind every task.

**Goal:** A small set of web components that make an app look finished and work for everyone, easy enough to use that both people and AI coding agents get them right first time.

**Architecture:** Standard custom elements with shadow DOM and no framework, no runtime dependency and no build step for whoever uses them. One stylesheet of named values gives every element and every ordinary page its look, so changing those values changes everything. Each element improves plain HTML that already means something.

**Tech Stack:** TypeScript, compiled to ES modules with `tsc`. Playwright and `@axe-core/playwright` for tests in real browsers. `@custom-elements-manifest/analyzer` for the machine-readable reference. Exact versions, the newest at least a week old when you start.

**Spec:** this file. You need nothing from the Manifest repositories, and you change nothing in them.

## Who this is for

UBC instructors describe an app in ordinary words, and an AI agent builds it: a live poll, a weekly quiz, office-hour bookings, peer feedback. Each app is a small Node and Express server that sends HTML pages, with a little plain JavaScript. Students use them on phones; instructors on laptops and on a lecture-hall projector.

Today every app invents its own pages. **Look at these before you design anything**, in `/Users/rich/Developer/manifest-trial-livepoll/runs/scores/`:

| Files | What they show |
|---|---|
| `today-join.png`, `today-q1.png`, `today-summary.png` | What to get away from. Everything works, and none of it looks designed: grey default buttons, the join box pushing the question down, charts running off the screen, controls under a large QR code |
| `pi-join.png`, `pi-q1.png`, `pi-summary.png`, `pi-phone-rating.png` | The bar for finish. Rich calls this app *"substantially better"*. Learn why; do not copy its look or its code |

What is wrong even in the better one, so you can beat it: the projector's chart uses a third of the screen and leaves the rest empty; the fifth rating choice wraps alone onto its own line.

## Design guidance

- **Every page has one main thing.** On a projector that is the question and its answers, filling the screen, readable from the back row. For a presenter it is the next control to press. On a phone it is the one answer to give.
- **Calm, clear and confident**, not a dashboard of equal boxes. Space and type size do the work before borders and colour do.
- **UBC's style is the default look**: UBC blue `#002145` leads, with one brighter blue for things you can press. Use a system typeface. **No UBC logo, wordmark or crest**: a class tool must not claim to be an official UBC site.
- Colour never carries meaning alone. A chosen answer, a hidden card and an error each have words or a shape too.
- Light and dark both work; a projector page may choose dark by itself with `scheme="dark"`.
- Movement is small, short, and off for anyone who asks for less.
- **Avoid**: gradients, tiny capital labels above headings, numbered markers, icons that repeat the word beside them, and cards inside cards.

## Global Constraints

- No runtime dependency. No framework. No network request of any kind, fonts included. *(Rich, 2026-12-23: the core loads the script of an extra, such as `timer.js`, from its own folder when a page has its tag. See `src/extras.ts`.)* *(After `0.1.0`, one exception that Rich approved: `ubc-upload` sends a file to its own form's address when a person presses the button.)*
- **Works under a strict policy**: `default-src 'self'; style-src 'self'; script-src 'self'`. So no inline style attributes or tags: styles are constructed stylesheets.
- Element names begin `ubc-`. Named values begin `--ubc-`. Events begin `ubc-`, bubble, and cross shadow boundaries.
- **People's text is set with `textContent` only.** No property or attribute takes HTML; rich content goes in a slot.
- Every element works by keyboard alone, has a visible focus, and gives axe nothing serious, in light and dark. Text contrast is at least 4.5 to 1. Things you press are at least 44 px high.
- Every element fits from 320 px to 1920 px wide with no sideways scrolling, and holds 2,000 characters with no space in them.
- Nothing breaks if the script never loads: what is inside the element is still readable HTML.
- Attributes for simple settings, properties for data, slots for content, parts and named values for looks. Setting a property again redraws without losing focus or scroll position.
- The core script, `ubc.js`, is under 50 KB compressed, and is for what most class pages use *(Rich, 2026-12-23; it was 40)*. An extra is a script of its own. Browsers: current Chrome, Edge, Firefox and Safari, and Safari two versions back.
- Commit per task, staging by name. No push, no publish.

## What Rich added (2026-12-22)

- **WCAG 2.2 AA at least**, for every element, example, documentation page and theme. axe finds only part of it: tests must also cover, where they apply, 1.4.10 reflow at 320 px, 1.4.11 (3 to 1 for control edges, focus and the parts of a chart), 1.4.12 text spacing, 1.4.13 hover content, 2.1.1 keyboard, 2.4.11 focus not hidden, 2.5.3 label in name, 2.5.8 target size, 3.3.1 errors in words, and 4.1.3 status messages. axe runs with the tags `wcag2a wcag2aa wcag21a wcag21aa wcag22aa` and reports **no** violations of any severity.
- **Documentation is in the manner of ASD-STE100 Simplified Technical English**, because agents are its main readers: one instruction a sentence, at most 20 words in a procedure and 25 in a description, active voice, present tense, one word for one meaning, no idiom. We say "in the manner of", never "conforms to".
- **Clean, modern, minimal, pleasing, flexible, easily adjusted.**
- **Named values interweave, in three layers.** (1) *Base*: `--ubc-color-*`, `--ubc-font`, `--ubc-text-*`, `--ubc-space-*`, `--ubc-radius`. (2) *Shared parts*, such as a control's edge or a surface's padding. (3) *One element's own*, such as `--ubc-chart-bar`. Layers 2 and 3 are never declared by us: they are read with the layer below as the fallback, `var(--ubc-chart-bar, var(--ubc-color-action))`. So a change to a base value reaches everything, at any depth of the page, and a change to one part reaches only that part. Every one is documented.
- **An app adjusts it by adding its own stylesheet.** Everything in `theme.css` is in `@layer ubc`, so an app's ordinary rules win whatever their order or specificity. Light and dark come from `light-dark()` and `color-scheme`, so one overriding line can set both.
- **Tables have zebra stripes by default**, and their **first row and first column can each look different** (after seeing `6ea639f`). The stripe and both headings are named values. Headings are chosen by meaning, `th scope="col"` and `th scope="row"`, never by position. Task 5.
- **The frame has more than one layout** (2026-12-22). Rich: *"keep ubc-app. We're going to need different layout options though, no? With a left hand sidebar perhaps? What about a footer? Does the menu collapse into a hamburger on small screens?"* `ubc-app` gains `layout="side"`, which puts the same links in a column on the left, an `aside` slot and a `footer` slot, and its links go behind a *Menu* button when they do not fit. The menu is part of `ubc-app`, not an element of its own. Task 3b.
- **Marked answers** are in this version: `ubc-choice` shows right, partly right or wrong, with an explanation. Task 6.
- **Three more plans are written beside this one**, and Rich approved all three on 2026-12-22: chat with prose and citations; specialist content (maths, diagrams, molecules); running a class. They are built after `0.1.0`.
- **Example themes** prove that different designs are possible: Task 8.

## Review Focus

1. **Data set before the script has loaded, or set twenty times a second** during a live poll: it shows the latest, once, and never flickers. *(Tasks 2, 4)*
2. **Hostile or odd text**: HTML, right-to-left writing, emoji, one enormous word, an empty string. *(Tasks 4, 5)*
3. **Someone typing when the page updates** keeps their words, focus and place. *(Task 6)*
4. **An agent that guesses**: an unknown attribute or badly shaped data gives one clear console warning naming the element and the right form, and never a blank page. *(Task 2)*
5. **An app that changes the look**: overriding the named values gives a readable page, or the check in Task 1 says which pair is not. *(Task 1)*

## Files

```
ubc-web-components/
  src/theme.css               the named values, and ordinary HTML styled with them
  src/base.ts                 what every element shares
  src/elements/<name>.ts      one file an element
  src/index.ts                defines them all; built as ubc.js
  src/node.js                 export const assetsDir: string, for a server to serve
  docs/                       one page an element, built from its examples
  examples/<name>/*.html      each a complete page; the docs show them and the tests run them
  SKILL.md                    how an AI agent uses the set, at most 4,000 characters
  custom-elements.json        generated: every attribute, property, event, slot, part and value
```
An app uses it like this, and **these names are fixed, because another plan relies on them**:
```js
import { assetsDir } from 'ubc-web-components'
app.use('/ui', express.static(assetsDir))          // serves /ui/theme.css and /ui/ubc.js
```
```html
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
```

---

### Task 1: The look, chosen by Rich

**Files:** Create the repository, `package.json`, `src/theme.css`, `examples/look/`, `scripts/check-theme.ts`; Test `tests/theme.spec.ts`

- [x] **Step 1: Three directions.** Make one sample scene three ways in plain HTML and CSS: a projector page mid-question with ten answers, the presenter's view of it, and the phone answering it. All three are UBC's style; they differ in type scale, density and character. Screenshot each at 1920 × 1080, 1440 × 900 and 390 × 844.
- [x] **Step 2: Show Rich the three together and stop until he chooses.** He may mix them. Record his words here.
  - **Chosen 2026-12-22.** Rich: *"I like both A and B. Let's go with A by default. But 'B' is a good example of another 'theme' for these components."* A projector page is **light** unless the page says `scheme="dark"`. The three are in `examples/look/`.
  - **What follows from it.** Direction A (`examples/look/a.css`) is the default look; its light projector is A's page in light, not `a-projector.png`'s navy, which is what `scheme="dark"` gives. Direction B must be reachable from A **by named values alone** (Task 8), so these are named values from the start: a bar's thickness and where it sits (a full band behind the words, or a line below them), the corner radius, heading weight and letter spacing, the header's background and text, a choice's background, edge and chosen look, and a stage's columns (question above its answers, or beside them).
  - **Bars.** A's drawn fill is too close to its track (under 3 to 1). A fill must be 3 to 1 against its track while the words over both stay at 4.5 to 1. This works in both schemes when the track is the page colour with a thin edge: near `#5496dc` on white under navy words, and near `#1a74d1` on navy under white words. Measure, then choose. Bar length is the share of `total`, as Task 4 says.
- [ ] **Step 3: `theme.css`** holds the choice as named values: `--ubc-color-{page,surface,text,muted,line,control,focus,action,on-action,good,warn,bad}` (`control` is the edge of an input and `focus` the focus ring: both 3 to 1), `--ubc-font`, `--ubc-text-{s,m,l,xl,stage}`, `--ubc-space-{1..6}`, `--ubc-radius`. It styles bare `h1` to `h3`, `p`, `a`, `button`, `input`, `select`, `textarea`, `fieldset`, `table` and `dialog`, so a page with no elements of ours already looks right. `button` has a main and a quiet form (`class="quiet"`), and `class="danger"`.
- [ ] **Step 4: Failing tests, then pass:** `check-theme` reports every text and background pair under 4.5 to 1 and exits 1; it passes ours in light and dark; it names the pair when a test sheet sets pale yellow on white; every `--ubc-` value used anywhere is defined.
- [ ] **Step 5: Commit** — `feat: the look, as named values`

### Task 2: The base every element stands on

**Files:** Create `src/base.ts`, `src/index.ts`, `src/node.js`; Test `tests/base.spec.ts`

**Interfaces — Produces:**
```ts
export abstract class UbcElement extends HTMLElement {
  static tag: string
  static styles: string                       // becomes one shared constructed stylesheet
  protected abstract render(): void           // called at most once a frame, after any change
  protected changed(): void                   // asks for a render
  protected send<T>(name: `ubc-${string}`, detail: T): boolean   // false when a listener prevented it
  protected warn(message: string): void       // once for each message on an element
}
export function define(...elements: (typeof UbcElement)[]): void // skips one already defined
```
- [ ] **Step 1: Failing tests:** 20 property changes in one task render once; a property set before the element is defined is kept; an unknown attribute on a `ubc-` element warns once, naming it and the nearest real one; loading the script twice does nothing; it all works under the strict policy in *Global Constraints*.
- [ ] **Step 2: Run** `npx playwright test tests/base.spec.ts` — FAIL. **Step 3: Implement. Step 4: Run** — PASS. **Step 5: Commit** — `feat: what every element shares`

### Task 3: The page: `ubc-app` and `ubc-stage`

**Files:** Create `src/elements/{app,stage}.ts`, `examples/{app,stage}/`; Test `tests/page.spec.ts`

- **`<ubc-app name="Weekly quiz" person="Ada Lee" sign-in="/login" sign-out="/auth/logout">`**: the header, a skip link, the main area. `person` absent shows *Sign in*. Slot `nav` takes links and marks the current page.
- **`<ubc-stage scheme="dark">`**: a page for a projector. Slots `title`, `aside` (a join code) and the default. **It fits its window without scrolling**, sizing its content to the space, from 1024 × 768 to 1920 × 1080. If content truly cannot fit at 24 px type, it scrolls the content alone and says how much more there is.

- [ ] **Step 1: Failing tests:** signed in and out; keyboard order; a stage holding a long question and eight bars has no page scroll at 1024 × 768, 1440 × 900 and 1920 × 1080, with nothing under 24 px; both readable with the script blocked.
- [ ] **Step 2–4: Fail, implement, pass. Step 5: Commit** — `feat: the app's frame, and a page for a projector`

### Task 4: `ubc-chart`

**Files:** Create `src/elements/chart.ts`, `examples/chart/`; Test `tests/chart.spec.ts`

**Interfaces — Produces:** `rows: { label: string; count: number }[]`; attributes `total` (else the sum) and `unit` (default `answers`). **Or it reads a `<table>` inside it**, a label column and a number column, which is what shows without the script.

- Horizontal bars, each with its label and number in the open. Fills the space it is given, growing its type on a `ubc-stage`. Bars move to new values in 200 ms.
- [ ] **Step 1: Failing tests:** both ways of giving data draw the same chart; no rows, and all zeros, each say *No answers yet*; twelve rows and 80-character labels stay readable at 320 px; a live region announces changes at most every 5 s; `rows` of the wrong shape warns and keeps the last good chart; `<img onerror>` in a label is shown as words.
- [ ] **Step 2–4: Fail, implement, pass. Step 5: Commit** — `feat: a chart readable from the back row`

### Task 5: `ubc-cards`, `ubc-table` and `ubc-message`

**Files:** Create `src/elements/{cards,table,message}.ts`, `examples/{cards,table,message}/`; Test `tests/lists.spec.ts`

**Interfaces — Produces:**
```ts
// ubc-cards: what people wrote
items: { id: string; text: string; by?: string; hidden?: boolean }[]
// attribute `moderate` adds Hide and Show; event ubc-hide: { id: string; hidden: boolean }
// ubc-table: improves the <table> inside it, or takes
columns: { key: string; label: string; number?: boolean }[];  rows: Record<string, string | number>[]
// attributes `sortable`, `filter`, `download="/results.csv"` (a link: the server makes the file)
// ubc-message: kind="empty|saved|failed|info", words in its slot; `saved` clears itself after 6 s
```
- Without `moderate`, an item marked `hidden` is not drawn **and warns: hidden words should never have been sent to this page**.
- [ ] **Step 1: Failing tests:** 300 cards arriving over 10 s keep scroll position and add in order; hiding fires the event once and does not change the card until `items` says so; a table sorts numbers as numbers and stacks at 390 px with each cell labelled; `failed` is announced at once and `saved` politely.
- [ ] **Step 2–4: Fail, implement, pass. Step 5: Commit** — `feat: answers, tables and what the page says`

### Task 6: `ubc-choice` and `ubc-writing`, which take answers

**Files:** Create `src/elements/{choice,writing}.ts`, `examples/{choice,writing}/`; Test `tests/answers.spec.ts`

- **`<ubc-choice name="q1" kind="one|many|rating" required>`** improves the `<label><input>` list inside it into large choices. `rating` keeps every number on one line at 320 px, up to ten.
- **`<ubc-writing name="reflection" max="500" keep="week-3">`** improves the `<textarea>` inside it: a count, room that grows, and with `keep` a draft held in this browser until the form is sent.
- **Marked answers** *(added by Rich, 2026-12-22)*: after the answer is sent, the server's next page shows which choices were right, partly right or wrong, what the person chose, and an explanation. In words and shape as well as colour, readable without the script, and heard by a screen reader with each choice. The right answer is never in a page that is still asking: the documentation says so first.
- Both submit with an ordinary form and use the browser's own checks and messages.
- [ ] **Step 1: Failing tests:** a plain form post carries the right values, with the script and without it; five numbers and ten each fit one line at 320 px; setting other attributes while someone types keeps their words and focus; a kept draft returns after a reload and is gone after sending; one person's draft on a shared computer can be cleared with `clear()`.
- [ ] **Step 2–4: Fail, implement, pass. Step 5: Commit** — `feat: choosing and writing an answer`

### Task 7: Documentation that people and agents get right first time

**Files:** Create `docs/`, `SKILL.md`, `README.md`, `custom-elements.json`; Test `tests/docs.spec.ts`

- [ ] **Step 1:** A page an element: what it is for and **when not to use it**; the smallest example; the common ones, live, with Copy; every attribute, property, event, slot, part and value, from `custom-elements.json`; how to change its look.
- [ ] **Step 2:** `SKILL.md` has `name` and a `description` beginning *"Use when"*, a table of which element for which need, one whole page for each of phone, laptop and projector, and the five commonest mistakes.
- [ ] **Step 3: Failing tests, then pass:** every example runs with no console message and passes axe; every example in the docs and in `SKILL.md` is a file in `examples/`; nothing public is missing from the reference.
- [ ] **Step 4: Try it on somebody who has not seen it.** Give a fresh agent `SKILL.md` alone and ask for a sign-up page for field trips, then a projector page of results. It should use the right elements with nothing invented. Fix the words, not the agent, and try a new one. Record each try here.
  - **Tries 1 and 2, 2026-12-22** (Sonnet, Haiku; SKILL.md alone; a field trip sign-up and a projector). Both worked the first time on a small server. Wrong: a full trip filled 58% of its bar, because nothing said that `total` makes a full bar mean 24 places; the words at the ends of a rating went into the question; one colour left the header navy. The words changed, and `--ubc-color-brand` was made.
  - **Tries 3 and 4, 2026-12-23** (Sonnet, Haiku; a question board with a presenter and a projector, in dark red). Both worked the first time: a rude question was hidden by a double-click, stayed hidden, was never sent to the projector again, and came back with Show. No console message, and nothing from axe. Haiku read "the newest 8" as something that the element does; it now says "send the newest 8".
- [ ] **Step 5: Commit** — `docs: for people and for agents`

### Task 8: Example themes

**Files:** Create `examples/themes/<name>.css` (four), `examples/themes/index.html`, `docs/themes.md` or its built page; Test `tests/themes.spec.ts`

- Four themes, **one of them direction B** (`examples/look/b.css`), that are plainly different designs, not four colours: they differ in type, density, shape and character. **Each is one stylesheet, added after `theme.css`, that only sets named values**; no element is changed and no selector reaches inside one. If a design cannot be made that way, a named value is missing: add it to the element, and record it here.
- One page shows the same app (projector, presenter, phone) in every theme with a plain control to switch.
- [ ] **Step 1: Failing tests, then pass:** every theme passes `check-theme` and axe in light and dark, on every example page; each theme file holds only `--ubc-` declarations; nothing scrolls sideways at 320 px.
- [ ] **Step 2:** Document how to make a theme, in the smallest steps, with `check-theme` as the last one.
- [ ] **Step 3: Commit** — `feat: example themes, made of named values alone`

### Task 9: Ready to hand over

- [ ] **Step 1: Test the package:** `npm pack`, install it in an empty Express app, serve it as in *Files*, and open each example. No install script; only `dist`, `docs/`, `SKILL.md`, `custom-elements.json`, the licence and the README ship; under 40 KB compressed.
- [ ] **Step 2: Rebuild the trial's three screens** with it (projector, presenter and phone) using made-up data, and set them beside `pi-*.png`.
- [ ] **Step 3: Rich looks at those on a real projector and a real phone.** His changes come first. Then he publishes `0.1.0`.
- [ ] **Step 4: Tell whoever holds `docs/plans/2026-12-22-better-apps.md`** that Task 8 there may start. Commit.

## Not in this version

QR join, file upload, time slots, a question editor, and answers with sources. Each is its own small task once this set is in use and an app has asked for it.

## What executing this plan found

*(filled in as it runs)*

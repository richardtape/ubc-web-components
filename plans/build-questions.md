# ubc-question Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An extra, `<ubc-question kind layout>`, for four kinds of question in three looks, that is an ordinary form with no script.

**Architecture:** The real `select` and `input` fields stay in the page and hold the answer. The element reads the HTML into one model. A look draws a *face* beside the hidden source, or improves the source in place, and changes the answer only through the model. Errors, marks, spoken words, exam state and the copy guard are written once, in the shared part.

**Tech Stack:** TypeScript with no run-time dependency, esbuild through `scripts/build.ts`, Playwright and axe. Node 24.

**Spec:** `plans/design-questions.md` (Rich approved it on 2026-12-25). The drawings are `designs/site/designs/{lines,pieces,turns}/` in the worktree `questions` (git ignores them): copy their look and behaviour, not their code structure.

## Global Constraints

- The script `question.js`: Rich, 2026-12-25: *"increasing the limit is fine. Get it right."* The limit in `tests/docs.spec.ts` stands just above the real size, with the reason. No behaviour goes to save bytes.
- No run-time dependency, no request, no inline style or script. The policy is `default-src 'self'; style-src 'self'; script-src 'self'`.
- Words from people go in with `textContent` or as cloned nodes, never `innerHTML`.
- **The right answer is never in a page that still asks.** A mark or a `data-answer` in an open question closes it and warns.
- The fields post the same names and values with and without the script. The page never changes what a person typed.
- The styles of the looks are in the script, in `@layer ubc`. `src/theme.css` has only what shows before the script, without it, and on paper.
- Nothing needs a drag. All works with a keyboard. What you press is 44 px or more. No sideways scroll at 320 px or with 200% text. Colour is never the only sign. Movement is off for reduced motion.
- Use the named values of the theme, never a colour of your own. Our own words are English, set with `setWords`, so they get `lang="en"`.
- Sentences in docs and comments: short, active, under 20 words. Never write that an element conforms to WCAG.
- Tests first. A new test must fail on the old code before it counts. A log counts only when it says how many tests passed.
- Every browser run goes through `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh`, with one browser for each turn, `--workers=2`, and `--output` in your own scratch folder.
- Do not edit `SKILL.md`, `GUIDE.md`, `EXTRAS.md`, `docs/` or `custom-elements.json` by hand. No push, no merge, no install, no `git add -A`.

## Review Focus

1. A person answers half, goes Back or reloads: the browser puts values in the fields with no event, and each look must show them. (Task 1, `pageshow`; Tasks 4 to 6)
2. The app replaces the HTML inside while the person is in the middle, or clones the element (HTMX, history): no double face, no lost focus, no old error. (Task 1)
3. A formula or a picture as a line or a partner, with no words at all: each button still has a name. (Tasks 4 to 6)
4. Two questions with the same `kind` in one form, and a question in Arabic or French: ids, names and `lang` stay right. (Task 1, and Tasks 4 to 6)
5. A phone keyboard that writes `,`, a non-breaking space or a Unicode minus into a number. (Task 2)

## Files

| File | Holds | Task |
|---|---|---|
| `src/elements/question.ts` | `UbcQuestion`: settings, warnings, the choice of the look, the doc comment | 1 |
| `src/question.ts` | The script: `define(UbcQuestion)` | 1 |
| `src/question/model.ts` | Reads the HTML into `Question`, `Part`, `Choice` | 1 |
| `src/question/closed.ts` | The marked, sent and closed view that `turns` and `lines` share | 1 |
| `src/sheet.ts` | `addSheet(near, css)`: one stylesheet for the root around an element (`ubc-menu` uses it later) | 1 |
| `src/number.ts` | `readNumber`, `writeNumber` | 2 |
| `examples/question/*`, the block in `src/theme.css` | Whole pages, the example server, the look with no script | 3 |
| `src/question/turns.ts`, `lines.ts`, `pieces.ts` | One look each, with its styles as a string | 4, 5, 6 |
| `pages/ubc-question.html`, `pages/question-server.html`, `pages/EXTRAS.md`, `src/types.ts` | The docs | 7 |

Tasks 1, 2 and 3 run at the same time, each in its own worktree. Then 4, 5 and 6 at the same time. Then 7 and 8. Two failures are expected until Task 7: `docs.spec` asks for a page and for the made files.

All three looks are built at once, because Rich asked for as much at the same time as possible.

---

### Task 1: The shared part

**Files:**
- Create: `src/elements/question.ts`, `src/question.ts`, `src/question/model.ts`, `src/question/closed.ts`, `src/question/turns.ts`, `src/question/lines.ts`, `src/question/pieces.ts` (the last three as the stub below), `src/sheet.ts`
- Modify: `src/extras.ts` (one line `'ubc-question': 'question'`), `src/types.ts` (as the other extras), `src/answer.ts` (`Control` also takes `HTMLSelectElement`), `tests/docs.spec.ts` (one line in `limits`: `question: 17_000`, with the reason)
- Test: `tests/question.spec.ts`

**Interfaces:**
- Consumes: `UbcAnswer`, `setProblem`, `makeNote`, `describe` (`src/answer.ts`), `makeVoice` (`src/announce.ts`), `setWords` (`src/language.ts`). `readNumber` comes from Task 2: until it is merged, import it from `src/number.ts` that you create with this signature and `Number()` as its body. Task 2 replaces that file.
- Produces, in `src/question/model.ts`:

```ts
export type Field = HTMLInputElement | HTMLSelectElement
export type Kind = 'order' | 'match' | 'blank' | 'number'
/** One answer that a person can choose. `words` gives new copies of the nodes to show, with a formula or a picture. */
export type Choice = { value: string; name: string; words(): Node[] }
/** One field, and what the page says about it. For `order` it is one line, and its value is its place, from "1". */
export type Part = {
  field: Field
  /** Words for errors, buttons and a screen reader. */
  name: string
  /** New copies of the nodes of its label. Empty for a blank and a number. */
  words(): Node[]
  /** Empty when a person types. */
  choices: Choice[]
  /** From the server, in a closed question. */
  mark?: HTMLElement
  answer?: HTMLElement
}
export type Question = {
  kind: Kind
  host: HTMLElement
  fieldset: HTMLElement
  /** The <ol>, <ul> or <p> that holds the fields. */
  source: HTMLElement
  parts: Part[]
  shared: boolean
  /** The error shows now. */
  isAsked: boolean
  /** The parts with no answer. */
  left(): Part[]
  /** Writes values and sends `input` and `change` once for each field that changed. */
  set(values: ReadonlyMap<Part, string>): void
  /** The lines that have a place, in their order. Only for `order`. */
  placed(): Part[]
  say(words: () => Words): void
  /** Tells a stage that the size changed. */
  refit(): void
}
/** Makes the look once. `draw` brings it up to date and keeps the focus. `focus` goes to the control of a part that needs an answer. */
export type Look = (question: Question, face: HTMLElement) => { draw(): void; focus(part: Part): void }
```
- `src/question/{turns,lines,pieces}.ts` each export `const look: Look` and `const styles: string`. The stub: `look` shows the source as it is, `focus` focuses the field, `styles` is `''`.
- `src/question/closed.ts` exports `drawClosed(question: Question, face: HTMLElement): void`: a row for each line, with the answer of the person, its mark and its `data-answer`. `pieces` may draw its own.
- `src/sheet.ts` exports `addSheet(near: Element, css: string): void`. It adds each css once to the root around the element, after what is in `adoptedStyleSheets`, and never replaces that list. It stands in `@layer ubc`. A shared symbol (as `came` in `src/extras.ts`) marks it, so two extras with a copy of the helper add it once. An element that moves to another root or document calls it again, and gets a sheet made for that document. **It is a commit of its own, the first of this task, with its own `tests/sheet.spec.ts`,** because the branch `menu` takes it too.

**How the element works:**
- The face is a `<div class="ubc-face">` after the source, made by us and kept in a `WeakSet`. A face that we did not make (from `cloneNode`) goes, and the source shows again. The observer of `UbcAnswer` must not hear our own face, or it draws for ever.
- `layout`: `turns`, `lines` or `pieces`. An unknown one warns and gives `turns`. `kind` is required: a missing or unknown one warns, and the form stays as it is.
- Pairs that are the same: `number` in `pieces` uses the look `turns`. A `blank` with at least one typed field in `pieces` uses `lines`. The element decides this, in one table.
- Closed: `fieldset:disabled`. Without marks it draws only the answer of the person.
- The first missing part gets our message, on its real field, and the browser stops the form. When the field is hidden, the element cancels the browser's own bubble and calls `focus(part)`.

- [ ] **Step 0: The helper.** Write `tests/sheet.spec.ts`, see it fail, write `src/sheet.ts`, see it pass, and commit `feat: a sheet of an extra for the page around it`:

```ts
test('it adds the sheet after the sheets of the page, and keeps those')
test('it adds one sheet for each root, also from two copies of the helper')
test('an element that moves to a shadow root or to a frame has its look there')
test('one class of an app wins, light and dark')
test('it works under the strict policy, with no inline style')
```
- [ ] **Step 1: Write the failing tests** in `tests/question.spec.ts`, with HTML from the design page set in a blank page:

```ts
test('it posts the same fields with and without the script')            // FormData entries are equal, for each kind
test('a half order says how many are left, and sends nothing')          // error: "Put all 4 lines in order. 2 are left."
test('a half match, blank and number say what is missing')              // "Choose an answer for each line. 1 is left." / "Fill each blank. 1 is left." / "Write a number." / "Choose a unit."
test('the focus goes to the first part with no answer')
test('a number that is unclear or not a number stops the form')         // "Do you mean 12500 or 12.5? Write it without a comma." for `12,500` / "Write only the number."
test('a question with no required can go with no answer')               // half an order still stops: the error is the same
test('two lines with one partner stop the form, and with shared they do not') // "You chose “Builds proteins” for two lines. Choose another for one of them."
test('a mark or data-answer in an open question closes it and warns')   // fieldset.disabled, and nothing of the answer shows
test('sent with no marks: the page shows the answer and no result')     // no [data-mark], and the words of no right answer
test('marks and right answers show beside each part, in words')
test('a result that comes later is said once, or gets the focus')       // as in ubc-choice
test('Back, a reload and reset show what the fields hold')
test('a clone has one face, and no old error')
test('new HTML inside keeps the element working and the focus in it')
test('data-partners pairs by data-value, not by place')                 // shuffle one list only
test('a line with a picture has the name of data-name, and one with neither warns')
test('an unknown kind or layout warns once, and the form still works')
test('one class of an app wins over the styles of a look')              // addSheet in @layer ubc
test('hostile words show as words')                                     // <img src=x onerror=alert(1)>, Arabic, 2,000 letters
test('drawing does not cause drawing')                                  // count renders for 1 s: at most 2
```
- [ ] **Step 2: Run them and see them fail.** `turn.sh npx playwright test tests/question.spec.ts --project=chromium --workers=2 --output=<scratch>`. Expected: all fail, `ubc-question` is not defined.
- [ ] **Step 3: Write the shared part**, as above.
- [ ] **Step 4: Run them again** with `tests/answers.spec.ts` and `tests/extras.spec.ts`. Expected: all pass. `npx tsc` prints nothing.
- [ ] **Step 5: Measure.** Report the bytes of `dist/question.js` with the three stubs. The limit is 7,000.
- [ ] **Step 6: Commit** each file by its name: `feat: the shared part of ubc-question`.

### Task 2: readNumber

**Files:**
- Create: `src/number.ts`, `tests/number.spec.ts`
- Modify: `src/node.ts` (one export line), `src/types.ts` (only if the other functions of `node.ts` are there)

**Interfaces:**
- Produces:
```ts
export type Reading = { number: number; problem?: undefined } | { number?: undefined; problem: 'unclear' | 'not a number' }
/** Reads what a person typed. Empty words are "not a number". */
export function readNumber(typed: string): Reading
/** How people write it: "3 × 10⁸" for "3e8". Undefined when the words are already as people write them, or are not a number. */
export function writeNumber(typed: string): string | undefined
```

- [ ] **Step 1: Write the failing tests**, one table in the test:

| Typed | Result |
|---|---|
| `0.5`, `0,5`, `,5`, `.5`, ` 0.5 ` | 0.5 |
| `3,14` | 3.14 |
| `0,125`, `-0,125` | 0.125, −0.125 |
| `1.000` | 1 |
| `1 000`, `1\u00a0000`, `1\u202f000` | 1000 |
| `1,234.5`, `1.234,5` | 1234.5 |
| `1,234,567`, `1.234.567` | 1234567 |
| `3e8`, `3E8`, `3 x 10^8`, `3×10^8`, `3·10⁸`, `3*10^8`, `3 × 10⁸` | 3e8 |
| `3,98 × 10⁻¹⁹`, `3.98e-19`, `3.98 x 10^−19` | 3.98e-19 |
| `-4`, `−4`, `+4` | −4, −4, 4 |
| `10^3`, `10³` | 1000 |
| `1,000`, `3,142`, `12,500`, `-1,000` | unclear |
| `1/2`, `5 km`, `five`, empty, `1..2`, `1,2,3`, `12 34`, `1e999`, `NaN`, `Infinity`, `0x10` | not a number |

And `writeNumber`: `3e8` gives `3 × 10⁸`, `3.98e-19` gives `3.98 × 10⁻¹⁹`, `3,5x10^2` gives `3,5 × 10²`; `19.6`, `3 × 10⁸` and `five` give undefined. A string of 100,000 characters returns in under 50 ms.
- [ ] **Step 2: Run and see them fail**, then **Step 3: write it**, then **Step 4: run and see them pass.** Also test that `dist/node.js` exports `readNumber`.
- [ ] **Step 5: Commit** `feat: readNumber reads a number as a person types it`.

### Task 3: The pages, the server, and the look with no script

**Files:**
- Create: `examples/question/{order,match,blank,number}.html` (the smallest of each kind), `long.html` (canada, ethics, pvalue), `formulas.html` (growth, graphs, burn, photon), `lines.html` and `pieces.html` (the quiz of the four smallest in that look), `exam.html` (sent, no result), `marked.html` (partly right, with the right answers), `projector.html` (`ubc-stage`), `server.js`, `tests/question-pages.spec.ts`, `tests/question-server.spec.ts`
- Modify: `src/theme.css`, one block before the bands, and the two lists at "The words of a band"

**Interfaces:**
- Consumes: the HTML of the design page. The content is `designs/content.js` in the worktree `questions` (the 14 questions, with the space after "log" and "sin" of `designs/site/designs/content.js`).
- `examples/question/server.js` follows `examples/upload/server.js`: it shuffles lines and partners for each person, keeps that order, checks each value against what it offered, marks with `readNumber`, and sends marks only after the answer. It has a switch for an exam. Until Task 2 is merged, import `readNumber` from `ubc-web-components` all the same and leave its tests failing: say which.

- [ ] **Step 1: Write the failing tests:**

```ts
checkExamples([...])                                                    // all pages of the list
test('with no script each kind can be answered and posts')              // open with script: false
test('with no script nothing is cut at 320 px, and with 200% text')
test('a blank never tells the length of its answer')                    // all typed blanks of one question have one width
test('the server never sends the right answer before the question is sent') // read each response as text: no data-mark, data-answer, data-explains; no name, id, value or order goes with it; each order of the lines is as likely as the others, also the right one
test('the server refuses a value that it did not offer, two lines with one place, and a second answer')
test('two people get their own order, and see only their own answer')   // startClass
test('in an exam the answer page has no result')
```
- [ ] **Step 2: Run and see them fail. Step 3: Write the pages, the server and the styles. Step 4: Run and see them pass.** The element is not there yet: run the tests that need no script.
- [ ] **Step 5: Look at pictures** of each page with no script, at 390 and 1280 px, light and dark. Improve them.
- [ ] **Step 6: Commit** `feat: the pages and the example server of ubc-question`.

### Task 4: The look `turns`

**Files:** Modify `src/question/turns.ts`. Test: `tests/question-turns.spec.ts`. No other file: say what you need from the shared part.

**Interfaces:** Consumes `Look`, `Question`, `Part`, `Choice`, `drawClosed`. Produces `look` and `styles`. It draws all four kinds.

- [ ] **Step 1: Write the failing tests:**

```ts
test('order: each press gives the next place, and the last line places itself')   // water: 3 presses; values 2, 4, 1, 3 for Condensation, Runoff, Evaporation, Precipitation
test('order: Change on place 2 asks again from place 2, and the rest keep their order')
test('match: a used partner says for which line, and a press moves it')           // "Used for Nucleus"; with shared it stays for both
test('blank: the sentence stays in sight, and the open blank is marked')
test('number: a large field, then the unit as choices, and 3e8 is read back')     // "3 × 10⁸"
test('a keyboard alone answers each kind, and the focus is always in sight')
test('a screen reader hears "Condensation, now 2 of 4", once')
test('a double tap gives one answer')
test('every state is as in the drawing')                                         // untouched, half, error, sent, right, partly, wrong, closed
test('320 px, 200% text, wide spacing, forced colours, dark: nothing is cut, 44 px')
test('on a stage all 14 questions fit in 1280 x 720 or scroll inside')
test('the page above does not move when the script comes')                       // hold question.js back; report how much the page below moves
```
- [ ] **Step 2: See them fail. Step 3: Write it. Step 4: See them pass.** Compare pictures with the drawing: laptop, phone, dark, stage.
- [ ] **Step 5: Measure** (3,300 bytes) **and commit** `feat: the look turns of ubc-question`.

### Task 5: The look `lines`

**Files:** Modify `src/question/lines.ts`. Test: `tests/question-lines.spec.ts`. No other file.

**Interfaces:** As Task 4. It improves the source in place for `match`, `blank` and `number`, so the real fields stay in sight.

- [ ] **Step 1: Write the failing tests:** the last six of Task 4, and

```ts
test('order: before an answer no line has a number, and the form says so')        // "Move a line, or tick this if the order is right."
test('order: a move or the tick is an answer, and posts places 1 to n')
test('order: the focus and the pointer stay with the line that moved')            // two quick presses at one spot move one line two places
test('order: Home, End and the arrow keys move a line, and a drag by its number does too')
test('match: partners with a formula are open choices, and others a native list')
test('number: the field and its unit are one control')
test('a letter that touches a blank stays with it at 320 px')                     // j’ and its blank
```
- [ ] **Step 2: See them fail. Step 3: Write it. Step 4: See them pass, and compare pictures. Step 5: Measure and commit** `feat: the look lines of ubc-question`.

### Task 6: The look `pieces`

**Files:** Modify `src/question/pieces.ts`. Test: `tests/question-pieces.spec.ts`. No other file.

**Interfaces:** As Task 4. It draws `order`, `match` and a blank to choose. It draws its own closed view: the right piece beside a wrong one, from the value of `data-answer`.

- [ ] **Step 1: Write the failing tests:** the last six of Task 4, and

```ts
test('a press sends a piece to the next empty place, and the tray keeps its height')
test('a press on a filled place takes its piece back, and on an empty one chooses it')
test('with all places full, a left-over piece replaces the place that a person chooses')
test('a shared partner stays in the tray')
test('arrow keys on a filled place of an order move the piece, and the focus follows')
test('on a phone the tray is in sight while places are empty')
test('a finger scrolls over the tray and moves nothing')
test('a piece that is a formula or a picture has the name of data-name')
```
- [ ] **Step 2: See them fail. Step 3: Write it. Step 4: See them pass, and compare pictures. Step 5: Measure and commit** `feat: the look pieces of ubc-question`.

### Task 7: The docs

**Files:** Create `pages/ubc-question.html`, `pages/question-server.html`. Modify `pages/EXTRAS.md` (one section, at most 1,300 characters), `pages/index.html` and `scripts/docs.ts` (one line each, for the server page). Run `npm run docs` and commit what it makes.

- [ ] **Step 1:** Run `tests/docs.spec.ts`, `guides.spec.ts` and `extras.spec.ts`, and see what they ask for.
- [ ] **Step 2: Write the page:** when to take it and when `ubc-choice`; the table of looks, with the pairs that are the same; one live example of each kind; formulas and pictures; the states; marks, `data-answer` and the exam; `readNumber`; what the page below does when the script comes, with the measured numbers; when not to use it. **The server page:** shuffle, check, mark, time is up, with the whole `server.js`.
- [ ] **Step 3: Write the section for agents**, tried by a fresh agent: with only `SKILL.md` and `EXTRAS.md` it writes a match question that works.
- [ ] **Step 4:** All three specs pass, and `npx tsc` is silent. **Commit** `docs: ubc-question`.

### Task 8: Attack, and the whole

- [ ] **Step 1:** A fresh reviewer attacks: finds a right answer in a page that asks, posts what the page never offers, writes hostile words, and takes parts out one at a time to see that a test fails.
- [ ] **Step 1b: A slow connection** (the coordinator asks for it), in each look, at 390 and 1280 px, with `question.js` 3 s late: the page is a complete form and stands still while it waits. A person has chosen two places and typed half a number, and is in a field when the script comes. Then nothing that they did is lost, the focus is in the same part, and the page moves no more than the docs say. Also when they have sent the form before the script came.
- [ ] **Step 1c:** The table of bytes by part, for the handover. The limit is at most 26,000. Over that, write to the coordinator.
- [ ] **Step 2:** Mend. Somebody new looks at only the mends. **Only what is Critical or Important:** a lost answer, a wrong action, a secret in the page, something that a person cannot reach, read or see. The rest goes into the handover under "known, not mended", with its case.
- [ ] **Step 2b:** When all is joined and green, one fresh agent takes out what is there twice and what no test needs, with no change that a person sees. If that is little, it is a good answer too.
- [ ] **Step 3:** In Chromium, Firefox and WebKit, one turn each: all `question*` and `number` specs, `docs`, `guides`, `extras`, `creating`, `bands`, `theme`, `themes`, `page`, `answers`. For WebKit first run `node .superpowers/tools/checks/webkit-press.mjs`.
- [ ] **Step 4:** Rich sees the real pages. Then the handover to the coordinator.

---

## WCAG 2.2, A and AA: how each is met, and what shows it

"All looks" is the group of tests that Tasks 4 to 6 share. A row with "docs" is the work of the app, and our page says so.

| Criteria | How | Shown by |
|---|---|---|
| 1.1.1 | A picture or a formula has `alt`, `aria-label` or `data-name`. None gives the answer | Names in Tasks 1, 6; docs |
| 1.2.1 to 1.2.5, 1.4.2 | No sound and no video | Nothing to test |
| 1.3.1, 1.3.2 | `fieldset`, `legend`, lists. A line and its partner are in one row | Task 1, axe |
| 1.3.3, 1.4.1 | Marks have words and a shape. No text says "the red one" | Forced colours, all looks |
| 1.3.4 | Works in both directions of a screen | 844 × 390, all looks |
| 1.3.5 | It asks for no data about the person | Nothing to test |
| 1.4.3, 1.4.11 | Named values. Words 4.5 to 1, edges 3 to 1 | `contrast`, light and dark |
| 1.4.4, 1.4.10, 1.4.12 | Rows wrap. Blanks have a width in `ch` with a limit | 200%, 320 px, spacing, all looks |
| 1.4.5, 1.4.13 | No words in pictures. Nothing opens on hover | Review |
| 2.1.1, 2.1.2, 2.1.4 | Buttons and fields. No keys of one letter | Keyboard tests |
| 2.2.1, 2.2.2, 2.3.1 | No time limit. Nothing moves by itself or flashes | Docs, reduced motion |
| 2.4.1, 2.4.2, 2.4.5 | Of the page | Docs, `ubc-app` |
| 2.4.3, 2.4.7, 2.4.11 | The focus follows the line. A header in place never covers it | Keyboard tests, with `ubc-app` |
| 2.4.4, 2.4.6 | "Change Condensation, place 2" and not "Change" for a screen reader | Names, all looks |
| 2.5.1, 2.5.2, 2.5.4 | One press, on release. No gesture, no movement | Mouse tests |
| 2.5.3 | The name of a button begins with the words that show | All looks |
| 2.5.7 | A drag is only an extra | Keyboard and press tests |
| 2.5.8 | 44 px | `tooSmall` |
| 3.1.1, 3.1.2 | Our words have `lang="en"`, and the words of the page keep theirs | French and Arabic tests |
| 3.2.1, 3.2.2 | Focus and choice change only the question | All looks |
| 3.2.3, 3.2.4, 3.2.6 | One design for each kind. Of the page for help | Review, docs |
| 3.3.1, 3.3.2, 3.3.3 | The error says what is missing and how to mend it | Task 1 |
| 3.3.4 | A person can check and change until they send | Docs |
| 3.3.7, 3.3.8 | Nothing is asked twice. No sign-in here | Task 1 |
| 4.1.2, 4.1.3 | Real buttons and fields. One status, said once | Task 1, all looks, axe |

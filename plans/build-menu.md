# ubc-menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An extra, `<ubc-menu about layout>`: a button that opens a short list of actions, in three layouts, that is a `<details>` in an ordinary form with no script.

**Architecture:** The links and buttons of the app stay in the page, in their form. The shared part replaces the behaviour of `<details>` with a button, a list and a question, and owns the keys, the focus, the names and what is sent. A layout only decides where the panel is, and how it opens and closes.

**Tech Stack:** TypeScript with no run-time dependency, esbuild through `scripts/build.ts`, Playwright and axe. Node 24.

**Spec:** `plans/design-menu.md` (Rich approved it on 2026-12-25). The drawings are `designs/site/designs/{card,sheet,strip}/` in the worktree `menu` (git ignores them): copy their look and behaviour, and mend what the design page lists under "What to mend".

## Global Constraints

- The script `menu.js`: under 10,000 bytes, set just above its real size at the end (`gzipSync`, as `tests/docs.spec.ts` measures). Shared part with the base: at most 4,600. Each layout, with its styles: at most 1,100. The third layout is merged only after a table of the bytes. Over 10,000, the table goes to the coordinator first.
- No run-time dependency, no request, no inline style or script. The policy is `default-src 'self'; style-src 'self'; script-src 'self'`. A script may set `element.style`.
- Words from people go in with `textContent`. The element sends nothing itself: the form of the app does.
- **A dangerous action is never one slip away.** It is sent with `asked=yes` only after a yes.
- Every word can change, as the design page says. Our own words are English, set with `setWords`, so they get `lang="en"`.
- It is a button that opens a list of links and buttons. Never `role="menu"`.
- The styles of the layouts are in the script, through `addSheet` in `src/sheet.ts`. `src/theme.css` has only what shows before the script, without it, and on paper.
- All works with a keyboard. What you press is 44 px or more. No sideways scroll at 320 px or with 200% text. Colour is never the only sign. Movement is off for reduced motion. Named values of the theme, never a colour of your own.
- Sentences in docs and comments: short, active, under 20 words. Never write that an element conforms to WCAG.
- Tests first. A log counts only when it says how many tests passed. Every browser run goes through `turn.sh`.
- Do not edit `SKILL.md`, `GUIDE.md`, `EXTRAS.md`, `docs/` or `custom-elements.json` by hand. No push, no merge, no install, no `git add -A`.

## Review Focus

1. The app takes the row away, or writes the table again, while its menu is open: nothing stays open over the page, and the focus is not lost. (Task 3)
2. 200 menus in one table: the page opens fast, and each button has its own name. (Task 3)
3. A menu inside a `<dialog>`, inside a box that scrolls, and in the shadow root of an app. (Tasks 4 to 6)
4. The form of the app has `required` fields that are empty, or the app stops `submit`. The menu closes, and the question does not hang. (Task 3)
5. A phone turned on its side, or a keyboard that opens on it, while a sheet is open. (Task 5)

## Files

| File | Holds | Task |
|---|---|---|
| `src/table.ts` | `marked` leaves out `ubc-menu` | 1 |
| `examples/menu/*`, a block in `src/theme.css` | Whole pages, the example server, the look with no script | 2 |
| `src/elements/menu.ts`, `src/menu.ts`, `src/menu/place.ts`, stubs of the layouts | The element, its script, and where a panel fits | 3 |
| `src/menu/card.ts`, `sheet.ts`, `strip.ts` | One layout each, with its styles as a string | 4, 5, 6 |
| `pages/ubc-menu.html`, `pages/EXTRAS.md` | The docs | 7 |

Tasks 1 and 2 stand alone. Task 3 needs the commit of `src/sheet.ts` from the branch `questions-shared`. Then 4, 5 and 6 at the same time. Then 7 and 8. Two failures are expected until Task 7: `docs.spec` asks for a page and for the made files.

---

### Task 1: ubc-table does not read a menu

**Files:** Modify `src/table.ts` (`marked` also skips `ubc-menu`, beside `svg, canvas`). Test: `tests/table-menu.spec.ts`.

- [ ] **Step 1: Write the failing tests.** The table has Student, Grade and a last column where each cell is `<a href>Open</a>` and a `ubc-menu` with Rename, Copy and Delete. The element is not defined: the closed `<details>` alone shows the fault.

```ts
test('a search for "delete" finds no row, and one for "open" finds each')
test('a column sorts by its own words when each cell has a menu too')
test('a column of only menus has no sort button, and its heading is right')
test('on a phone the blocks have the right headings beside a menu')
test('a table from rows is as before')
test('what download gives is as before')   // `download` is an address of the app: show that no menu word goes into it, or say that the function is not used there
```
- [ ] **Step 2: Run and see them fail** (those about the search at least; say which pass already, and keep them). **Step 3: Change `marked`. Step 4: Run them with `table.spec` and `tables.spec`, in three browsers.** Also measure `dist/ubc.js` before and after.
- [ ] **Step 5: Commit** `fix: ubc-table does not read the words of a menu`.

### Task 2: The pages, the server, and the look with no script

**Files:**
- Create: `examples/menu/{smallest,table,post,booking,card,strip,dots,dialog,french}.html`, `ask.html` (the page that asks, with no script), `server.js`, `delete.js` (a script of an app: it listens to `submit`, removes the row, says so in `ubc-message` and moves the focus), `dialog.js` (an app's own dialog, with `go()`), `tests/menu-pages.spec.ts`, `tests/menu-server.spec.ts`
- Modify: `src/theme.css`, one block before the bands, and the two lists at "The words of a band"

**Interfaces:** Consumes the HTML of the design page. The content is `designs/content.js` in the worktree `menu`. `french.html` has every word in French, with `aria-label` on the `<summary>` and `close="Fermer"`.

- [ ] **Step 1: Write the failing tests:**

```ts
checkExamples([...])                                                  // all pages
test('with no script the actions open, and each one posts or leads somewhere')
test('with no script, Delete goes to a page that asks, and only its yes deletes')
test('the server refuses a post from another site, and an action on a thing of another person')  // startClass
test('the server deletes nothing without asked=yes')
test('with no script nothing is cut at 320 px, and with 200% text, in a table too')
```
- [ ] **Step 2: See them fail. Step 3: Write them. Step 4: See them pass** (the element is not there yet: name the tests that wait for it). **Step 5: Look at pictures**, 390 and 1280 px, light and dark. **Step 6: Commit** `feat: the pages and the example server of ubc-menu`.

### Task 3: The shared part

**Files:**
- Create: `src/elements/menu.ts`, `src/menu.ts`, `src/menu/place.ts`, `src/menu/card.ts`, `src/menu/sheet.ts`, `src/menu/strip.ts` (the last three as the stub below)
- Modify: `src/extras.ts` (one line `'ubc-menu': 'menu'`), `src/types.ts`
- Test: `tests/menu.spec.ts`

**Interfaces:**
- Consumes: `addSheet(near: Element, css: string): void` from `src/sheet.ts`, `UbcElement`, `setWords`.
- Produces, in `src/elements/menu.ts` (type) and `src/menu/place.ts`:

```ts
/** What a layout gets. The panel holds the list, or the question. The element made it, and it is in the page. */
export type Menu = {
  host: HTMLElement
  button: HTMLButtonElement
  panel: HTMLElement
  about: string
  /** Closes the menu. The focus goes to the button, unless the person pressed another control. */
  close(): void
}
export type Layout = (menu: Menu) => {
  open(): void
  /** The panel shows other things now: the question in place of the list. */
  changed(): void
  close(): void
}
/** Below the button, or above, or beside, inside the window. It follows the button each frame until `stop`. `lost` is called when the button is out of sight. */
export function follow(button: Element, panel: HTMLElement, lost: () => void): { place(): void; stop(): void }
```
- Each layout file exports `const layout: Layout` and `const styles: string`. The stub shows and hides the panel below the button, and `styles` is `''`.
- Event `ubc-menu-ask`, `detail: { action: string; about: string; go(): void }`, cancelable. After `preventDefault()` the menu closes, and `go()` sends with `asked=yes`, once.

- [ ] **Step 1: Write the failing tests:**

```ts
test('the button has the word of the summary, and its name has about')      // "Actions for Ice core data"
test('each word can change: summary, aria-label, close, question, note and buttons')
test('an empty summary says Actions, and no about warns once')
test('dots show three dots, and the name stays')
test('Tab, arrow keys, Home and End go through the lines, and Escape goes back to the button')
test('a press outside closes it, and the focus stays on the control that was pressed')
test('only one menu is open in a page')
test('an action posts the same fields as with no script, and a link leads to its page')
test('Delete asks, the focus is on Keep it, and a yes posts asked=yes')
test('Delete never posts asked=yes for another action after a no')
test('a double press and a held key delete nothing')
test('ubc-menu-ask: preventDefault asks nothing, and go() sends once')
test('an action that is not available gets the focus, says why, and sends nothing')
test('the menu closes when its row moves, is hidden or goes')               // sort, filter and blocks of ubc-table
test('a form that is not valid, or a stopped submit: the menu closes and works again')
test('a clone, and new HTML inside, give one button')
test('200 menus: the page is ready in under 300 ms more, and one listener on the window at most')
test('hostile words in about and in the question show as words')
test('an unknown layout warns once and gives sheet')
```
- [ ] **Step 2: See them fail. Step 3: Write it. Step 4: See them pass, `npx tsc` is silent. Step 5: Measure `dist/menu.js` with the stubs** (4,600 bytes). **Step 6: Commit** `feat: the shared part of ubc-menu`.

### Task 4: The layout `card` · Task 5: `sheet` · Task 6: `strip`

**Files:** Modify only `src/menu/<layout>.ts`. Test: `tests/menu-<layout>.spec.ts`. Say what you need from the shared part.

- [ ] **Step 1: Write the failing tests.** All three:

```ts
test('every state is as in the drawing')                                   // closed, open, edge, asks, after Delete; files, post, booking
test('a keyboard alone opens, acts, asks and closes, and the focus is always in sight')
test('320 px, 200% text, wide spacing, forced colours, dark, right to left: nothing is cut, 44 px')
test('it works in a dialog, in a box that scrolls, and in the shadow root of an app')
test('less motion: nothing moves')
```
`card` and `sheet`: `test('it stays in the window at each edge, over a header that stays, and in a wide table')`, `test('it closes when its button scrolls away')`.
`card`: `test('on 320 x 568, Delete is never half hidden with no sign that more follows')`.
`sheet`: `test('on a phone it is modal, has its heading and Close, and the row stays in sight')`, `test('with 200% text at 320 px the question and both buttons can be reached')`, `test('it fits a phone on its side')`.
`strip`: `test('the pressed button does not move, when the page can scroll')`, `test('no empty space stays after it closes')`, `test('the row makes room, and in a wide table the strip is as wide as the part in sight')`, `test('200 rows: opening one takes under 100 ms')`.
- [ ] **Step 2: See them fail. Step 3: Write it. Step 4: See them pass, and compare pictures: laptop, phone, dark. Step 5: Measure** (1,100 bytes) **and commit** `feat: the layout <layout> of ubc-menu`.

### Task 7: The docs

**Files:** Create `pages/ubc-menu.html`. Modify `pages/EXTRAS.md` (one section, at most 1,000 characters). Run `npm run docs` and commit what it makes.

- [ ] **Step 1: Write the page:** when to use it and when not (the menu of the page, choices, one or two actions that can stand in sight); the three layouts; every word that can change, with the French example; an action that is not available; Delete, `asked=yes` and what the server does; an app's own dialog; what the app says afterwards; tables, and why not in `rows`.
- [ ] **Step 2:** A fresh agent with only `SKILL.md` and `EXTRAS.md` writes a menu that works. `docs`, `guides`, `extras` pass, `npx tsc` is silent. **Commit** `docs: ubc-menu`.

### Task 8: Attack, and the whole

- [ ] As Task 8 of `plans/build-questions.md`: a fresh reviewer attacks, mends, a second look, all `menu*`, `table*` and shared specs in three browsers. The two steps on what we mend, and on what is there twice, hold here too: begin with `card` and `sheet`. The limit is at most 13,500. Rich sees the real pages. Then the handover.

---

## WCAG 2.2, A and AA: how each is met, and what shows it

| Criteria | How | Shown by |
|---|---|---|
| 1.1.1 | Three dots have a name | Task 3 |
| 1.2.1 to 1.2.5, 1.3.5, 1.4.2, 1.4.5, 2.2.1, 2.3.1, 2.5.4, 3.3.8 | No media, data about the person, words in pictures, time limit, flash, movement or sign-in | Nothing to test |
| 1.3.1, 1.3.2, 4.1.2 | A button with `aria-expanded`, a list, real links and buttons. The panel follows its button in the HTML | Task 3, axe |
| 1.3.3, 1.4.1 | Delete stands apart and has its word. The open button has a shape too | Forced colours |
| 1.3.4 | Works in both directions of a screen | Task 5 |
| 1.4.3, 1.4.11 | Named values, 4.5 to 1 and 3 to 1 | `contrast`, light and dark |
| 1.4.4, 1.4.10, 1.4.12 | Lines wrap, and the panel scrolls inside | All layouts |
| 1.4.13 | Nothing opens on hover or focus | Task 3 |
| 2.1.1, 2.1.2, 2.1.4 | Keys of the design page. Only the modal sheet holds the focus, and Escape and Close leave it | Task 3, 5 |
| 2.2.2 | One short movement, off for less motion | All layouts |
| 2.4.1, 2.4.2, 2.4.5, 3.2.3, 3.2.6 | Of the page | Docs |
| 2.4.3, 2.4.7, 2.4.11 | The focus goes in, comes back, and is in sight | All layouts |
| 2.4.4, 2.4.6, 2.5.3 | "Actions for Ice core data" begins with the word that shows | Task 3 |
| 2.5.1, 2.5.2, 2.5.7 | One press, on release. No swipe, no drag | Task 3 |
| 2.5.8 | 44 px | `tooSmall` |
| 3.1.1, 3.1.2 | Our words have `lang="en"`, the app's words keep theirs | French page |
| 3.2.1, 3.2.2, 3.2.4 | The focus sends nothing. One word for one action | Task 3 |
| 3.3.1, 3.3.2, 3.3.3 | An action that is not available says why | Task 3 |
| 3.3.4 | A dangerous action asks, and the server asks without a script | Tasks 2, 3 |
| 3.3.7, 4.1.3 | Nothing is asked twice. The app says what happened, with `ubc-message` | Task 2, docs |

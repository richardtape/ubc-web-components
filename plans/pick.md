# ubc-pick: design and plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Search a long list, and choose one or several: people, courses, learning objectives, tags.
**Architecture:** The choices are ordinary checkboxes or radio buttons in the app's form. The element adds a search, and shows the same boxes in three layouts. We make our own, on the W3C's pattern for a combobox, and wrap no library.
**Tech Stack:** TypeScript, Playwright.
**Spec:** the first half of this file, and `COMMON.md` (its Global Constraints hold here).

## Design
```html
<ubc-pick name="objective" layout="sheet" max="3" unit="objectives">
  <fieldset>
    <legend>Learning objectives of this quiz</legend>
    <fieldset>
      <legend>Week 1. Energy</legend>
      <label><input type="checkbox" name="objective" value="w1-2" checked> Explain the greenhouse effect</label>
      …
    </fieldset>
  </fieldset>
</ubc-pick>
```
It is the HTML of `ubc-choice`, so a person learns it once. Radio buttons mean one. Checkboxes mean several.

| Setting | Meaning |
|---|---|
| `layout` | `sheet` (default): what is chosen, and a button that opens the whole list with a search. `field`: type, and choose from a list below. `list`: the list is always in the page, beside what is chosen |
| `max`, `required` | As in `ubc-choice`. At the most, the other boxes are closed, and words say why |
| `unit` | What the choices are, in the plural: "Search 29 objectives" |
| `ubc-pick-find` | For a list that is too long for a page. `detail` is `{ words, signal, answer(choices) }`, where `choices` is a promise of `{ value, label, group?, note?, lang? }[]`. The app does the `fetch`. It comes 250 ms after the last key |

**When to use which:** up to about 10 choices, use `ubc-choice`. Up to about 300, write them all in the page. Over that, `ubc-pick-find`.

**Searching.** All the words that a person types must be in the label, the group or the note, in any order. Capitals and accents do not matter: "resume" finds "Résumé". What is found keeps its order. "3 found" is spoken 500 ms after the last key. What is chosen stays chosen when the search does not show it.

**The three layouts share the boxes.** `sheet` and `list` show the real boxes. `sheet` is a `<dialog>`, over the whole screen on a phone. Done and Escape both keep what is ticked, because each tick counts at once. `field` is a combobox with a listbox. It sets the real boxes, which are hidden there from everyone.

**With no script:** all the choices, in their groups. With `ubc-pick-find`, the app writes a text field inside, and its server searches.

**Left out:** making a new choice from what was typed (tags for research: the first thing to add next), putting in order, pictures of people, "choose all".

## Review Focus
1. An answer to an old search comes after a newer one: it is dropped. (Task 3)
2. The search fails or is slow: words say so, what is chosen stays, and the person can try again. (Task 3)
3. Two people with one name: the note tells them apart, also in what is chosen. (Task 2)
4. The Back button, a reset, and a browser that fills the form again: what shows is what will post. (Task 1)
5. Writing in Chinese or Japanese: Enter that ends a word chooses nothing. (Task 5)

## Files
`src/pick/search.ts`, `src/pick/{sheet,field,list}.ts`, `src/elements/pick.ts` (extends `UbcAnswer`), `src/pick.ts`, `examples/pick/`, `tests/pick-*.spec.ts`; the usual lines in `src/extras.ts` and `src/types.ts`. `CREATING.md` uses the names `pick` and `arts-pick` as its example, and so may `tests/creating.spec.ts`: look first, and tell the coordinator before you change either. **Aim: 7,500 bytes.**

### Task 1: The boxes and the rules
**Produces:** `type Choice = { input: HTMLInputElement; label: string; group: string; note: string }`, and in the element `choices(): Choice[]`, `chosen(): Choice[]`, `set(input: HTMLInputElement, on: boolean): boolean` (false at the most; sends `input` and `change`).
- [ ] Failing tests: the form posts the same with and without the script; `max` and `required` stop the form, in words; a box that the app adds, ticks or closes shows; Review Focus 4.
- [ ] Build with a plain list, run, commit `feat: ubc-pick, its boxes and its rules`.

### Task 2: Search
**Produces:** `export function matches(typed: string, choice: Pick<Choice, 'label' | 'group' | 'note'>): boolean` and `export function parts(typed: string, label: string): { text: string; hit: boolean }[]`
- [ ] Failing tests: words in any order; accents; Arabic and Chinese; `parts` of hostile text is only text; 300 choices with no wait that a person notices; Review Focus 3.
- [ ] Build, run, commit `feat: search in ubc-pick`.

### Task 3: A search on the app's server
- [ ] Failing tests: `answer` with a promise; Review Focus 1 and 2; `signal` aborts the old one; what was chosen stays as a real box and posts; the element makes no request (`page.on('request')`).
- [ ] `examples/pick/server.js` searches 2,000 made-up people, asks for a sign-in, gives at most 50, and says so. Commit `feat: ubc-pick finds in a long list on a server`.

### Task 4: `sheet` and `list` (two builders)
- [ ] `sheet`: the focus goes to the search, stays inside, and goes back to the button; the button says how many are chosen; at 320 px with 200% text the search, one choice and Done are all in reach. Commit.
- [ ] `list`: on a phone, what is chosen is above the list; Remove moves the focus to the next one; the list scrolls and the page does not jump. Commit.

### Task 5: `field`
- [ ] Failing tests: the keys of the W3C pattern (Down, Up, Enter, Escape, Home and End in the words, Backspace takes the last one); `aria-activedescendant`, `aria-selected` and `aria-expanded` are right after each; a press outside closes; the list stays in the window with a phone's keyboard open; Review Focus 5.
- [ ] Build, run, commit `feat: the field layout of ubc-pick`. In the handover, ask for a real screen reader for this layout first. Then the last task in COMMON.md.

# ubc-notes: design and plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Notes that belong to exact words of a text, in three layouts, for feedback, peer review, close reading and interviews.
**Architecture:** The text and the notes are ordinary HTML. One module finds the words of each note. The element paints them and connects them with their notes. A layout decides only where a note shows.
**Tech Stack:** TypeScript, the CSS Custom Highlight API, Playwright.
**Spec:** the first half of this file, and `COMMON.md` (its Global Constraints hold here).

## Design
```html
<ubc-notes layout="margin">
  <article><p>Cities stay warm at night because they store heat. …</p></article>
  <ol>
    <li data-note="n1" data-at="39" data-before="because they " data-after=". During">
      <blockquote>store heat</blockquote>
      <p><b>Question</b> from Dr. Okafor</p>
      <p>Which property of the material matters here?</p>
    </li>
  </ol>
  <form slot="write" method="post" action="/essays/7/notes">
    <label>The words that your note is about <input name="quote" required></label>
    <ubc-writing name="note" max="500"><label for="note">Your note</label><textarea id="note" name="note" required></textarea></ubc-writing>
    <button>Save the note</button>
  </form>
</ubc-notes>
```
| Part | Rule |
|---|---|
| `layout` | `margin` (default): beside the words; on a phone, a panel at the bottom. `between`: below the paragraph, several can be open, with "Open all notes". `one`: a panel with "Note 2 of 4", Before and Next |
| `notes` | A property for scripts: `{ id, quote, before?, after?, at?, by?, kind?, text, lang? }[]`, the whole list each time |
| The form | No form: nobody can add. With one, the element fills `quote`, and hidden fields `before`, `after` and `at`. The form posts. The app sends the page or `notes` again |
| `ubc-note-open` | `{ id }`, when a person opens one |
| What the app decides | Kinds, names, who sees what, editing and deleting. Its own controls, such as `ubc-menu`, can stand in the `<li>` |

**Finding the words** (changed 2026-12-25, after a check against the code). White space of each kind is equal.
1. The quotation at `at`, when the note has no `before` and no `after`, or when the words stand only once and rule 4 holds, or when all of `before` and all of `after` agree there.
2. Else the only place with all of `before` and all of `after` around it.
3. Else the only place with the quotation, when rule 4 holds.
4. When the note has `before` or `after`, the words next to the quotation must still agree. Count them outward from the quotation, on each side, until the first word that differs. The two sides together must have three. So one side alone can be enough, when the other one changed. When `before` and `after` together have fewer than three words, all of them must agree. The start or the end of the text, where the note had it, counts as one word. So a note whose words the writer removed does not go to the same words somewhere else.

Else the note is *lost*: it stands at the end under "Words that are gone", with its quotation. It is **never** put on other words by a guess. A lost note is the smaller harm.

**Painting.** The words get a background and an underline by `CSS.highlights`, so the app's text is not cut into pieces. The element adds one thing to the text: a button with the number of the note, after its last word. Its name is "Note 3, on: reflect only a small part". Notes that overlap are darker, and each has its own number. Without that API, the number alone shows the place. The numbers follow the order in the text.

**Adding.** With a mouse or a finger: select words, then press the button "Add a note to these words". Selecting alone opens nothing, because people also select to copy. (The drawing opened at once. This is the mend.) With a keyboard: "Add a note", choose a sentence, then "Start one word later" and "End one word earlier".

**With no script:** the text, then a list of the notes with their quotations. The form has a field for the words.

**Left out:** answers to a note, notes on a picture, drawing lines, two people live in one text, export.

## Review Focus
1. The same words stand twice in the text: the note is on the right ones, or it is lost. (Task 1)
2. The app draws the text again while a person writes a note: their words stay. (Task 4)
3. A selection from one paragraph into the next: one note, and a quotation with one space between. (Task 4)
4. 40 notes on a text of 3,000 words: the page opens with no wait that a person notices. (Task 2)
5. Hostile text stays text, and a quotation with accents or in Arabic is found. One test for each. (Task 1)

## Files
`src/notes/find.ts` (finds words), `src/notes/{margin,between,one}.ts` (layouts), `src/elements/notes.ts`, `src/ubc-notes.ts` (the script; `src/notes.ts` is taken), `examples/notes/`, `tests/notes-*.spec.ts`. One line in `src/extras.ts` and three places in `src/types.ts`. **Aim: 7,500 bytes.**

### Task 1: Find the words
**Produces:**
```ts
export type Anchor = { quote: string; before?: string; after?: string; at?: number }
export function textOf(root: Element): { text: string; rangeOf(start: number, end: number): Range; placeOf(range: Range): { start: number; end: number } | undefined }  // leaves out our own buttons, joins blocks with one space
export function find(text: string, anchor: Anchor): { start: number; end: number } | undefined
export function anchorFor(text: string, start: number, end: number): Required<Anchor>  // 32 characters before and after
```
- [ ] Failing tests in `tests/notes-find.spec.ts`: `find(anchorFor(t, s, e))` gives `s, e` for each word of the essay; a changed text before it still finds the only place; twice the same words with no `before` gives `undefined`; white space of another kind is equal; Review Focus 1 and 5.
- [ ] Run: fails. Write `find.ts`. Run: passes. Commit `feat: find the words of a note`.

### Task 2: The element, with stub layouts
**Produces:** `export type Layout = { open(id: string): void; close(id?: string): void; draw(notes: Shown[]): void; styles: string }` and `type Shown = { id: string; number: number; item: HTMLElement; button: HTMLButtonElement; range: Range }`.
- [ ] Failing tests: the numbers follow the text; each button has its name; `aria-expanded` is right; a lost note is at the end with its words; `notes` set twice keeps the focus and what is open; a wrong list warns and keeps the last; no script shows all; Review Focus 4.
- [ ] Prove first that `CSS.highlights` paints in the three browsers and shows in forced colours. When one cannot, tell the coordinator, and go on with the number alone as the sign there.
- [ ] Build, run, commit `feat: ubc-notes, its marks and its list`.

### Task 3: The three layouts (three builders, one file each)
- [ ] `margin`: no two notes cover each other; one that moved down keeps its number in sight; at 390 px the panel leaves its words in sight. Commit.
- [ ] `between`: what the person pressed stays where it is; "Open all notes"; all open on paper. Commit.
- [ ] `one`: Before and Next move the page to the words; the focus stays on the button; "Note 2 of 4" is spoken once. Commit.
- [ ] Each one: Escape closes and the focus goes back; 200% text at 320 px; reduced motion.

### Task 4: Add a note
- [ ] Failing tests: by mouse, by touch (`selectionchange`) and by keyboard, each posts the right `quote`, `before`, `after` and `at`; the button for a selection never covers the selected words; a refused form keeps the words; Review Focus 2 and 3; no form, no button.
- [ ] A selection grows to whole words, where the language has spaces.
- [ ] Build, run, commit `feat: add a note to chosen words`.

### Task 5: Server example, then the last task in COMMON.md
- [ ] `examples/notes/server.js` stores notes, checks that the quotation is in the text (it compares the words itself, with each white space as one space: `quoteIsIn` is for an AI, and refuses a part of a sentence in Chinese), refuses posts from other sites, and shows each person only what the app allows. A test with two people.

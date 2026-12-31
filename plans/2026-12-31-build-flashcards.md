# `ubc-flashcards`: the build plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to do this plan task by task. Steps use checkboxes (`- [ ]`).

Status: Rich approved this plan on 2026-12-31: *"plan is good"*. Another agent builds it, with sub-agents.

**Goal:** A deck of cards that a person turns, in four layouts, which an app fills with any HTML and controls by events.

**Architecture:** The app's `<ol>` stays in the page, in a slot. The styles of the cards go in the page with `addSheet`, and our buttons are in the shadow root. Decisions about the order are pure functions. The other parts share `desk.ts`, as in `src/record/`.

**Tech stack:** TypeScript, no dependency at run time, Playwright 1.66, Node 24.

**Spec:** `plans/design-flashcards.md`, approved by Rich on 2026-12-31. Read it first. Behaviour that this plan does not repeat is there. The drawings are in `.superpowers/ideas/flashcards/site/`: take their look, and do not copy their code.

## Global constraints
- `CREATING.md` parts 4 to 6 and `STANDARDS.md` hold. No `innerHTML`, no inline style in HTML, no dependency, no logo.
- The element never copies, wraps or removes the HTML of the app. It writes only `open`, `inert`, `tabindex`, `role`, `aria-*`, `slot`, `disabled`, and attributes that start with `data-ubc-`.
- During a turn, only `transform` and `opacity` change.
- The answer never shows and is never read out before the turn.
- Test what a real student or instructor meets, and rare cases only when the harm is serious. One review and one round of mends for each task.
- Our words are English, set with `setWords`. Sentences have at most 20 words.
- The script aims at 9,000 bytes. Clear code goes before bytes: raise the limit in `tests/docs.spec.ts` to just above the real size, with the reason.
- Never say that it conforms to WCAG. Never `git add -A`. No push, no merge, no release.
- Browser tests go through `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh`. Mute nothing: there is no sound here.

## Review focus
1. **A double click on "Show the answer".** The choices come under the pointer, so the second click must not choose. (Task 3)
2. **A press inside a formula, a molecule or a diagram.** Their buttons are in a shadow root, so `event.target` does not show them. The card must not turn. (Task 6)
3. **An app that draws its list again,** as a framework does: the card that shows, its side and the focus stay. (Task 3)
4. **Two decks on one page,** and a deck that the app moves to another place: each has its own state, and each listener is there once. (Task 3)
5. **A card much taller than the others,** at 320 px with text of 200%: nothing is cut, and the buttons can be reached. (Task 2)

## Files
| File | Its one job |
|---|---|
| `src/flashcards.ts` | Defines the element |
| `src/elements/flashcards.ts` | Settings, events, when it draws |
| `src/flashcards/desk.ts` | The map: what each part owns |
| `src/flashcards/order.ts` | Decides which card comes, with no page |
| `src/flashcards/cards.ts` | Reads the `<li>` of the app, and says which side is open to people |
| `src/flashcards/turning.ts` | Turns a card, by press or key |
| `src/flashcards/moves.ts` | Owns the card that shows and the choices, and sends the events |
| `src/flashcards/controls.ts` | The bar, the buttons and the end, in the shadow root |
| `src/flashcards/piles.ts` | The counts, and the flight to a pile |
| `src/flashcards/strip.ts` | The row that a person swipes |
| `src/flashcards/looks.ts` | The styles |
| `src/flashcards/words.ts` | Our words |
| `src/own-words.ts` | Checks the words that an app gives. It is the third element that needs this. `record` and `upload` keep their copies in this plan |

## The shape that all tasks share
```ts
// order.ts
export type Card = { id: string; hasBack: boolean; choice: string | undefined }
export type Kind = 'row' | 'piles' // piles: only cards with no choice are in the way
export function firstOf(cards: readonly Card[], kind: Kind): string | undefined
export function step(cards: readonly Card[], kind: Kind, current: string, by: 1 | -1): string | undefined
/** `before` is the old order. When the card is gone, it gives the next one that is still there, or else the last. */
export function stay(before: readonly string[], cards: readonly Card[], kind: Kind, current: string | undefined): string | undefined
export function placeOf(cards: readonly Card[], kind: Kind, current: string): { at: number; of: number } // from 1
export function choicesOf(cards: readonly Card[]): { id: string; value: string }[]

// desk.ts
export type Side = 'front' | 'back'
export type Layout = 'turn' | 'piles' | 'beside' | 'strip'
export type Host = {
  readonly element: HTMLElement
  readonly layout: Layout
  warn(text: string): void
  changed(): void
  /** false when the app called preventDefault */
  tell(name: 'ubc-flip' | 'ubc-card' | 'ubc-choose' | 'ubc-round' | 'ubc-end', detail: unknown): boolean
}
export type Cards = {
  readonly all: readonly (Card & { item: HTMLElement; front: HTMLElement; back: HTMLDetailsElement | undefined })[]
  read(): void
  sideOf(id: string): Side
  show(id: string, side: Side): void // writes data-ubc-side and inert
}
export type Turning = { turn(id: string): void }
export type Moves = {
  readonly current: string | undefined
  go(id: string, isByPerson: boolean): void
  step(by: 1 | -1): void
  choose(value: string): void
  again(value?: string): void // one pile, or all
}
export type Controls = { readonly part: HTMLElement; draw(): void; focusCard(): void }
export type Desk = { host: Host; cards: Cards; turning: Turning; moves: Moves; controls: Controls }
```

The `<li>` itself is what turns: `transform: perspective(1600px) rotateY(180deg)`. Its two children are in one grid cell with `backface-visibility: hidden`. So no wrapper is needed. The parts write `data-ubc-now` on the current `<li>`, and `data-ubc-side="back"` on a turned one.

---

### Task 1: The order of the cards

**Files:** Create `src/flashcards/order.ts`, `tests/flashcards-order.spec.ts`. The functions are above.

- [ ] **Step 1: Write the failing tests.** They import the functions and open no page. `a`, `b`, `c` are cards; `b` has the choice `know`.
```ts
expect(firstOf([a, b, c], 'row')).toBe('a')
expect(firstOf([b, c], 'piles')).toBe('c')
expect(firstOf([b], 'piles')).toBeUndefined()
expect(step([a, b, c], 'row', 'a', 1)).toBe('b')
expect(step([a, b, c], 'piles', 'a', 1)).toBe('c')
expect(step([a, b, c], 'row', 'c', 1)).toBeUndefined()
expect(step([a, b, c], 'row', 'a', -1)).toBeUndefined()
expect(stay(['a', 'b', 'c'], [c, a], 'row', 'a')).toBe('a') // moved
expect(stay(['a', 'b', 'c'], [a, c], 'row', 'b')).toBe('c') // gone: the next one
expect(stay(['a', 'b', 'c'], [a, b], 'row', 'c')).toBe('b') // gone from the end: the last one
expect(stay([], [], 'row', undefined)).toBeUndefined()
expect(placeOf([a, b, c], 'row', 'c')).toEqual({ at: 3, of: 3 })
expect(placeOf([a, b, c], 'piles', 'c')).toEqual({ at: 2, of: 2 })
expect(choicesOf([a, b, c])).toEqual([{ id: 'b', value: 'know' }])
```
- [ ] **Step 2: Run them.** `npx playwright test tests/flashcards-order.spec.ts --project=chromium`. Expected: FAIL, no such file.
- [ ] **Step 3: Write the functions.** Run again. Expected: PASS.
- [ ] **Step 4: Commit** `feat(flashcards): which card comes next`.

### Task 2: One card that turns

**Files:** Create `examples/flashcards/smallest.html` (three cards: words, a picture, a table), `src/flashcards.ts`, `src/elements/flashcards.ts`, `desk.ts`, `cards.ts`, `turning.ts`, `moves.ts`, `controls.ts`, `looks.ts`, `words.ts`, `tests/flashcards.spec.ts`, `pages/ubc-flashcards.html`. Change `src/extras.ts` (`'ubc-flashcards': 'flashcards'`), `src/types.ts` (three places), `src/theme.css` (end of the file), `pages/EXTRAS.md`, `pages/index.html` (a link).

**Produces:** the shape above, without `choose` and `again`. The page of the docs has all eight headings, with short true words. Task 7 completes it.

Our words: `answer` "Show the answer", `question` "Show the question", `front` "Question", `back` "Answer", `previous` "Previous", `next` "Next", `card` "Card {number} of {count}", `end` "That was the last card."

- [ ] **Step 1: Write the failing tests**, after `checkExamples(['examples/flashcards/smallest.html'])`:
  - *the answer is closed before the script, and opens without it*: with `script: false`, the words of the answer are hidden. A press on the summary shows them.
  - *a person turns a card by its button, by a press on it and by Space*: each time `getByRole('group', { name: 'Answer' })` has the focus. The words of the question are not in `page.locator('ubc-flashcards').ariaSnapshot()`, and after a turn back those of the answer are not.
  - *Tab never reaches the side that nobody sees*: a link in the answer gets no focus before the turn, with ten presses of Tab.
  - *a press on a link or a field, or the end of a selection, does not turn the card*.
  - *Previous and Next, and the arrows on a side, move*: "Card 2 of 3". The new card shows its question, which has the focus. Previous has `aria-disabled` on the first card. The arrows do nothing in a field in a card.
  - *Next on the last card says "That was the last card." one time*, in `getByRole('status')`. Next then has `aria-disabled` until the person moves.
  - *a second press in the middle of a turn turns it back*: after both, the side is "front", and one `transform` animation goes on from where it was.
  - *a card with one side* has no button to turn, and Space does nothing.
  - *the buttons stay in their place*: their `y` is the same for each card, before and after a turn, within 1 px.
  - *a card much taller than the others*, 60 lines, at 320 px with `:root { font-size: 200% }`: `sideways` is 0, its last line and the buttons can be scrolled into view, and nothing is cut.
  - *less motion*: with `reducedMotion: 'reduce'`, `getAnimations({ subtree: true })` is empty after a press.
  - *only transform and opacity move*: during a turn, each animation of the document has only these properties.
  - *forced colours*: each side has an edge. `tooSmall` is empty.
  - *a card with no `data-card`, or with the id of another one, warns*, and both cards still show.
- [ ] **Step 2: Run them.** Expected: FAIL, because the element is not defined.
- [ ] **Step 3: Write the element.** These points decide the rest:
  - `cards.read()` opens each `<details>` and the styles hide its `<summary>`. A `MutationObserver` on the element calls `changed`, with `attributeFilter: ['data-card', 'data-choice']`. A drawing takes its own records away.
  - Each side gets `role="group"`, `tabindex="-1"` and its name in `aria-label`. When a `<li>` leaves the deck, these go again.
  - All cards are in one grid cell. Those that do not show have `visibility: hidden` and `inert`. A side has `min-block-size` 19em. The cell is as high as the highest card up to 34em: a card that is higher and does not show gets `block-size: 34em; overflow: hidden`.
  - The turn is a CSS transition of 420 ms on `transform`, `cubic-bezier(.3, .1, .25, 1)`. So a second press goes back from where it is.
  - A press on the card looks through `event.composedPath()` up to the `<li>` for `a, button, input, select, textarea, summary, label, [contenteditable], [tabindex="0"], audio, video`.
  - On paper: all cards, the answer below its question, and none of our buttons.
- [ ] **Step 4: Run** the spec in three browsers. Expected: PASS. Then `npm run docs`, `npm run format`, `npm run check`.
- [ ] **Step 5: Commit** `feat(flashcards): a card that turns`, with `docs` as a folder.

### Task 3: The choices, and what the app decides

**Files:** Change `moves.ts`, `controls.ts`, `cards.ts`, `looks.ts`, `words.ts`, the element. Create `src/own-words.ts`, `examples/flashcards/choices.html` with `choices.js` (it shows each event as a line), `tests/flashcards-app.spec.ts`.

**Produces:** `Moves.choose`, the events, `current` and `words` as properties.
```ts
// own-words.ts
export function ownWords<Name extends string>(
  defaults: Readonly<Record<Name, string>>, words: Partial<Record<Name, string>> | null | undefined, warn: (text: string) => void,
): Partial<Record<Name, string>>
```

- [ ] **Step 1: Write the failing tests:**
  - *before the turn nobody can press a choice, and Tab does not reach one*. After it, Tab goes from the answer to the choices.
  - *a choice tells the app one time, and the next card comes*: the events are, in order, `ubc-flip {id:'a',side:'back'}`, `ubc-choose {id:'a',value:'know'}`, `ubc-card {id:'b'}`. The question of `b` has the focus.
  - *a double click on "Show the answer" chooses nothing*: `dblclick`, then no `ubc-choose`. A press with the mouse 400 ms later chooses.
  - *with `preventDefault()` nothing moves and nothing counts*. Then the app sets `current = 'c'`: card `c` shows, its question has the focus, and no `ubc-card` comes.
  - *`current` from the app takes no focus from another part of the page*.
  - *the last card ends the deck*: `ubc-end { choices }` has each card with a choice, in the order of the list.
  - *an app that draws its list again*: all `<li>` are replaced by new ones with the same ids while card `b` shows its answer. `b` still shows its answer, and the focus is on it.
  - *cards that come, go and change places*: the card that shows stays. When it is gone, the next one shows.
  - *two decks on one page* have their own cards and choices. A deck that leaves the page and comes back sends one event for each press.
  - *`words`* replaces our words by name. An unknown name warns.
  - *hostile words*: `<img src=x onerror=alert(1)>` as text in a card and in a choice stays text, and no dialog comes.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Write it.** These points decide the rest:
  - `[data-choices]` stays in the page, in the slot `choices`, and one listener on it hears `click`.
  - The memory is a `Map` from the id to a value or `null`. The last one to write wins: a person's choice, or a change of `data-choice` by the app. A new `<li>` with no `data-choice` keeps what the map has.
  - For 350 ms after a turn, a click with `event.detail > 0` on a choice does nothing. A key gives `detail` 0, so it works at once.
  - `current` is a getter and setter in the class. The getter gives the card that shows. The element never writes the attribute.
- [ ] **Step 4: Run** both specs in three browsers, then the three `npm run` lines of task 2. Expected: PASS.
- [ ] **Step 5: Commit** `feat(flashcards): choices, and an app that decides what comes`.

### Task 4: `beside` and `piles`

**Files:** Create `src/flashcards/piles.ts`, `examples/flashcards/beside.html`, `examples/flashcards/piles.html`, `tests/flashcards-layouts.spec.ts`. Change `looks.ts`, `controls.ts`, `moves.ts`, `words.ts`, the element (`layout`).

**Consumes:** `Kind` `'piles'` of `order.ts`. **Produces:** `Moves.again`, and in `piles.ts`:
```ts
export type Piles = { draw(): void; fly(item: HTMLElement, value: string): void }
```
New words: `hide` "Hide the answer", `think` "Think first. Then show the answer.", `left` "{count} left", `sorted` "You have been through all the cards", `round` "Go through “{pile}” once more ({count})", `all` "Start again with all", `cards` "cards".

- [ ] **Step 1: Write the failing tests:**
  - `beside`: *the question stays when the answer comes*, and both are in the snapshot. Before that, the place of the answer has the words of `think` and no answer. Beside each other from 44em of the element, else below. Nothing moves when the answer comes, and no `transform` changes.
  - `piles`: *each pile always says its number*: `getByRole('button', { name: 'Know it 1 cards' })` is there before the turn, and disabled. *A choice puts the card in its pile*: "7 left", the count goes up, the next card has the focus, also when the next press comes during the flight.
  - `piles`: *`data-choice` from the server* counts, and those cards do not come. When the app writes it on the card that shows, the next one comes. When the app takes it away, the card is back.
  - `piles`: *the end*: the heading has the focus. "Go through “Review again” once more (3)" sends `ubc-round { ids }` with those three, and "3 left" shows. The next `ubc-end` has the whole deck.
  - `piles`: *Next at the last card that is left* stays, with `aria-disabled`, and sends no `ubc-end`.
  - *`piles` with no choices, and an unknown layout, warn and act as `turn`*.
  - *the app changes `layout` at any time*: the card, its side and the choices stay.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Write it.** The count is a `<span data-ubc-count>` that the element puts in the button of the app, and takes out in another layout. An app's own `disabled` on a button stays when ours goes. The flight is an animation of `transform` and `opacity`, 320 ms, on the `<li>` that leaves. The state changes at once, not at its end.
- [ ] **Step 4: Run** all specs of flashcards in three browsers, then the three `npm run` lines. Expected: PASS.
- [ ] **Step 5: Commit** `feat(flashcards): the layouts beside and piles`.

### Task 5: `strip`

**Files:** Create `src/flashcards/strip.ts`, `examples/flashcards/steps.html` (a worked answer: cards with one side). Change `looks.ts`, `moves.ts`, `cards.ts`, the element, `tests/flashcards-layouts.spec.ts`.

**Produces:** `export type Strip = { start(): void; stop(): void; bring(item: HTMLElement): void }`

- [ ] **Step 1: Write the failing tests:**
  - *a swipe makes the card in the middle the current one*: after a scroll of the row, "Card 3 of 8" shows, one `ubc-card` comes, and the focus does not move.
  - *Next brings the card to the middle*, and its question has the focus. The page itself does not scroll sideways or up.
  - *a press on a card beside it brings that card, and does not turn it*.
  - *a turned card stays turned* when the person leaves it and comes back.
  - *Tab does not reach the cards beside it*.
  - *in a right-to-left page* Next goes to the left, and so does the left arrow.
  - at 390 px the edge of the next card shows.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Write it.** The `<ol>` is the scroller, with `scroll-snap-type: x mandatory`. An `inert` card gets no press, so the `<ol>` hears it and finds the card by its `getBoundingClientRect`. `ubc-card` comes when the scroll rests, and never for a scroll that `bring` made. `scrollTo` on the `<ol>`, never `scrollIntoView`, which moves the page. The buttons are below the row.
- [ ] **Step 4: Run** all specs of flashcards in three browsers, then the three `npm run` lines. Expected: PASS.
- [ ] **Step 5: Commit** `feat(flashcards): the layout strip`.

### Task 6: Real content, a projector and speed

**Files:** Create `content/examples/flashcards/source/deck.html` (the eight cards of the drawings), `content/tests/flashcards.spec.ts`, `examples/flashcards/projector.html`, `scripts/tests/turns.ts`. Read `content/BUILDING.md` first.

- [ ] **Step 1: Write the failing tests:**
  - *formulas, molecules and diagrams are drawn on both sides before the first turn*: each has its `svg` or `math`, with a width of more than 0, on cards that do not show yet too.
  - *a press on "Read as text" in a molecule opens it and does not turn the card*. The same for the scroll box of a diagram.
  - *`tests/pages.ts` `axe`* finds nothing on each side of each card, light and dark.
  - *a press does little*: with 200 cards, a press on "Show the answer" and the layout after it take less than 100 ms.
  - *a projector*, 1280 × 720 in `ubc-stage`: `turn` and `beside` fit with no scroll, words are 24 px or more, and a drawing that comes late sends `ubc-refit`.
- [ ] **Step 2: Run them.** Expected: some FAIL. Mend the element, not the test.
- [ ] **Step 3: Write `scripts/tests/turns.ts`**: `node scripts/tests/turns.ts` builds a page with the deck and turns each card twice, in three browsers one after another, and in Chromium also with a processor four times slower. For each it prints the frames, how many came later than 1.5 times the usual one, and the longest. It is no test. Run it on a quiet machine, and keep what it prints for the report.
- [ ] **Step 4: Run** the new specs in three browsers, then the three `npm run` lines. Expected: PASS.
- [ ] **Step 5: Commit** `test(flashcards): real content, a projector and 200 cards`.

### Task 7: The docs, and what Rich sees

**Files:** Complete `pages/ubc-flashcards.html` and the section in `pages/EXTRAS.md` (at most 1,000 characters). `CHANGELOG.md` waits for the release.

- [ ] **Step 1: Write the pages.** They say: which layout for what, each event with its detail, an example of spaced review with `preventDefault` and `current`, that a `name` of a drawing must not give the answer away, that the answer is in the page so it is not for an exam, that the list gets shorter when the script comes, and what nobody has tested.
- [ ] **Step 2: Take parts out.** In a copy, remove one at a time: `inert` on the hidden side, the 350 ms guard, `composedPath`, the id that stays after a new list, `ubc-round`. Expected: a test fails for each. Write one where none does.
- [ ] **Step 3: Run** in three browsers: all specs of flashcards, and `docs guides extras creating theme themes base page`. Then `npm run test:changed`. Expected: 0 failed.
- [ ] **Step 4: Look** at each layout at 390 px, 1200 px and 1280 × 720, light and dark, beside the drawings.
- [ ] **Step 5: Commit** `docs(flashcards): the page of the element`. Then put the real element on the private page of the drawings, in place of the sketch, so that Rich can try it on a phone.

## Not in this plan
A real screen reader and a real old phone: Rich arranges these. The merge into `next`, and the release.

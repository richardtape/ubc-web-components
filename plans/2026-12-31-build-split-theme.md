# Split `theme.css`: the build plan for phase 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. One agent does all tasks, and one fresh reviewer reads the whole branch at the end. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The rules of `src/theme.css` are in one file for each element, pattern and part of HTML, and we know how much of the extras can load late.

**Architecture:** `src/theme/` holds the files. A list in `scripts/theme.ts` gives their order and their elements, and the build joins them into one `dist/theme.css`. The tests and tools read the joined text from one function, so they change little.

**Tech Stack:** CSS with `@layer ubc`, TypeScript on Node 24, esbuild, Playwright.

**Spec:** `plans/2026-12-31-design-split-theme.md` (approved 2026-12-31)

This plan ends at the stop of the design, “Between the phases”. Phase 2 gets its own plan, because the sizes of Task 6 decide whether the core comes first.

## Before you start
- `ubc-flashcards` is merged into `next`. Check: `git grep -l ubc-flashcards next -- src/extras.ts` prints a file. If not, stop.
- Make a worktree of `next` with the branch `split-theme`. Nobody else changes `src/theme.css` until this is merged.
- Keep a copy of the old result: `npm run build`, then copy `dist/` and `src/theme.css` to `.superpowers/split-theme/before/`. Git ignores that folder.

## Global Constraints
- No person and no app sees a difference in a page. No new look, setting, event or word, and no change of the HTML.
- Every rule stays in `@layer ubc`.
- A rule keeps its comment. There is no limit of lines for a `.css` file.
- The whole suite in three browsers runs **once**, at the end of Task 6. Before that, run single specs, or `npm run test:changed`, in Chromium.
- A rule that names a stage and one other element is in the file of the other element. With several others, it is in `stage.css`.
- An odd line with a comment is often there for one browser. Move both, and do not tidy them. A fault that you find goes in your report.
- No test is skipped, removed or made weaker.
- No dependency at run time. Never `git add -A`. No push, no merge into `next` or `main`, no release.
- Browser tests go through `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh`, because other agents use this computer. A log counts only with “N passed”.
- Words follow `STANDARDS.md`: short sentences, active voice.

## Review Focus
1. A page whose script never comes: each element looks as before. Task 2 compares it.
2. The same page on paper, in dark and on a phone. Task 2 compares them.
3. Hover, focus and forced colours after a rule moved. No computed style of a still page shows them, so the run of the whole suite at the end checks them.
4. An app that checks its colours from the npm package, where there is no `src/`. Task 4 tests the packed command.
5. A new file that nobody put in the list: its rules would be lost without a word. Task 1 makes the build fail.

## The files
The list is in this order. “From” is the comment or rule where the cut is. The line is that of version 0.5.6, before flashcards.

| File in `src/theme/` | From | Line | Elements |
|---|---|---|---|
| `base.css` | `Layer 1: base values` | 179 | all |
| `page.css` | `Ordinary HTML` | 256 | all |
| `controls.css` | `Buttons: the main one` | 335 | all |
| `tables.css` | `:where(table)` | 517 | all |
| `table.css` | `ubc-table. It puts the buttons` | 647 | `ubc-table` |
| `dialog.css` | `:where(dialog)` | 807 | all |
| `text.css` | `Long text: lists` | 823 | all |
| `app.css` | `ubc-app and ubc-stage. They reach` | 977 | `ubc-app` |
| `stage.css` | `A stage has the colours` | 1294 | `ubc-stage` |
| `join.css` | `Joining by a code`, with `join: the phone` | 1404 | all |
| `cards.css` | `ubc-cards: a list` | 1907 | `ubc-cards` |
| `message.css` | `ubc-message: the page owns` | 1954 | `ubc-message` |
| `timer.css` | `ubc-timer. What gets the focus` | 1987 | `ubc-timer` |
| `asking.css` | `ubc-choice and ubc-writing. Their inputs` | 2148 | `ubc-choice`, `ubc-writing` |
| `pick.css` | `ubc-pick. Its boxes` | 2212 | `ubc-pick` |
| `choice.css` | the first rule for `ubc-choice label` after it | 2265 | `ubc-choice` |
| `writing.css` | `ubc-writing textarea` | 2559 | `ubc-writing` |
| `choice-more.css` | `@media (hover: hover)` after it. Task 3 removes this file | 2721 | `ubc-choice`, `ubc-writing` |
| `upload.css` | `ubc-upload: the input` | 2760 | `ubc-upload` |
| `steps.css` | `<nav aria-label="Steps">` | 2974 | all |
| `answers.css` | `What a person answered` | 3496 | all |
| `prose.css` | `What an app says about a text` | 3580 | `ubc-prose`, `ubc-sources`, `ubc-cite` |
| `chat.css` | `A conversation.` | 3722 | `ubc-chat`, `ubc-turn` |
| `question.css` | `ubc-question before its script` | 3995 | `ubc-question` |
| `menu.css` | `A menu, before its script` | 4288 | `ubc-menu` |
| `band.css` | `A band: a part` | 4525 | all |
| `week-links.css` | `The week that a page shows` | 4708 | all |
| `choice-times.css` | `A choice that is gone` | 4733 | `ubc-choice` |
| `notes.css` | `ubc-notes before its script` | 5226 | `ubc-notes` |
| `plot.css` | `ubc-plot before its script` | 5256 | `ubc-plot` |
| `record.css` | the second `@layer ubc` and the comment above it | 5265 | `ubc-record` |
| `flashcards.css` | `ubc-flashcards before its script` | new | `ubc-flashcards` |

Task 3 adds `chart.css`, `speak.css` and `content.css`. `src/theme/values.txt` holds the first comment of today, without `/*` and `*/`.

---

### Task 1: Cut the file, and join it in the build

**Files:**
- Create: `scripts/theme.ts`, `src/theme/*.css` from the table, `src/theme/values.txt`, `tests/theme-files.spec.ts`
- Delete: `src/theme.css`
- Modify: `scripts/build.ts`, `scripts/styles.ts`, `scripts/manifest.ts`, `scripts/check-theme.ts`, `scripts/fuzz-markdown.ts`, `scripts/docs/results.ts`, `scripts/tests/choose.ts`
- Modify: each spec that reads `src/theme.css`: `theme`, `themes`, `styles`, `bands`, `join-wall`, `times-look`, `tables`, `docs`, `accessibility`, `creating`, `changed`. Find them with `grep -rn "src/theme.css" tests content/tests scripts`

**Interfaces, all in `scripts/theme.ts`:**
- `themeFiles: readonly { file: string; tags: readonly string[] }[]`: the order of the table. `file` is a name such as `choice.css`. `tags` is empty for “all”.
- `joinTheme(texts: string[]): string`: takes the `@layer ubc { … }` off each text and puts one around all. A comment above the layer goes inside. It throws for a text that has a rule outside the layer.
- `themeSource(): string`: the joined text from the disk, with no list of values.
- `themeValues(): string`: the text of `values.txt`.

- [ ] **Step 1: Write the failing tests** in `tests/theme-files.spec.ts`, for Chromium only, as `tests/docs.spec.ts` does:

```ts
test('each file of src/theme/ is in the list, once', () => {
  const listed = themeFiles.map(({ file }) => file)
  expect(new Set(listed).size).toBe(listed.length)
  expect([...listed].sort()).toEqual(globSync('*.css', { cwd: join(root, 'src/theme') }).sort())
})
test('joinTheme gives one layer, in order, and refuses a rule outside it', () => {
  const a = '/* One. */\n@layer ubc {\n  a {\n    color: red;\n  }\n}\n'
  const b = '@layer ubc {\n  b {\n    color: blue;\n  }\n}\n'
  const joined = joinTheme([a, b])
  expect(joined.match(/@layer/g)).toHaveLength(1)
  expect(joined).toContain('/* One. */')
  expect(joined.indexOf('color: red')).toBeLessThan(joined.indexOf('color: blue'))
  expect(() => joinTheme(['a { color: red }\n'])).toThrow('@layer ubc')
})
```

- [ ] **Step 2: See them fail.** Run `npx playwright test tests/theme-files.spec.ts --project=chromium`. Expected: it cannot find `scripts/theme.ts`.
- [ ] **Step 3: Write `scripts/theme.ts`, and cut the file** as the table says. Each `.css` file is valid alone: it has its own `@layer ubc { … }`, so an editor and the formatter read it. Cut only between two rules of the layer, never inside an `@media`.
- [ ] **Step 4: Change the readers.**
  - `scripts/build.ts` writes `smallTheme` of `/*` + `themeValues()` + `*/` + `themeSource()`. It throws for a `.css` file in `src/theme/` that is not in `themeFiles`.
  - `scripts/manifest.ts`: `namedValues` reads the lists from `themeValues()` and the base values from `themeSource()`. `valuesOf` reads `themeSource()`.
  - `scripts/check-theme.ts` uses `../dist/theme.css` in the repository, and `../theme.css` in the package.
  - `scripts/docs/results.ts`: `sharedFiles` has each file of `themeFiles` in place of `src/theme.css`. Task 5 makes this finer.
  - `scripts/tests/choose.ts`: each file in `src/theme/` means “everything runs”. Task 5 makes this finer.
  - The specs use `themeSource()` and `themeValues()`. In `tests/theme.spec.ts`, leave `values.txt` and the files of `src/theme/` out of the loop over single files, and check the joined text there instead: `rest` needs it.
- [ ] **Step 5: Compare with the old file.** The design asks for equal bytes. Only the border of the two old layers and the spaces around it may differ. Run this once. It must print `same`:

```sh
npm run build && node -e '
const { readFileSync: r } = require("fs")
const flat = (f) => r(f, "utf8").replace(/\}\s*@layer ubc \{/g, "").replace(/\s+/g, " ").trim()
console.log(flat("dist/theme.css") === flat(".superpowers/split-theme/before/dist/theme.css") ? "same" : "DIFFERENT")'
```

- [ ] **Step 6: Run** `npm run check`, then the changed specs in Chromium. Expected: all pass, and `git status` shows no change in `docs/`, `GUIDE.md`, `EXTRAS.md` or `custom-elements.json`.
- [ ] **Step 7: Commit** each file by its name: `refactor: theme.css is made from a file for each element`

### Task 2: A tool that compares two looks

**Files:**
- Create: `scripts/tests/looks.ts`, `tests/looks.spec.ts`

**Interfaces:**
- `node scripts/tests/looks.ts save <dist folder> <out.json>` opens each `examples/**/*.html` in Chromium, with that folder as `/ui`. It saves the computed style of each element, of its `::before` and its `::after`, also in shadow roots.
- Each page has these modes: with the script and without it; light and dark; 390 × 844 and 1440 × 900. And print, in light at 1440, with and without the script.
- `node scripts/tests/looks.ts compare <a.json> <b.json>` prints page, mode, element, property and both values. It ends with 1 when something differs.
- Exported for the test: `readLook(page: Page): Promise<Record<string, Record<string, string>>>` and `compareLooks(a, b): string[]`.

- [ ] **Step 1: Write the failing tests**
  - `readLook finds a style in a shadow root and in ::before`: a page with `<ubc-message>` and a rule `p::before { content: "x" }` has both.
  - `compareLooks names the element and the property`: change one `color`. The result has one line, with `color` and both values.
  - `compareLooks says when an element is gone`.
- [ ] **Step 2: See them fail**, then write the tool. Turn motion off with `reducedMotion: 'reduce'`, and hold the clock at a fixed time with `page.clock`. Wait with `extrasReady` from `tests/open.ts`. Save each distinct style once, so the file stays small.
- [ ] **Step 3: Prove that it is steady.** Save `.superpowers/split-theme/before/dist` two times, and compare. Expected: no line. When a page is never steady, name it in the tool with the reason, and say so in the report.
- [ ] **Step 4: Prove that it sees.** In a copy of that folder, change one `border-radius` of `ubc-upload`. Expected: the compare names it.
- [ ] **Step 5: Compare Task 1** with the old folder. Expected: no line.
- [ ] **Step 6: Commit** `test: a tool that compares the look of all examples`

### Task 3: Move the rules that are far from their element

**Files:**
- Create: `src/theme/chart.css`, `src/theme/speak.css`, `src/theme/content.css`
- Delete: `src/theme/choice-more.css`
- Modify: `scripts/theme.ts`, and the files below

Do one move at a time. After each, run `npm run build` and the compare of Task 2 with the old folder. Expected: no line. When there is one, put the move back, leave the rule where it was with a comment that says why, and go on.

- [ ] **Move 1:** `ubc-chart:not(:defined)` from `stage.css`, and the two `:where(ubc-chart tbody …)` rules with their comment from `tables.css`, go to `chart.css`. It is after `stage.css`, for `ubc-chart`.
- [ ] **Move 2:** `ubc-stage:defined > [slot="timer"]:not(:defined)` goes from `stage.css` to the start of `timer.css`.
- [ ] **Move 3:** the place of `ubc-speak` goes from `writing.css` to `speak.css`. It is after `writing.css`, for `ubc-speak`.
- [ ] **Move 4:** the two rules for `ubc-formula`, `ubc-diagram` and `ubc-molecule` go from `prose.css` to `content.css`. It is after `prose.css`, and its `tags` are empty, because those elements are in the second package.
- [ ] **Move 5:** the two rules that `ubc-cards` and `ubc-message` share are written once in each of their files.
- [ ] **Move 6:** from `choice-more.css`, the hover and the forced colours go to the end of `choice.css`, and the rule `form:has(ubc-choice, ubc-writing) > button` to the end of `asking.css`. Then delete `choice-more.css`.
- [ ] **Step 7: Add a test** to `tests/theme-files.spec.ts`, `an element has its rules in its own files`. For each file with `tags`, each selector that names a tag of our package names one of its own. The exceptions are a list in the test, each with a reason. `app.css` and `stage.css` need some.
- [ ] **Step 8: Run** in Chromium the specs of the elements whose rules moved: `chart`, `stage`, `timer`, `timer-page`, `speak`, `writing`, `choice`, `cards`, `prose`, `theme` and `themes`, by the names that are in `tests/`. Expected: all pass.
- [ ] **Step 9: Commit** `refactor: the rules of each element are in its own file`

### Task 4: The list of values leaves `theme.css`

**Files:**
- Modify: `scripts/build.ts`, `scripts/styles.ts`, `scripts/check-theme.ts`, `scripts/site.ts`, `pages/look.html`, `tests/styles.spec.ts`, `tests/docs.spec.ts`, and the specs that say “the comment at the top of theme.css”
- Test: `tests/theme-files.spec.ts`, `tests/styles.spec.ts`

**Interfaces:**
- `dist/theme-values.txt` is `themeValues()`, as it is.
- `smallTheme(css: string): string` no longer needs a list. It keeps the remark beside each base value, and removes all other comments. The build puts this in front:

```css
/* The look of UBC Web Components. theme-values.txt, in this folder, lists each named value that you can set.
   Every rule is in the layer "ubc", so an ordinary rule in your stylesheet always wins. */
```

- [ ] **Step 1: Write the failing tests**
  - `theme.css does not carry the list`: `dist/theme.css` has no ` | ` line, and begins with the comment above.
  - `theme-values.txt has the list`: `documented(read('dist/theme-values.txt'))` has the same names as `documented(themeValues())`, and more than 50.
  - `check-theme works in the package`: run `npm pack`, unpack it in an empty folder, and run its `dist/scripts/check-theme.js` with `examples/themes/lab-bench.css`. It ends with 0. With a sheet that sets `--ubc-no-such-value`, it says that there is no such value, and names `theme-values.txt`.
- [ ] **Step 2: See them fail, then change the files.** `check-theme` reads the list from `theme-values.txt` beside `theme.css`. In `tests/styles.spec.ts`, the test `must begin with the comment` goes, because the rule that it tests is gone. Put the check of the two new lines in its place.
- [ ] **Step 3: Correct the words** in `pages/look.html` and in each text that sends a reader to the first comment: `grep -rn "first comment\|comment at the top" pages scripts tests CREATING.md`.
- [ ] **Step 4: Measure.** `gzip -9c dist/theme.css | wc -c`, before and after. Expected: about 4,900 bytes less. Write both numbers in the report.
- [ ] **Step 5: Run** `npm run check`, then `theme`, `themes`, `styles`, `docs` and `site` in Chromium. **Commit** `feat: the list of named values has a file of its own`

### Task 5: A change of one file touches only its element

**Files:**
- Modify: `scripts/theme.ts`, `scripts/docs/results.ts`, `scripts/tests/facts.ts`, `scripts/tests/choose.ts`, `accessibility/results.json` (by its command)
- Test: `tests/changed.spec.ts`, `tests/accessibility.spec.ts`

**Interfaces:**
- Add `themeFilesOf(tag: string): string[]` to `scripts/theme.ts`: the paths, such as `src/theme/choice.css`, of the files with that tag.
- `sharedFiles` keeps `src/base.ts`, `src/language.ts` and the theme files whose `tags` are empty.
- `facts.elements[tag]` has the files of `themeFilesOf(tag)` too.

- [ ] **Step 1: Write the failing tests**
  - In `tests/changed.spec.ts`: `src/theme/upload.css` gives the tests of `ubc-upload`, and not everything. `src/theme/asking.css` gives those of `ubc-choice` and `ubc-writing`. `src/theme/controls.css` gives everything.
  - In `tests/accessibility.spec.ts`: a change of a rule in `src/theme/upload.css` changes `fingerprintOf('ubc-upload')`, and not `fingerprintOf('ubc-timer')` or `sharedFingerprint()`. A new comment there changes nothing.
- [ ] **Step 2: See them fail, then write it.** A version from before the split has no file in `src/theme/`. `fingerprintOf` with `readAt` of such a version reads a missing theme file as no text, and does not throw.
- [ ] **Step 3: Do the automated accessibility checks again** with `npm run accessibility`, because the fingerprints changed. Do not change the date or the words of a check that a person did. Its page shows it as old, and that is right. Say in the report which ones are old now.
- [ ] **Step 4: Run** `npm run check` and the two specs in Chromium. **Commit** `feat: a change of the styles of one element touches only that element`

### Task 6: The guides, and the sizes for Rich

**Files:**
- Modify: `ARCHITECTURE.md`, `CREATING.md`, `CONTRIBUTING.md`, `tests/creating.spec.ts`, `CHANGELOG.md`, `plans/2026-12-31-design-split-theme.md`
- Create: `scripts/tests/late-rules.ts`

- [ ] **Step 1: Change the guides.**
  - `CREATING.md`: a new extra has `src/theme/<name>.css` with only its **early** rules: what shows before the script, without it, and on paper. Its other rules for the page go in its script, with `addSheet` from `src/sheet.ts`. It adds one line to `themeFiles`, and its values to `src/theme/values.txt`, under Layer 3.
  - `tests/creating.spec.ts` follows the guide with the raffle, so change it first and see it fail.
  - `ARCHITECTURE.md`: the tree, “The look” and the steps of the build.
  - `CHANGELOG.md`: the list of values moved, and why `theme.css` is smaller.
- [ ] **Step 2: Write `scripts/tests/late-rules.ts`.** For each file of an extra, it opens all examples with that tag, with and without the script, on screen and on paper. It takes `:hover`, `:focus`, `:focus-visible`, `:active` and the pseudo-elements off each selector, then looks for a match.
  - **Early:** it matches something without the script.
  - **Late:** it matches only with the script.
  - **Unknown:** it matches nowhere. A person reads these and sorts them.
- [ ] **Step 3: Write the table** in the design, under “Between the phases”: for each extra, the compressed size of its early and late rules, and the sum.
- [ ] **Step 4: Run** `npm run check`, then `npm test`, the one run of the whole suite in three browsers. First ask Rich if the computer is free. Expected: all pass. When a test fails, run only that test again after the mend, in the browser that failed. Run it on `next` too, before you call it an old fault. **Commit** `docs: how the look is split, and what each extra could load late`
- [ ] **Step 5: Stop.** Show Rich the table, the size of `theme.css` before and after, and what is old or open. Rich decides if phase 2 or the core comes next. Do not merge.

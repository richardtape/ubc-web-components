# Split the other 19 large files: the build plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to do this plan task by task. Steps use checkboxes (`- [ ]`).

Status: Rich approved it on 2026-12-29, and it stops after wave 1 for Rich to look.

**Goal:** Each of the 19 files in `tools/lint/limits.js` becomes parts with one job each. No person and no app sees a difference.

**Way of work:** 17 units, one builder for each. At most four builders run at once, in four waves. A fresh reader checks each unit. One coordinator merges, and tests each wave as a whole.

**Spec:** `plans/2026-12-26-design-split-upload.md` (approved), and `STANDARDS.md`, "To split a large file". The worked example is `src/upload/`.

## Why 17 units and not 19
- `src/elements/notes.ts` and `src/notes/write.ts` are one element, so one builder does both.
- `src/question/lines.ts` and `src/question/turns.ts` are one element too.
- No unit imports a large file of another unit in a way that the split changes. So units can run at the same time.

## Global constraints
- Nothing changes for people or apps: no setting, event, word, part, HTML or look.
- No new feature, and no change of `src/theme.css`. A fault that you find goes in your report. You do not mend it.
- After `npm run docs`, `git status` shows no change in `docs/`, `GUIDE.md`, `EXTRAS.md` or `custom-elements.json`.
- Each file has at most 500 lines of code. Each function has at most 60 lines and 15 paths. No `? :` is directly inside another.
- At the end, the files of the unit have no line in `tools/lint/limits.js`, and their moved code has none in `tools/lint/eslint-suppressions.json`.
- Old faults in other files stay. They are not in this plan.
- Clear code goes before bytes. Raise the limit of your own script in `tests/docs.spec.ts` to just above its real size, with the reason. Rich allowed this for `ubc-upload`.
- No test is skipped, removed or made weaker.
- No dependency at run time.
- Never `git add -A`. No push, no merge into `next` or `main`, no release.

## Traps that each builder must know
- `static observedAttributes`, the `@attr` and `@fires` comments and each `.send('ubc-…')` stay in the file of the element. The docs and tests read them there.
- `content/tests/diagram-settings.spec.ts` reads `content/src/elements.ts` as text. The class `UbcDiagram` and its comment stay in that file.
- The name of a string of styles ends in `styles` or `Styles`. Else the build leaves it large, and says nothing.
- A public type that moves needs its new path in `src/types.ts`.
- `src/table.ts` is not `src/elements/table.ts`. `src/plot/data.ts` uses the first. Do not move it.
- An odd line with a comment is often there for one browser. Move both, and do not tidy them.
- `base.spec.ts` builds `dist/` again. Do not edit while a suite runs in the same worktree.
- Browser tests go through `../../tools/turn.sh`. A log counts only with "N passed". Read all of its counts.

## Review focus
Each builder of an element writes the test for a line when no test has it. The fresh reader checks all five.
1. Two of the same element on one page: one never changes the state of the other. This was the real fault in the trial.
2. An answer that comes late, after the element left the page or got new data: nothing old appears.
3. An element that leaves the page and comes back: each listener, timer and observer is there once.
4. Focus when a part is drawn again: it stays where the person was.
5. Work that a person did not save, in `ubc-writing`, `ubc-notes`, `ubc-record`, `ubc-speak` and `ubc-chat`: it is still there after an error.

## The steps of each unit
Tasks 1 to 17 all do these steps, with their own files from the table.

- [ ] **1. Worktree.** From `split-large`: branch `split-<unit>` in `.superpowers/worktrees/split-<unit>`, with `ln -s ../../../node_modules node_modules` and `npm ci --prefix tools/lint`.
- [ ] **2. Map.** Run `node ../../tools/map.mjs <file>`. Write who owns each private field in `.superpowers/sdd/split-large/<unit>.md`. Change the file table when the code says something else, and write why.
- [ ] **3. Guard.** Do the guard of the unit, from the next section. Commit new tests before a move.
- [ ] **4. Move the free parts:** words, styles, decisions, what reads the page. Run the tests of the element in Chromium. Commit.
- [ ] **5. Move the rest.** Parts that call each other move in one step, through `desk.ts`. Split long functions into named steps in the same order. Run the tests. Commit.
- [ ] **6. Close the lists.** Remove the lines of the unit from `limits.js`. Run `node tools/lint/run.js prune`, then `npm run check`. Expected: it passes, and the docs have no change. Commit.
- [ ] **7. Test.** Run `npm run test:changed -- --since=<start commit>`. For the element's own spec files, also run Firefox and WebKit. Expected: 0 failed.
- [ ] **8. Report.** At most 30 lines: the files with one job each, the size before and after, the counts of the tests, faults that you found, and what you did not test.

Then the coordinator:
- [ ] **9. A fresh reader** gets the start commit, the end commit and the review focus, and not the reasons. It compares each old function with its new home. It asks if one sentence can say the job of each file.
- [ ] **10. One round of mends** by the same builder, with a failing test first for each real fault. List the rest.
- [ ] **11. Merge** into `split-large`.

## The guard: two kinds
**A: code that turns text into text** (`words`, `molecule`, `formula`, `markdown`). Write a script in your scratch folder that runs the old and the new code on the same inputs. Use each input in the test lists, and the texts of `scripts/fuzz/` for Markdown. Expected: each output and each warning is the same, byte for byte. Run it after each step.

**B: elements with state.** Before a part moves, take out its rules one at a time in a copy, and run the tests of the element. Do this only for rules that protect a person: lost work, a second send, a wrong message, lost focus. Where no test fails, write one. Do not chase rare cases.

## Task 0: the start (coordinator)
- [ ] Make the branch `split-large` from `next`, with a worktree. `next` is at `6902b21` today.
- [ ] Run `npm run check` there. Expected: it passes. Write the commit in the ledger `.superpowers/sdd/split-large/progress.md`.
- [ ] Start `.superpowers/tools/cap.sh` in the background. It holds the Mac at two browser tests at once.

## The units
Tests: the number of core tests that `test:changed` picks today, in Chromium. The files are a proposal from the map.

### Wave 1: one of each kind, to test the way of work
| Task | Unit | Files today (lines of code) | Guard | Tests | New parts |
|---|---|---|---|---|---|
| 1 | `words` | `content/src/words.ts` (824) | A | second package | `content/src/words/`: `text.ts` (labels, marks, lists), `boxes.ts` (names, numbers, groups), `flowchart.ts`, `sequence.ts`, `state.ts`, `class.ts`, `er.ts`. `words.ts` keeps `boxesOf`, `wordsOf`, `madeNameOf` |
| 2 | `molecule` | `content/src/molecule.ts` (1,204) | A | second package | `content/src/molecule/`: `layout.ts` (places of atoms), `check.ts` (atoms, turns, sides, chains), `letters.ts` (reads the SVG, checks letters), `rings.ts`, `svg.ts` (draws). `molecule.ts` keeps `render` |
| 3 | `chat` | `src/elements/chat.ts` (920) | B | 921 | `src/chat/`: `talks.ts` (sends, reads, renames), `list.ts` (merges and checks turns), `voice.ts` (what a screen reader hears), `bar.ts` (the box and its buttons), `scroll.ts` (hold, latest, cover), `looks.ts`, `desk.ts` |
| 4 | `table` | `src/elements/table.ts` (844) | B | 3,247 | `src/table/`: `data.ts` (takes and checks), `draw.ts`, `order.ts` (sorts), `find.ts` (filter and count), `fit.ts` (phone, scroll), `looks.ts`, `desk.ts` |

**Stop after wave 1.** Rich sees the four reports and what the wave cost. Then we go on, or change the way of work.

### Wave 2
| Task | Unit | Files today (lines of code) | Guard | Tests | New parts |
|---|---|---|---|---|---|
| 5 | `timer` | `src/elements/timer.ts` (876) | B | 1,322 | `src/timer/`: `time.ts` (server time, left, warnings), `place.ts` (what keeps the page still), `parts.ts` (the three looks), `words.ts`, `looks.ts`, `desk.ts` |
| 6 | `pick` | `src/elements/pick.ts` (766) | B | 814 | in `src/pick/`: `choices.ts` (reads, sets, limits), `asking.ts` (asks the server), `draw.ts`, `looks.ts`, `desk.ts` |
| 7 | `question` | `src/question/turns.ts` (704), `src/question/lines.ts` (560) | B | 957 | in `src/question/`: `turns-looks.ts`, `turn.ts` (draws one turn), `go.ts` (moves and focus), `lines-looks.ts`, `tie.ts` (puts lines in order), `result.ts` (the marked result) |
| 8 | `formula` | `content/src/formula.ts` (649) | A | second package | `content/src/formula/`: `prepare.ts` (before Temml), `commands.ts`, `sizes.ts` (widths), `walk.ts` (checks the result), `reasons.ts`. `formula.ts` keeps `render` |

### Wave 3
| Task | Unit | Files today (lines of code) | Guard | Tests | New parts |
|---|---|---|---|---|---|
| 9 | `speak` | `src/elements/speak.ts` (758) | B | 762 | `src/speak/`: `box.ts` (finds the box, puts words in), `recording.ts` (starts, tries again, settles), `draw.ts`, `words.ts`, `looks.ts`, `desk.ts` |
| 10 | `notes` | `src/elements/notes.ts` (586), `src/notes/write.ts` (537) | B | 1,061 | in `src/notes/`: `list.ts` (reads notes), `marks.ts` (cuts and heals the text), `open.ts` (open notes and focus), `selection.ts` (what is picked), `form.ts` (the form of the app), `desk.ts` |
| 11 | `drawings` | `content/src/elements.ts` (655) | B | second package | `content/src/drawings/`: `load.ts` (renderers), `fonts.ts`, `base.ts` (`UbcDrawing`), `check.ts` (what holds it, what is named twice). The three elements stay in `elements.ts` |
| 12 | `app` | `src/elements/app.ts` (592) | B | 5,111 | `src/app/`: `choose.ts` (bar, column or menu), `menu.ts` (the menu of a phone), `focus.ts`, `looks.ts`, `desk.ts` |

### Wave 4
| Task | Unit | Files today (lines of code) | Guard | Tests | New parts |
|---|---|---|---|---|---|
| 13 | `writing` | `src/elements/writing.ts` (525) | B | 2,056 | `src/writing/`: `keep.ts` (the draft), `offer.ts` (puts words back), `frame.ts` (tools and size), `looks.ts`, `desk.ts` |
| 14 | `markdown` | `src/markdown.ts` (534) | A | 1,502 | `src/markdown/`: `inline.ts`, `blocks.ts`, `html.ts`. `markdown.ts` keeps its exports |
| 15 | `menu` | `src/elements/menu.ts` (543) | B | 1,056 | in `src/menu/`: `ask.ts` (the question before Delete), `send.ts`, `open.ts` (opens, shuts, keys), `looks.ts`, `desk.ts` |
| 16 | `plot` | `src/elements/plot.ts` (528) | B | 831 | in `src/plot/`: `labels.ts`, `tip.ts` (what a pointer shows), `looks.ts` |
| 17 | `record` | `src/elements/record.ts` (514) | B | 770 | in `src/record/`: `taking.ts` (records and watches), `form.ts` (fills and sends), `looks.ts` |

Wave 4 has five units. The fifth starts when the first one is merged. `speak` and `record` are in different waves, because the sound tests share one sound service. `speak` and `writing` are too, because one puts words in the box of the other.

## After each wave (coordinator)
- [ ] Merge one unit at a time. Three files can conflict: `tools/lint/limits.js`, `tools/lint/eslint-suppressions.json` and `tests/docs.spec.ts`. Each unit only takes out or changes its own lines, so keep both changes.
- [ ] Run `npm run check`, then `node tools/lint/run.js compare 6902b21`. Expected: both pass.
- [ ] Run the whole suite in Chromium, and the second package. Expected: 0 failed. The next wave starts from this commit.

## Task 18: the end (coordinator)
- [ ] The list in `tools/lint/limits.js` is empty.
- [ ] `../../tools/full.sh` runs the whole suite in three browsers. Expected: 0 failed.
- [ ] `git diff 6902b21 -- docs GUIDE.md EXTRAS.md custom-elements.json` shows nothing.
- [ ] A last fresh reader looks across the 17 units: do they use the same names for the same kinds of part?
- [ ] Put what we learned in `STANDARDS.md`, "To split a large file". Write `.superpowers/reports/split-large.md`, and change HANDOVER.md.
- [ ] Rich gets the page to open, a table of the sizes, and what nobody tested. Rich decides about the merge into `next`, the push and the release.

## Risks
- **The usage limit.** It stopped the trial for two days. Each step ends with a commit and a ledger line, so another agent can go on.
- **An agent that stops in silence.** The coordinator checks the commits and the logs, not only the words of a report.
- **A test that fails now and then.** Run it alone 20 times, on the start commit too, before you call it old.
- **A split that is worse to read.** When the parts are harder to follow than the file, the builder stops and says so. An exception with a reason is in the standards.

# Split `theme.css`: the design

Status: Rich approved it on 2026-12-31. Nothing here is built. The build starts when `ubc-flashcards` is in `next`.

## Why
`src/theme.css` has 5,335 lines. It holds the named values, ordinary HTML, the patterns, and rules for almost every element. Nobody can hold it in mind. Each page also loads all of it, for elements that the page does not have.

Rich, on 2026-12-31: that "feels like a mistake". We have no such large file in the scripts any more. No app uses the package yet, so a change now breaks nobody.

The saving is small today. Rich approved the work for what comes: more elements will come, and each would make `theme.css` larger for every page. And small files are easier to maintain.

**Goals**
- Each element and each pattern has its own source file for its rules in the page.
- A page does not load the rules of an extra that it does not use, where the page does not need them early.
- To move an element out of the core later is mostly a change of two lists.
- A new extra adds only its early rules to `theme.css`. `CREATING.md` says so, and a test checks what it can.

**Not in this work:** which elements are in the core. That is the next decision, with numbers from this work. Also no new look, no new setting, and no change of the HTML.

**It fails if** a page jumps or flashes more than today, if a form without its script becomes hard to use, or if one hard file becomes thirty that nobody can follow.

## What we measured
On version 0.5.6, compressed. The parts were compressed alone, so they are estimates.

| Part of `theme.css` | Size |
|---|---|
| The whole file | 27.2 KB |
| The first comment, with the list of named values | 4.9 KB |
| Rules that name only one extra, all extras together | about 8 KB |
| Rules that name only `ubc-choice`, `ubc-stage` or `ubc-app` | about 7 KB |

Two things follow:

- **The extras can save at most about 8 KB, and a part of the rules that name several elements.** Many of these rules are the look before the script, such as those of `ubc-question` and `ubc-menu`. They must stay. So the real saving is smaller, and we do not know it yet.
- **The largest elements are in the core.** So late loading gives most when an element leaves the core.

## Approaches
| | What | For | Against |
|---|---|---|---|
| 1 | Split the source, and ship one file | Safe | Each page still loads everything |
| **2** | **Split the source, then load the rules of an extra with its script** | An app does nothing more. Ready for a smaller core | Needs care with what shows before the script |
| 3 | Split, and each page links each file | No flash, and it works with no script | Developers and agents must remember each link |

Rich chose 2 on 2026-12-31, in two phases.

## Phase 1: split the source
No person and no app sees a difference in a page.

- The files are in `src/theme/`: one for the named values, a few for ordinary HTML, one for each pattern, and one for each element. Elements of the core have one too.
- One list in the build says the order. The build joins the files into `dist/theme.css`.
- There is no limit of lines for these files. Rich, on 2026-12-31: “they do what they need to do.” `ubc-choice` has two files, because the order of its rules needs that.
- A rule that names two elements is in the file of the one that causes the change. Example: a timer on a stage is in the file of the timer.

It has three steps, each with its own commit:

1. **Cut** the file where its sections are now, in the same order. `dist/theme.css` must be the same, byte for byte.
2. **Move** the rules that are far from their element. Now the order changes, so equal bytes prove nothing. Compare the computed styles and pictures of all examples, before and after: with and without the script, light and dark, phone and laptop, and on paper.
3. **Take out the first comment.** The list of named values becomes a file of its own in `dist/`. `theme.css` keeps two lines that say where it is. This saves about 4.9 KB on each page.

These tools read `src/theme.css` as one file, and must change:

- `scripts/build.ts` and `scripts/styles.ts`
- `scripts/manifest.ts`, for the named values in the docs
- `scripts/check-theme.ts`, also in the package, where it reads the list of values
- `scripts/docs/results.ts`. Today a change of `theme.css` makes no accessibility result old. After the split, a change of the file of an element makes the results of that element old, and that is more honest. The split itself also makes them old once, so run the automated checks again.
- `scripts/tests/choose.ts`. Today each change of `theme.css` runs all tests. After the split, the file of an element runs the tests of that element.
- The tests that read the source, such as `theme`, `themes`, `styles`, `bands`, `join-wall`, `times-look`, `docs` and `creating`
- `ARCHITECTURE.md` and `CREATING.md`

## Between the phases: measure, then stop
Sort the rules of each extra into two kinds:

- **Early:** the page needs it before the script, without it, or on paper without it.
- **Late:** it matters only when the script runs.

Give Rich the size of each kind, for each extra. Phase 2 comes in any case, because new elements need its way of work. The sizes only decide the order: if the late rules are 1 or 2 KB together, decide on the core first, and do both at once.

## Phase 2: load the late rules with the script
- Early rules stay in `dist/theme.css`. They keep the room of the element, so the page does not jump.
- Late rules are a `.css` file in `src/`. The build puts them in the script of the extra, and `addSheet` in `src/sheet.ts` adds them to the page. Five elements already do this with a part of their styles.
- So there is no second request, and an element never draws without its rules. A separate file in `dist/` would need code that waits for it, and for the case that it does not come.
- The rules stay in the layer `ubc`. So an ordinary rule of an app still wins.
- **The order of two extras must not matter.** A rule wins by its selector, never because its script came last. A test loads extras that touch each other in both orders, and compares the computed styles.

## Risks
| Risk | What we do |
|---|---|
| The page jumps when a script comes | Early rules stay. Measure the move of the page before and after, with a slow script |
| A rule wins today only because it is later in the file | Step 1 and step 2 are apart. Compare the computed styles |
| Without a script, a form looks worse | A rule that a form needs is early. The tests with no script stay as they are |
| Flashcards and this work change the same file | Flashcards goes into `next` first. Nobody else changes `theme.css` during phase 1 |
| Tests are slow on a busy computer | One full run in three browsers, at the end, when no other agent builds |

## After this: the core
Then each element has one size, for its script and its styles together. Rich decides which elements stay. `ubc-app` probably stays, because it shapes each page from its first moment. `ubc-choice` probably stays too, because its full look is there before its script. `ubc-table` is the first to look at: its script is about 9 KB.

## Left to the builder
The names and number of the files for ordinary HTML, the name of the file with the list of values, and the tool that compares the computed styles.

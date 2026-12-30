# Faster tests: the design

Status: Rich approved it on 2026-12-26. Nothing here is built. It starts when step 1 is done, and before the split of `ubc-upload` and the documentation, because both run tests all day.

## Why
The whole suite is about 17,000 results in three browsers, and takes about two hours on one Mac. So people wait, or they skip it. Both are bad for a library that is built often.

**Goals**
- While you work: an answer in a few minutes, for most changes.
- On a pull request: all of Chromium, with no work for your own computer.
- Before a release: everything, in three browsers.
- **No fault that we find today gets past.**

**Not in this step:** fewer things that we promise, or tests that try again until they pass.

**It fails if** a change breaks something, and the short run says that all is well without a word about what it left out.

## What we know
Counted from the last full run on the Mac, 2026-12-26:
| | |
|---|---|
| Time of all parts together | 220 minutes: Chromium 58, Firefox 70, WebKit 92. The Mac was overloaded for a part of it |
| Tests in Chromium, without `content/` | 4,922 |
| Tests that a change of one extra touches | 2% (`ubc-record`) to 11% (`ubc-timer`), and the pages about all elements |
| The same for a core element | 15% (`ubc-writing`) to 43% (`ubc-app`) |
| A change of `src/base.ts` | All 22 elements |

- An example page meets axe in up to three places: `checkExamples` in `tests/pages.ts`, *each example* in `docs.spec.ts`, and `themes.spec.ts`.
- There are 178 fixed waits. They cost about 80 seconds in one browser when each runs once. More important: they are why good tests fail on a busy computer.
- Nobody ever measured the time of each test.

## Approaches
| | What | For | Against |
|---|---|---|---|
| A | Only GitHub, with many machines | No new code | The answer comes after a push, and an agent works for hours before |
| B | Only fewer tests | Simple | It takes away what finds real faults |
| **C** | **The right tests at the right time: a short run while you work, all of Chromium on a pull request, all browsers before a release** | Fast each day, and complete at the end | A small tool of our own that must be right |

C is the recommendation. A is a part of it, and step 1 built that.

## What we build

### 1. Measure
A small reporter writes the time of each test to a file. `npm run test:slow` prints the slowest 30. We do this first, and the numbers decide what we do in part 4.

### 2. `npm run test:changed`
It looks at what changed since `next`, finds the tests for it, says what it chose, and runs them in Chromium.

- **From a file to its elements:** `filesOf` in `scripts/manifest.ts` knows the files of each element, to the end.
- **From an element to its tests:** the tags in a test, the tags on the example pages that it opens, and the files of `src/` that it imports.
- A changed test runs itself. A changed example runs the tests that open it. A changed page of the docs runs the tests of the docs for that page.
- **Shared code means everything:** `src/base.ts`, the other files that many elements use, `src/theme.css`, `tests/pages.ts` and the other helpers, `scripts/`, the settings of the tests and the lock file.
- **When it does not know, it runs more.** A test that names no element that the tool can find always runs. A first try found three such files: `fuzz`, `reply` and `upload-photo`.
- **It says what it left out:** "297 of 4,922 tests, for ubc-upload. Not run: Firefox, WebKit and the rest. The pull request runs all of Chromium." So nobody takes a short run for a full one.
- `--all-browsers` runs the same choice in three browsers, for a change that is about Safari or Firefox.

### 3. Each check once
- An example page gets axe, the console, 320 px and the text spacing in one place. The other two places keep only what is their own: the docs check the copy in the docs, and the themes check colours.
- Before a check goes, we break the thing that it guards, and see that the one that stays fails.
- What does not depend on a browser runs in one browser. Many tests do this already.

### 4. The slowest ones
What the numbers of part 1 show. We expect: tests that open many pages one after the other, and fixed waits that can wait for a sign on the page instead. A mend must check the same.

### 5. GitHub
- `check.yml` stays as it is: all of Chromium, in parts, on each pull request. The parts get equal times from the numbers of part 1.
- `browsers.yml` runs before a release, and once each night when `next` changed. So a fault in Safari waits a day at most, not until the release. It writes to nobody but the page of the run.

## How we know that the short run is right
1. **Look back:** for at least 20 mends in the history that came with a test, `test:changed` must choose that test for that change.
2. **Break things:** in 30 places over all elements, break one line. When the whole suite in Chromium finds it, the short run must find it too.
3. **Go on watching:** when a pull request fails in a test that the short run left out, its message names the test. We then correct the tool, not only the code.

One miss in 1 or 2 means that the rule for choosing is wrong. Then it runs more, until there is none.

## Goals in numbers
| | Now | Goal |
|---|---|---|
| A change of one extra, on the Mac | about 2 hours, or a guess by hand | under 5 minutes |
| A change of a core element, on the Mac | the same | under 15 minutes |
| A pull request, on GitHub | not there yet | under 15 minutes |
| Three browsers, on GitHub | not there yet | under 30 minutes |

The first two are goals, not promises: they come from the counts above. The two of GitHub are guesses until it ran there once.

## Order
1. Measure. It needs one full run with nothing else on the computer, or the first run on GitHub.
2. `test:changed`, and its two proofs.
3. At the same time: each check once, and the slowest tests. They change different files.
4. The parts on GitHub, and the run each night.
5. `AGENTS.md`, `STANDARDS.md` and `CREATING.md` say which run is for when. The two handovers, `split-upload` and `docs`, get the new commands.

A plan for the documentation goes with it: that step makes about 80 pages from 36. Its new pages follow the rule "each check once" from the first day.

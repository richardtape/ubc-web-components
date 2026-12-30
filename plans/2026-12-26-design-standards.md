# Standards, tools and checks: the design for step 1

Status: waits for Rich's approval. Nothing here is built.

## Why
Developers, faculty and their agents will read, use and change this library. The code must be easy to read, and must stay so after many hands. Today good habits keep the quality. After this step, tools do.

**Goals**
- One short document says what good code is here.
- Tools check all that a tool can check, on each pull request.
- The large files cannot grow while we split them (step 2).
- The reference lists every theme value that an element uses.

**Not in this step:** splitting files, new documentation pages, putting the docs online, new elements.

**It fails if** an element behaves differently, a script gets larger without a reason, or people switch rules off to get work done.

## Approaches
| | What | For | Against |
|---|---|---|---|
| A | Biome alone, for format and lint | One fast tool | Its rules that need types are fewer than those of ESLint |
| **B** | **Biome for format, ESLint for lint** | The best rules for types and promises | Two tools |
| C | Only our own tests, as now | No new tool | We would write and mend rules that exist already |

B is the recommendation of the report. Rich can still change it here.

## What we build

### 1. `STANDARDS.md`
At most two pages, with one example for each rule that needs it. It covers:
- Structure: one job for each file, a folder for a large element, and what goes in which file.
- Names, comments (say why, not what), and types.
- Errors: when to `warn`, when to throw, and what a person sees.
- Safety: words from people, addresses, and the strict policy.
- Accessibility: a link to part 5 of `CREATING.md`, not a copy.
- How to ask for an exception.

`AGENTS.md` and `CREATING.md` link to it. The test of short sentences reads it too.

### 2. Format
Biome, for TypeScript and `theme.css`: 120 characters, two spaces, single quotes, no semicolons. One commit has only the format. `.git-blame-ignore-revs` names it, so the history stays useful.

### 3. Lint
**Must pass from the first day.** About 100 places to mend by hand or with a fix:
no unused code, no lost or misused promises, no `any`, no empty block, no expression that does nothing, no type assertion that changes nothing.

**Can only go down.** The numbers are for `src/` and `content/src/` after the format:

| Limit | Over it now |
|---|---|
| 500 lines of code in a file | 20 files |
| 60 lines of code in a function | 78 |
| 15 paths through a function | 123 |
| A choice `? :` inside another | 197 |

- The file limit is 500, not the 400 of the report, because the format makes files longer. It finds the same number of files.
- Each file over the limit has its present size in a list, with a reason, as the script sizes have in `tests/docs.spec.ts`. It cannot grow.
- ESLint keeps the other three in its own file of known faults. A new one fails.
- `tests/` gets the format and the first group of rules, but no limits on size.

**Left out on purpose:** the rule against `!` after a value (1,125 places) and other rules of style. They would give much noise and find little.

### 4. The reference
`scripts/manifest.ts` follows imports into the folder of an element. A new test says that each theme value in the code of an element is in its reference. It must fail first: at least 29 values are missing now, in question, pick, notes, menu and record.

### 5. GitHub checks
- **Each pull request:** types, format, lint, `npm run docs` changes nothing, and all tests in Chromium, in parts that run at the same time.
- **By hand, and before a release:** all tests in Chromium, Firefox and WebKit.
- The checks can only read the repository. They publish nothing.

New commands: `npm run format`, `npm run lint`, and `npm run check` for all that needs no browser.

## What a trial showed
On a copy, in Chromium only:
- After the format, the generated docs did not change, and the types passed.
- In 13 files of tests, 905 passed and 3 failed.
- One cause is a test that expects `observedAttributes` on one line.
- The other is in the build. `scripts/styles.ts` expects the styles on the same line as `styles =`. After the format, some are on the next line, and the build leaves them large and says nothing. `pick.js` then passes its limit. We mend this **before** the format, and add a test.
- ESLint's TypeScript rules do not accept TypeScript 7 yet. With TypeScript 6 they read all of our code. So the lint tools live in `tools/lint/`, with a lock file and TypeScript 6 of their own. The build keeps TypeScript 7.

## Not known yet
- If the tests of WebKit and Firefox pass on GitHub's Linux computers. They ran only on a Mac. A test that differs there gets mended or named, never skipped in silence.

## Order
1. Tests first, then the mends in `scripts/styles.ts`, `scripts/manifest.ts` and `tests/docs.spec.ts`.
2. The format, alone in a commit.
3. The lint, its mends, and the lists of limits.
4. `STANDARDS.md` and the links to it.
5. The GitHub checks.
6. The whole suite in three browsers, and a review by a fresh reader.

It is done when `npm run check` passes, the whole suite passes, each script is as small as before or has a reason, and a pull request shows the checks.

All work is on a branch of its own. A push, a merge and a release wait for Rich.

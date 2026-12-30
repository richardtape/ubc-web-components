# Standards, tools and checks: the build plan

**Goal:** Tools and one short document keep the code of the library easy to read.

**Spec:** `plans/2026-12-26-design-standards.md`, approved on 2026-12-26. Read it first.

**Way of work:** Tasks 1 to 4 do not depend on each other, and run at the same time, each on a branch of its own. Task 5 waits for them. The parts of task 6 run at the same time. Then task 7.

## Global constraints
- No element behaves differently. No run-time dependency. Node 24. The build keeps TypeScript 7.0.2.
- Test first: see it fail for the right reason, then mend.
- Never edit `docs/`, `GUIDE.md`, `EXTRAS.md` or `custom-elements.json` by hand. Run `npm run docs`.
- Install nothing in the `node_modules` of the root. All new tools are in `tools/lint/`, with a lock file, exact versions and TypeScript 6.
- Words: short sentences, the active voice, under 20 words. Never write that an element conforms to WCAG.
- Commit files by name. No push, no merge into `next` or `main`, no publish.
- Never make a limit larger, switch a rule off or skip a test to get a pass.

## Review focus
1. Styles on the line after `styles =`: the build makes them small, or stops. It never leaves them large in silence.
2. A folder of an element that imports another folder: the reference has the values of both, and does not loop for ever.
3. A file at its limit gets one more line: `npm run lint` fails, and says which limit.
4. A new clone with only `npm ci`: `npm run lint` says how to install the lint tools.
5. A pull request from a fork: the checks run with no secret and no right to write.

## Task 1: the build and the tests accept formatted code
Files: `scripts/styles.ts`, `tests/styles.spec.ts`, `tests/docs.spec.ts`.
- [ ] `smallStyles` and `stylesIn` accept any white space between `=` and the backtick. Test: styles on the next line get as small as styles on the same line.
- [ ] The test of `observedAttributes` accepts a list on more than one line.

## Task 2: the reference is complete
Files: `scripts/manifest.ts`, new `tests/reference.spec.ts`, and what `npm run docs` makes.
- [ ] Test: for each element, each `var(--ubc-…)` in the code of `src/elements/<name>.ts` and in all that it imports is in its `cssProperties`. It fails now for question, pick, notes, menu and record.
- [ ] `valuesOf` and `spellOut` follow relative imports to the end, each file once.

## Task 3: `STANDARDS.md`
Files: new `STANDARDS.md`, `AGENTS.md`, `CREATING.md`, `tests/creating.spec.ts`, `tests/docs.spec.ts`.
- [ ] The tests read `STANDARDS.md` too: short sentences, for a stranger, and each file, command and name is there. At most 8,000 characters.
- [ ] The content that part 1 of the spec lists. The limits are 500 lines of code in a file, 60 in a function, and 15 paths.
- [ ] A link in `AGENTS.md` and in `CREATING.md`, which has at most 14,000 characters.

## Task 4: the lint tools
Files: new `tools/lint/` (`package.json`, `package-lock.json`, `biome.json`, `eslint.config.js`, `limits.js`, `run.js`), and the scripts in `package.json`.
- [ ] Commands: `npm run format` writes, `npm run lint` checks the format and the rules, and `npm run check` is `docs`, `tsc` and `lint`.
- [ ] Biome: 120 characters, two spaces, single quotes, no semicolons, format only. TypeScript in `src`, `scripts`, `tests`, `content/src`, `content/scripts`, `content/tests`, the two Playwright files, and `src/theme.css`.
- [ ] Rules that must pass, everywhere: `no-unused-vars` (a name that starts with `_` is free), `no-floating-promises`, `no-misused-promises`, `await-thenable`, `no-explicit-any`, `no-empty`, `no-unused-expressions`, `no-unnecessary-type-assertion`.
- [ ] Limits, for `src` and `content/src` only: `max-lines` 500 and `max-lines-per-function` 60, with no blank lines or comments, `complexity` 15, `no-nested-ternary`.
- [ ] `limits.js` gives each file over 500 its own size and a reason. ESLint keeps the other known faults in `eslint-suppressions.json`. Both are made in task 6, after the format.

## Task 5: the format
- [ ] Merge tasks 1 to 4. Run `npm run format`, `npm run docs`, `npx tsc`. Compare each script in `dist/` with the one before.
- [ ] One commit with only the format. `.git-blame-ignore-revs` names it, in the next commit.

## Task 6: the mends of the lint
At the same time: (a) `src/`, (b) `content/` and `scripts/`, (c) `tests/`. Then `limits.js` and `eslint-suppressions.json`.
- [ ] `npm run lint` passes. A mend changes no behaviour. Where it could, a test of that behaviour runs first.

## Task 7: the GitHub checks, and the end
Files: `.github/workflows/check.yml`, `.github/workflows/browsers.yml`. They can be written at any time after task 4 has its commands.
- [ ] `check.yml`, on each pull request: `npm run check`, no change in git after it, and Chromium in four parts.
- [ ] `browsers.yml`, by hand: three browsers in four parts each, and `content/`.
- [ ] The whole suite in three browsers, and at the same time a fresh reviewer.

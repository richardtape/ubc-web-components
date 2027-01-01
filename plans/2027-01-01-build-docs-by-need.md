# Documentation by need: the build plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. One agent does all tasks, and one fresh reviewer reads the whole branch at the end. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An agent builds a working Express app with the elements, and reads under 40,000 characters to do it.

**Architecture:** `SKILL.md` is the map. `guide/` holds short files for one need each, and the build makes what it can from the code: the look files and the last part of each guide. Long code leaves the Markdown copies and goes into `docs/code/`.

**Tech Stack:** TypeScript on Node 24, Playwright for the tests, `claude -p` for the trials.

**Spec:** `plans/2027-01-01-design-docs-by-need.md` (approved 2027-01-01)

## Before you start
- Make a worktree of `next` with the branch `docs-by-need`, in `.superpowers/worktrees/docs-by-need`. Run `npm ci` and `npm ci --prefix tools/lint` in it. The `node_modules` of the root folder is empty, so do not link to it.
- Copy the design and this plan from the root folder into the worktree, and commit both there.

## Global Constraints
- Our audience uses Node servers. Write nothing about Vite, React, JSX or servers without Node.
- No change of an element, a setting, an event or the look. In `src/`, change nothing.
- The HTML pages keep their words and code. Only links change.
- Limits in characters: `SKILL.md` 5,500. `guide/look/<tag>.md` 3,500. `guide/look.md` 6,000. `guide/question-server.md` 1,300. Code in a Markdown copy 2,000.
- Never cut a safety rule, a “Do not use it” line or a note on accessibility to reach a limit.
- Edit `pages/`, `SKILL.md`, `README.md`, `scripts/` and `tests/`. `npm run docs` makes `docs/` and `guide/`. Commit them with the change.
- Code in a guide comes from `examples/`, with the mark `part`. Check each new fact in `src/` before you write it.
- Write the test first, and see it fail. Words follow `STANDARDS.md`: at most 20 words in a step, and 25 in other sentences.
- Run browser tests through `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh`.
- Never `git add -A`. No push, no merge and no release: Rich decides.

## Review Focus
1. An agent opens `guide/ubc-chart.md` and not `SKILL.md`. It still learns the name of the script, and where the rest is. Task 1 tests it.
2. Somebody opens a file of `docs/code/` on the public site. It shows as text, and not as a broken page. Task 4 tests the ending `.txt`.
3. An agent follows a link in the `llms.txt` at the root of the site. The same link has another path in `docs/llms.txt`. Task 5 tests both.
4. An extra of a faculty, such as `arts-raffle`, has no recipe and perhaps no named value. Its look file is still right. Task 3 tests it.
5. A piece of long code is only a part of a file. The copy links to the whole file, and says so. Task 4 tests it.

## The files

| File | Job |
|---|---|
| `SKILL.md` | The map: what to load, how scripts come, which guide, where more is |
| `pages/guide/*.md` | The words of each guide |
| `pages/guide/look.md` (new) | The look of the whole page |
| `pages/guide/question-server.md` (new) | What `ubc-question` needs from a server |
| `pages/guide/look/<tag>.md` (new, only some) | A recipe for the look of one element |
| `scripts/docs/guides.ts` (new) | Makes the last part of a guide, and the look files |
| `scripts/docs/markdown.ts` | Gives long code a link |
| `scripts/docs.ts`, `scripts/site.ts` | Call these, and write the files |
| `tests/guides.ts`, `tests/docs.spec.ts`, `tests/copies.spec.ts`, `tests/site.spec.ts` | The checks |
| `.superpowers/tools/outsider/` | The trials. Git ignores this folder |

---

### Task 1: The map, and shorter guides

**Files:**
- Create: `scripts/docs/guides.ts`
- Modify: `SKILL.md`, `scripts/docs.ts` (`scriptPartOf` goes away), `tests/guides.ts` (`written`)
- Test: `tests/docs.spec.ts`

**Interfaces:**
- Produces: `moreOf(element: ElementDoc): string` in `scripts/docs/guides.ts`. It starts with `\n## More\n`, and the build adds it to the guide of every element, core and extra.
- Produces: `written(text)` in `tests/guides.ts` splits at `## More`. So the checks of names and limits see only what a person wrote.

- [ ] **Step 1: Write the failing tests** in `tests/docs.spec.ts`. They replace “the file of an extra says how its script comes, because an agent reads no other”.

```ts
test('SKILL.md says once what to load and how scripts come, and each guide says where more is', () => {
  const skill = read('SKILL.md')
  expect(skill.length).toBeLessThanOrEqual(5500)
  for (const words of ['theme.css', 'ubc.js', 'Serve the whole folder', 'customElements.whenDefined', 'shadow root', 'custom-elements.json'])
    expect(skill).toContain(words)
  for (const element of elements()) {
    const { tagName } = element
    const more = read(`guide/${tagName}.md`).split('\n## More\n')[1]!
    expect(more, tagName).toContain(`docs/${tagName}-build.md`)
    for (const { id } of buildHeadings) expect(more, tagName).toContain(`#${id}`)
    expect(more, tagName).not.toContain('Serve the whole folder')
    const script = extras[tagName]
    expect(more.includes(`/ui/${script}.js`), tagName).toBe(Boolean(script))
    expect(more.includes('SKILL.md'), tagName).toBe(Boolean(script))
    const hasMethod = element.members.some(({ kind }) => kind === 'method')
    expect(more.includes('whenDefined'), tagName).toBe(Boolean(script) && hasMethod)
  }
})
```

Import `buildHeadings` from `scripts/docs/parts.ts`, and use the field that it has for the id. In “SKILL.md is short”, take out the old limit of 4,300. In “guide/ has one short file”, measure `written(section)`, and take out the line about “Its script”.

- [ ] **Step 2: Change the test “SKILL.md and each file of guide/ are enough alone”.** It forbids `docs/` today, and the map now needs it. Allow `docs/` only as a path in code with the ending `.md` or `.md#<id>`. Add a check that each such path is a file, and that each `#<id>` is in it. In “the package holds SKILL.md”, check the paths in every file of `guide/` too, and not only those in `SKILL.md`. Keep each other ban.
- [ ] **Step 3: Run them.** `npx playwright test tests/docs.spec.ts --project=chromium`. Expected: the new test and the changed ones fail.
- [ ] **Step 4: Write `moreOf`.** For an extra, its first line is: ``- Its script is `/ui/chart.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.`` With a method, add one line: ``- Before you call a method, write `await customElements.whenDefined('ubc-chat')`.`` For each element, the last line names `docs/<tag>-build.md` with the ids of its headings, and says to read one part.
- [ ] **Step 5: Write `SKILL.md`.** Keep its front matter, the three pages and the list of mistakes. Add these:
  - First: load `theme.css` and `ubc.js`, and nothing more. `ubc.js` loads the script of each other element when the page has its tag.
  - A part “Scripts”, with the facts that `scriptPartOf` has today: serve the whole folder, what shows until a script comes, set data at any time, `whenDefined` waits for ever when a script does not load, and the shadow root.
  - A part “Where to read next”, as a table: an element, a server, a whole example. Then: read one part of a page in `docs/` by its heading, and never read `custom-elements.json`.
  - For `ubc-table`, in place of “No links in cells”: for links or buttons in cells, write the `<table>` on the server. For text only, set `columns` and `rows`.
- [ ] **Step 6: Run `npm run docs`, then the command of step 3.** Expected: all pass.
- [ ] **Step 7: Commit** `SKILL.md`, `scripts/docs.ts`, `scripts/docs/guides.ts`, `guide`, the two test files and `docs`: `docs: SKILL.md is the map, and each guide says where more is`.

### Task 2: What the guides did not say

**Files:**
- Modify: `pages/guide/ubc-menu.md`, `ubc-chat.md`, `ubc-prose.md`, `ubc-timer.md`, `ubc-question.md`, `chat-server.md`, and `tests/guides.ts` (`patterns`, `mostOf`)
- Create: `pages/guide/question-server.md`
- Test: `tests/docs.spec.ts`

**Interfaces:**
- Produces: the title `Question server` in `patterns`. Its file is `guide/question-server.md`.

- [ ] **Step 1: Write the failing test.**

```ts
test('the guides say what stopped an agent from outside', () => {
  const guide = (name: string) => read(`guide/${name}.md`)
  expect(guide('ubc-menu')).toMatch(/<td>[\s\S]*<ubc-menu/) // a menu in the row of a table
  expect(guide('ubc-chat')).toMatch(/"study"[^.]*sources[^.]*beside/)
  expect(guide('ubc-prose')).toMatch(/`known`[^.]*`links`/)
  expect(guide('ubc-timer')).toContain('data-ubc-more')
  expect(guide('ubc-timer')).toContain('exception')
  expect(guide('ubc-question')).toMatch(/<select[^>]*>[\s\S]*unit|unit[\s\S]*`<select>`/i)
  expect(guide('chat-server')).toContain('docs/chat.md')
  const server = guide('question-server')
  for (const words of ['data-mark', 'data-answer', 'readNumber', 'docs/question-server.md']) expect(server).toContain(words)
  expect(server).toMatch(/never[^.]*right answer/i)
  expect(server.length).toBeLessThanOrEqual(1300)
})
```

- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Check each fact in the code.** Sources: `src/chat/` for the place of the sources in “study”, `src/markdown.ts` and `src/source.ts` for `known`, `src/timer/` for `exception` and `data-ubc-more`, `examples/menu/` for a table, and `examples/question/` for a unit that a person chooses. If a fact is not true, correct the test and the words, and say so in the report.
- [ ] **Step 4: Write the words.** In `question-server.md`, write what any server needs:
  - the names and values that the form sends, for each `kind`, and the two fields of a number with its unit
  - what the server checks again: the person, each field once, a value that the page offered, and not sent before
  - the right answers stay on the server until the person sent the answers
  - the HTML of the marks, as a `part` of an example
  - last: a whole example is in `docs/question-server.md`, and nobody needs it to use the element

  The test of task 1 forbids the word “quiz” in a guide. Write “questions” or “answers”. Raise an entry of `mostOf` only with its reason, and by at most 300.
- [ ] **Step 5: Add `guide/question-server.md` to the table of `SKILL.md`.** Run `npm run docs` and `tests/docs.spec.ts tests/guides.spec.ts` in Chromium. Expected: all pass.
- [ ] **Step 6: Commit:** `docs: the guides say what stopped an agent from outside`.

### Task 3: The look, in short files

**Files:**
- Modify: `scripts/docs/guides.ts`, `scripts/docs.ts`, `tests/guides.ts`, `CREATING.md`
- Create: `pages/guide/look.md`, and `pages/guide/look/<tag>.md` for recipes
- Test: `tests/docs.spec.ts`, `tests/guides.spec.ts`, `tests/creating.spec.ts`

**Interfaces:**
- Consumes: `moreOf` from task 1. It gets one more line, which names `guide/look/<tag>.md`.
- Produces: `ownValuesOf(element: ElementDoc, values: Value[], elements: ElementDoc[]): Entry[]`, which `look()` in `scripts/docs.ts` now uses too. It gives the entries of the layer `element` that are not of another element.
- Produces: `lookFileOf(element: ElementDoc, own: Entry[], recipe: string, uses: ReadonlyMap<string, number>): string`. `uses` says how often each value is set in the `.css` files of `examples/`, without `examples/look/`.
- Produces: `shortDefault(value: string): string`. A default of at most 60 characters stays. A longer one becomes ``from `--ubc-color-action` ``, with the first `--ubc-` name in it, or `a formula` when it has none.

- [ ] **Step 1: Write the failing tests.** In `tests/guides.spec.ts`:

```ts
test('a look file has the recipe, the values that apps set most first, short defaults and the parts', () => {
  const own = [
    { name: '--arts-pick-gap', default: '1rem', description: 'The space.' },
    { name: '--arts-pick-bar', default: `light-dark(${'x'.repeat(60)}, var(--ubc-color-action))`, description: 'The bar.' },
  ]
  const made = lookFileOf({ ...pick, cssParts: [{ name: 'row', description: 'A row.' }] }, own, 'A recipe.', new Map([['--arts-pick-bar', 3]]))
  expect(made).toMatch(/^# The look of arts-pick\n/)
  expect(made.indexOf('A recipe.')).toBeLessThan(made.indexOf('--arts-pick-bar'))
  expect(made.indexOf('--arts-pick-bar')).toBeLessThan(made.indexOf('--arts-pick-gap'))
  expect(made).toContain('from `--ubc-color-action`')
  expect(made).toContain('arts-pick::part(row)')
  // No value, no part and no recipe: it says so, and points to the look of the page.
  const empty = lookFileOf(pick, [], '', new Map())
  expect(empty).toContain('no values of its own')
  expect(empty).toContain('guide/look.md')
})
```

In `tests/docs.spec.ts`: for each element, `guide/look/<tag>.md` exists, has at most 3,500 characters, and names each own value and each part of the element. Each `--ubc-` name in it is in `namedValues()`. `guide/look.md` has at most 6,000 characters, names every base value, and contains `color-scheme`, `npx ubc-check-theme`, and `h1, h2, h3` with `font-family`. `find('guide/look/*')` has one file for each element, and no other.

- [ ] **Step 2: Run both files.** Expected: FAIL.
- [ ] **Step 3: Write the three functions.** The order is: more uses first, and then the order of the list. Build `guide/look/<tag>.md` for each element in `build()`. Its recipe is `pages/guide/look/<tag>.md` when that file is there, with its `part` marks filled as in the other guides.
- [ ] **Step 4: Write the recipes**, only from tested files: `ubc-chart` from `examples/chart/line-below.css`. Look in `examples/themes/` and `examples/app/` for `ubc-choice`, `ubc-table`, `ubc-app` and `ubc-stage`. Leave one out when no file shows it in a few lines.
- [ ] **Step 5: Write `pages/guide/look.md`.** Add the mark `<!-- values base -->` and `<!-- values shared <prefix> … -->` for guides, which write a Markdown table. Shared tables have only the name and what it sets. Use the prefixes `--ubc-heading`, `--ubc-subheading`, `--ubc-control`, `--ubc-button` and `--ubc-table`. Say what has no value of its own: the typeface of headings needs an ordinary rule. Say which rule wins: an ordinary one, because ours are in the layer `ubc`.
- [ ] **Step 6: Mend the checks.** Add `The look` to `patterns`, and let `fileOf` give `look.md` for it. Allow `check-theme` and `playwright` in `guide/look.md` only. `forAgents` also takes `guide/look/*.md`. Add a row for the look to the table of `SKILL.md`. In `CREATING.md`, add one line: the build makes the look file, and a recipe is `pages/guide/look/<tag>.md`. Shorten other words there when its limit of 15,200 needs it.
- [ ] **Step 7: Run** `npm run docs`, then `tests/docs.spec.ts tests/guides.spec.ts tests/creating.spec.ts` in Chromium. Expected: all pass.
- [ ] **Step 8: Commit:** `docs: one short file for the look of each element`.

### Task 4: Long code leaves the Markdown copies

**Files:**
- Modify: `scripts/docs.ts` (`codeFigure`, `codeOf`, `pair`, `part`, `put`), `scripts/docs/markdown.ts`
- Test: `tests/copies.spec.ts`

**Interfaces:**
- Produces: `markdownOf(html: string, long?: ReadonlyMap<string, { file: string; isPart: boolean }>): string`. The key is the text of the code. `file` is an address from `docs/`, such as `code/menu/table.html.txt`.
- Produces: `docs/code/<path>.txt`. `<path>` is the path after `examples/` or `content/examples/`.

The ending `.txt` is on purpose. A server then shows the file as text, and the tests that open each `.html` of `docs/` do not open it.

- [ ] **Step 1: Write the failing tests** in `tests/copies.spec.ts`.

```ts
test('long code is a link to its whole file, and short code stays', () => {
  const long = 'x\n'.repeat(1100).trimEnd()
  const page = (code: string) =>
    `<figure class="code">\n<figcaption><span>app.js</span></figcaption>\n<pre><code id="code-1">${code}</code></pre>\n</figure>`
  const files = (isPart: boolean) => new Map([[long, { file: 'code/menu/app.js.txt', isPart }]])
  expect(markdownOf(page(long), files(false))).toBe('[app.js](code/menu/app.js.txt): the whole file, 2,199 characters.\n')
  expect(markdownOf(page(long), files(true))).toBe('[app.js](code/menu/app.js.txt): the part that this page shows is in this file.\n')
  expect(markdownOf(page('go()'), files(false))).toContain('```js\ngo()\n```')
})
```

In “each page has a copy with the same headings, the same code and the same words”: code of at most 2,000 characters stays as today. For longer code, the copy has a link to a file in `docs/code/`, and that file contains the code. Compare each line without the spaces at its start, because a part has them taken off. Also check that no fence in a copy has more than 2,000 characters. Each file in `docs/code/` has a link from a copy, and is the same as its source, byte for byte.

- [ ] **Step 2: Run the file in Chromium.** Expected: FAIL.
- [ ] **Step 3: Write it.** `codeFigure` and the mark `part` put each text of more than 2,000 characters into the map, with the path of its source. `put` gives the map to `markdownOf`. `build()` writes one file for each path in the map. The HTML does not change: `git diff --stat -- 'docs/*.html'` shows nothing after `npm run docs`.
- [ ] **Step 4: Run** `tests/copies.spec.ts tests/docs.spec.ts tests/site.spec.ts` in Chromium. Expected: all pass.
- [ ] **Step 5: Measure the package** with `npm pack --dry-run --json --ignore-scripts`, before and after. Put both sizes in the report.
- [ ] **Step 6: Commit:** `docs: long code is a file of its own beside the Markdown copies`.

### Task 5: `README.md` and `llms.txt`

**Files:**
- Modify: `README.md`, `scripts/docs.ts` (`llmsOf`), `scripts/site.ts`
- Test: `tests/copies.spec.ts`, `tests/site.spec.ts`, `tests/docs.spec.ts`

**Interfaces:**
- Produces: `llmsAtRoot(text: string): string` in `scripts/site.ts`. It turns `](../guide/x.md)` into `](guide/x.md)`, and `](x.md)` into `](docs/x.md)`.

- [ ] **Step 1: Write the failing tests.**
  - `tests/copies.spec.ts`: the first heading of `docs/llms.txt` is `For an agent that builds an app`. It names `../SKILL.md`, `../guide/look.md` and each pattern of `guide/`. Each element has one line, such as: ``- [File upload, ubc-upload](../guide/ubc-upload.md): Takes files from people, also from a phone with a bad connection. More: [overview](ubc-upload.md), [build](ubc-upload-build.md), [reference](ubc-upload-reference.md).`` Each copy is still named once in the whole file.
  - `tests/site.spec.ts`: the site has `llms.txt` at its root, each link in it leads to a file of the site, and the list of the top folder has `llms.txt`.
  - `tests/docs.spec.ts`: `README.md` has at most 4,000 characters, has no table of elements, and has a link to `docs/index.html`, `SKILL.md` and `guide/`.
- [ ] **Step 2: Run the three files in Chromium.** Expected: FAIL.
- [ ] **Step 3: Write it.** In `README.md`, one sentence with a link takes the place of the two tables. Keep the install steps, the example, the part on accessibility and “Not an official site”. An agent should see in the first ten lines that `SKILL.md` is its file.
- [ ] **Step 4: Run** `npm run docs`, and the three files again. Expected: all pass.
- [ ] **Step 5: Commit:** `docs: README and llms.txt lead to the guides first`.

### Task 6: The trials

**Files:**
- Create, not in git: `.superpowers/tools/outsider/run.sh`, `sum.mjs`, `prompts/tutor.txt`, `prompts/dashboard.txt`, `prompts/quiz.txt`, `check.mjs`
- Create: nothing in the repository. The report is `.superpowers/reports/docs-by-need.md`.

**The method is the same as on 2027-01-01.** Each trial has a new empty folder outside the repository, with `npm init -y` and the package. The command is `claude -p "<prompt>" --model sonnet --setting-sources project --permission-mode acceptEdits --output-format stream-json --verbose < /dev/null`. It allows only Read, Write, Edit, Glob, Grep, and the Bash commands `ls`, `cat`, `head`, `grep`, `sed -n`, `wc` and `find`. The number is the characters of all tool results.

**The prompts.** Each ends with the same words as on 2027-01-01: write the files only, do not install or run, no web, and a short report of what was hard to find, what was a guess, and which files were not useful.
- `tutor`: the same words as on 2027-01-01.
- `dashboard`: an Express app. An instructor dashboard with poll results as bars that update, a line plot of weekly attendance, and a searchable table of students. Brand colour `#0f5c4d`, square corners everywhere, thin bars below the words, tighter table rows, and a serif heading font.
- `quiz`: an Express app. A student page with one put-in-order question, one numeric question with a unit, a 10 minute timer, and a photo upload of their working. The server marks the answers and shows them marked. A projector page shows how many people have answered.

- [ ] **Step 1: Run 0.7.1 from npm:** `tutor` once, `dashboard` twice, `quiz` twice. Run at most three at a time. This step needs nothing from tasks 1 to 5, so start it first and let it run beside them.
- [ ] **Step 2: Run the branch** with the file that `npm pack` makes: each task twice.
- [ ] **Step 3: Check that each of the 11 apps, and the tutor app of 2027-01-01, works,** with `check.mjs` and Playwright in Chromium:
  - tutor: send a question, and the reply arrives with its sources. Open the menu of a row.
  - dashboard: bars, line and table show. The bars change, and the Pause button stops them. The corners and the heading font are as asked.
  - quiz: answer both questions, upload a small photo, send, and see the marks. The HTML before sending has no right answer. The projector count goes up by one.
  - No error in the console.
- [ ] **Step 4: Write the report:** a table of each run with its characters, its cost, what worked, and each long file that it opened. Say which agents opened `docs/question-server.md`, and why.
- [ ] **Step 5: One round of mends**, for what stopped an agent. Write a failing test for each. Then run again only the tasks that the mends touch, once each. When a number is over 40,000, say so. Do not cut a rule to reach it.
- [ ] **Step 6: Commit the mends:** `docs: mends after agents from outside tried the guides`.

### Task 7: The end of the branch

- [ ] **Step 1:** Add the change to `CHANGELOG.md` in the form that it has, without a new version: Rich chooses the number. If the test “the page Changes is CHANGELOG.md” needs a version for each part, put the words in the report instead.
- [ ] **Step 2:** Run `npm run check`. Expected: no error.
- [ ] **Step 3:** Run `npm run test:changed`, and then `docs`, `copies`, `guides`, `site`, `creating` and `workbench` in Firefox and WebKit. Run parts that do not depend on each other at the same time, through `turn.sh`. Expected: 0 failed.
- [ ] **Step 4:** One fresh reviewer reads the whole branch, with the design, this plan and the Review Focus. It also compares the facts that left a guide with where they are now. Mend what it finds, once.
- [ ] **Step 5:** Tell Rich: the numbers before and after, the size of the package, what is still hard, and that merge and release wait for a decision.

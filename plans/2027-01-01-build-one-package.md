# One package: the build plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. The tasks go one after the other, because each needs the one before. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `ubc-formula`, `ubc-molecule` and `ubc-diagram` are extras of `ubc-web-components` like every other, with the same docs.

**Architecture:** The three elements move to `src/elements/`, and what draws to `src/content/`. So the manifest, types, guides, look files and accessibility page find them as they find each other extra. Their own build stays in `content/scripts/`, because it makes files with a hash in the name. It writes `dist/content/` for the browser, and `dist/content-server/` for a server. A page keeps one line for the stylesheet.

**Tech Stack:** TypeScript on Node 24, esbuild, Playwright. Temml, OpenChemLib and Mermaid, built into our files as today.

**Spec:** `plans/2027-01-01-design-one-package.md` (approved 2027-01-01)

## Before you start
- The worktree is `.superpowers/worktrees/one-package`, branch `one-package`, from `next`. Its tools are installed.
- Commit the design and this plan first.
- Keep the old result for the comparison: install `ubc-web-components@0.7.2` and `ubc-web-components-content@0.1.1` in a folder in the scratch folder.

## Global Constraints
- No change of a drawing, a setting, an event or a look. In the moved sources, change only what this plan names.
- **Move the words of the docs, and invent no fact.** A fact that leaves a page is somewhere in the new pages. Say in the report which ones are only in a table now.
- An overview has at most 500 words, and a part under a heading at most 400. The eight headings are those of `scripts/docs/parts.ts`.
- The addresses stay: `/ui/content/content.css` and `/ui/content/content.js`.
- A page without the three tags asks for no file of `content/`. `ubc.js` grows by less than 200 bytes, compressed.
- `import 'ubc-web-components'` loads no file of `content-server/` or `content/`.
- `THIRD_PARTY_NOTICES.txt` and `stix-two-math-OFL.txt` are in `dist/content/`.
- `ubc-web-components-content` is named only in `CHANGELOG.md`, `plans/`, and the test that forbids it.
- No dependency at run time, and no request to another site. Our audience uses Node servers.
- Write the test first, and see it fail. Words follow `STANDARDS.md`. Never edit `docs/` or `guide/` by hand.
- Run browser tests through `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh`. Never `git add -A`. No push, no merge, no release, no version number: Rich decides.

## Review Focus
1. A page has `ubc.js?v=2` and an old line for `content.js` with no query. Two copies of the script run. No error, and each drawing comes once. Task 3 tests it.
2. An app puts our rules into a stylesheet of its own, so no `<link>` names `content.css`. No warning, and no second stylesheet. Task 3 tests it.
3. `content.css` is slow, and the script is there first. No false warning. Task 3 tests it.
4. A tutor answers with maths in `ubc-chat` or `ubc-prose`, and the page had none before. The script comes then. Task 3 tests it.
5. An app copied `dist/*.js` and not the folders in it. The console says what to serve, and the source stays readable. Task 3 tests it.

## The files

| File | Change |
|---|---|
| `src/elements/formula.ts`, `molecule.ts`, `diagram.ts` | The three classes, from `content/src/elements.ts` |
| `src/content/` | All other files of `content/src/`. `src/content/content.ts` defines the three elements |
| `src/content/drawings/stylesheet.ts` (new) | Adds the stylesheet when it is missing, and warns once |
| `src/extras.ts` | The three tags, with `'content/content'` |
| `src/types.ts`, `src/theme/values.txt` | The three classes, and their named values |
| `content/scripts/build.ts` | `--package <folder>`: writes the two folders into `dist/` |
| `scripts/build.ts` | Runs that build, and leaves its folders alone |
| `package.json` | `exports["./content"]` |
| `scripts/docs.ts`, `scripts/site.ts` | No `docs/content/`, no `ofContent` menu group, and the old addresses |
| `pages/ubc-formula.html`, `ubc-molecule.html`, `ubc-diagram.html` | In place of `formula.html`, `molecule.html`, `diagrams.html` |
| `pages/guide/ubc-formula.md`, `ubc-molecule.md`, `ubc-diagram.md`, `content-server.md` (new) | The guides. The build makes the look files |
| `content/package.json`, `content/README.md`, `content/src/` | Removed |

---

### Task 1: Move the sources

**Files:** all of `content/src/` to `src/content/`, and every import of it in `content/tests/`, `content/scripts/`, `content/review/`, `content/BUILDING.md`, `content/tsconfig*.json`, `tsconfig.src.json`, `scripts/tests/`, `tools/lint/`

In this task nothing works in another way. `src/content/elements.ts` still has the three classes: they move in task 4, because an element in `src/elements/` must have its pages.

- [ ] **Step 1: Keep the old result.** Run `node content/scripts/build.ts --out <scratch>/before`.
- [ ] **Step 2: Move** with `git mv content/src src/content`, and correct the imports. Keep the types of Temml, OpenChemLib and Mermaid out of `dist/`: `tsconfig.src.json` leaves out `src/content/`, and tsc then writes only what an element imports.
- [ ] **Step 3: Compare.** Build again into `<scratch>/after`. Expected: `diff -r` shows no difference in `content/`. A hash that changes means that the code changed.
- [ ] **Step 4: Run** `npx tsc`, `npx tsc -p content`, `npm run lint`, `npx playwright test -c content --project=chromium` and `tests/changed.spec.ts`. Expected: 0 failed.
- [ ] **Step 5: Commit** only this move: `refactor: the sources of maths, molecules and diagrams are in src/content/`.

### Task 2: One package with both folders

**Files:** `content/scripts/build.ts`, `src/content/index.ts`, `scripts/build.ts`, `package.json`, `tests/docs.spec.ts` (the test of `dist/`), new `tests/content.spec.ts`; removed `content/package.json`

**Interfaces:**
- Produces: `node content/scripts/build.ts --package dist`. It writes `dist/content/` and `dist/content-server/`, and removes old files only in these two. `--out` and `--renderers` stay as they are, for the tests.
- Produces: `import { drawIn, formula, molecule, diagram, draw } from 'ubc-web-components/content'`.
- `src/content/index.ts` has `declare const CONTENT: string`, the way from the server file to the folder: `'content'` with `--out`, and `'../content'` with `--package`.

- [ ] **Step 1: Write the failing test** `tests/content.spec.ts`, in Chromium only.

```ts
test('the package has maths, molecules and diagrams, for a page and for a server, with their licences', () => {
  for (const file of ['content.js', 'content.css', 'THIRD_PARTY_NOTICES.txt', 'stix-two-math-OFL.txt'])
    expect(existsSync(join(root, 'dist/content', file)), file).toBe(true)
  const out = run(`import * as content from 'ubc-web-components/content'
    const all = [await content.formula('x^2'), await content.molecule('CCO', { name: 'Ethanol' }), await content.diagram('flowchart TD\\n  A --> B', { name: 'One step' })]
    console.log(Object.keys(content).sort().join(), all.every((html) => /<math|<svg/.test(html)))`)
  expect(out).toBe('diagram,draw,drawIn,formula,molecule true')
})
test('a server that does not import them loads none of their files', () => {
  // module.registerHooks lists each file that Node loads.
  expect(run(`import { registerHooks } from 'node:module'
    const seen = []
    registerHooks({ load: (url, context, next) => { seen.push(url); return next(url, context) } })
    await import('ubc-web-components')
    console.log(seen.filter((url) => /content/.test(url)).length)`)).toBe('0')
})
```

`run` writes the text into a file of a fresh folder whose `node_modules/ubc-web-components` is a link to the root, and gives what `node` prints.

- [ ] **Step 2: Run it.** `npx playwright test tests/content.spec.ts --project=chromium`. Expected: FAIL, no `dist/content`.
- [ ] **Step 3: Write it.** `scripts/build.ts` runs the build of `content/` after its own files are in place, and its last loop skips `content/` and `content-server/`. In `package.json`: `"./content": { "types": "./dist/content-server/index.d.ts", "default": "./dist/content-server/index.js" }`. Remove `content/package.json`. Its libraries are in the `devDependencies` of the root already: check each version first.
- [ ] **Step 4: Mend the test “dist/ has the core and each extra”.** It lists the two folders apart, and checks no size in them.
- [ ] **Step 5: Run** `tests/content.spec.ts tests/docs.spec.ts -g "the files|package|server"` and `npx playwright test -c content tests/notices.spec.ts tests/draw.spec.ts --project=chromium`. Expected: all pass.
- [ ] **Step 6: Commit:** `feat: maths, molecules and diagrams are in the package`.

### Task 3: `ubc.js` loads them

**Files:** `src/extras.ts`, `src/index.ts`, `src/content/drawings/stylesheet.ts`, `src/content/drawings/base.ts`, `src/content/page-styles.ts`, `tests/content.spec.ts`, `content/examples/*/arrives.js`

**Interfaces:**
- Produces: `export const drawings: Record<string, string>` in `src/extras.ts`, with the three tags and `'content/content'`. `src/index.ts` calls `loadExtras({ ...extras, ...drawings })`. Task 4 moves the three lines into `extras`, and `drawings` goes away.
- Produces: `needStylesheet(element: Element): void` in `stylesheet.ts`. `UbcDrawing` calls it in `connectedCallback`. `content.css` sets `--_ubc-content: 1` on `:root`. When the page does not have that value, the function adds one `<link>` to `new URL('content.css', import.meta.url)`, and warns once for each document.

- [ ] **Step 1: Write the failing tests** in `tests/content.spec.ts`, in all three browsers, under the policy `default-src 'self'`. Each one serves `dist/` at `/ui`, and records the requests and the console.

| Test | What it expects |
|---|---|
| a page without the tags asks for no file of content/ | no request with `/content/` |
| a formula, a molecule and a diagram in the page are drawn, with only the stylesheet and ubc.js | `ubc-drawn` with `ok` for each, and nothing in the console |
| a source that a script sets before the element is ready is drawn | the same |
| maths in an answer that arrives in ubc-prose is drawn | one `math` in the page, and one request for `content.js` |
| the old line for content.js, with ubc.js?v=2, does no harm | three drawings, no error |
| without the stylesheet, the script adds it once and says what to write | one `link[href$="content/content.css"]`, and one warning with `<link rel="stylesheet" href="/ui/content/content.css">` |
| the rules in a stylesheet of the app count | no link is added, and no warning |
| a stylesheet that comes one second late gives no warning | no warning |
| without the folder content/, the source stays and the console says what to serve | the text is there, and a warning with “Serve the whole folder” |

- [ ] **Step 2: Run them in the three browsers.** Expected: each fails but the first.
- [ ] **Step 3: Write it.** A page whose stylesheet still loads counts as having it: look for a `link` whose address ends in `content/content.css` before you look at the value. Only an element in the document counts, and not one in the shadow root of an app.
- [ ] **Step 4: In the two `arrives.js`,** remove the line that waits for `whenDefined`.
- [ ] **Step 5: Measure `ubc.js`** with gzip, before and after. Expected: less than 200 bytes more.
- [ ] **Step 6: Run** `tests/content.spec.ts tests/extras.spec.ts` in three browsers. Expected: all pass.
- [ ] **Step 7: Commit:** `feat: ubc.js loads maths, molecules and diagrams when a page has them`.

### Task 4: Elements like every other, with three pages each

**Files:** `src/elements/formula.ts`, `molecule.ts`, `diagram.ts`, `src/content/content.ts`, `src/extras.ts`, `src/types.ts`, `src/theme/values.txt`, `scripts/build.ts`, `scripts/manifest.ts`, `scripts/docs.ts`, `scripts/check-theme.ts` if its test asks for it, the three pages, the four guides, `SKILL.md`, `tests/guides.ts`, `tests/docs.spec.ts`, `tests/workbench.spec.ts`

**Interfaces:**
- Produces: the three tags in `extras` with `'content/content'`. `scripts/build.ts` leaves that name to the build of `content/`.
- `valuesOf` in `scripts/manifest.ts` also reads the files that `src/content/<name>.ts` imports, because the renderer has the rules, and the element does not import it.
- Produces: `oldPages` in `scripts/docs.ts`: `{ 'formula.html': 'ubc-formula', 'molecule.html': 'ubc-molecule', 'diagrams.html': 'ubc-diagram' }`. The build writes a small page at each old address. It has `moved.js` with the place of each old id, a `meta` refresh to the overview, and a link for a browser that does not go. It is in no menu, and has no Markdown copy.
- Produces: the title `Content server` in `patterns` of `tests/guides.ts`, at most 1,300 characters. Each of the three guides has at most 1,300 too, with its reason in `mostOf`.

- [ ] **Step 1: Keep the old words.** Copy the three old pages, and a list of each `id` in `docs/formula.html`, `docs/molecule.html` and `docs/diagrams.html`, into the scratch folder. The list goes into the test of step 2.
- [ ] **Step 2: Write the failing tests.**
  - `tests/workbench.spec.ts`: each old address with each old id ends at a page of the new element that has this id. Without an id, it ends at the overview. Without a script, a link is there.
  - `tests/docs.spec.ts`: each of the three guides has the line `<link rel="stylesheet" href="/ui/content/content.css">`. `guide/content-server.md` names `drawIn`, `formula`, `molecule` and `diagram`, and says `await`. `SKILL.md` names the three tags and the stylesheet line, and has at most 5,700 characters.
  - The checks that are there do the rest when the three are in `extras`: the reference, the values, the eight headings, the limits of words, the look files and the types.
- [ ] **Step 3: Run them.** Expected: FAIL.
- [ ] **Step 4: Move the classes,** and the lines of `drawings` into `extras`. Add the types. Add each `--ubc-formula-`, `--ubc-molecule-` and `--ubc-diagram-` value to layer 3 of `values.txt`, with the words of the old tables. When the default is that of a look, say so in the description, and give the value of the look without a name.
- [ ] **Step 5: Write the three pages.** `.superpowers/sessions/docs-elements.md` has the rules, and `pages/ubc-upload.html` is the example. Copy the shape, not the words. Where the parts go:

| Part of the old page | New place |
|---|---|
| When not to use it | Overview, “Use something else when” |
| Install and serve, and where it is drawn | “What your server does”. The stylesheet line is also in “The smallest example” |
| The looks, a projector page, wide maths | “Layouts” |
| Settings, numbers and links, marks, chemistry, what to write in Mermaid | “Data and events”, as `h3` parts |
| Keep an answer secret, molecules in a question | “What your server does”, as `h3` parts |
| Wrong LaTeX, wrong SMILES, a mistake in the text | “When things go wrong” |
| For people who cannot see it | “Keyboard and screen reader” |
| Limits, and what is not tested | “Limits” |
| The tables of the reference | The build makes them |

- [ ] **Step 6: Compare the words.** Run `.superpowers/tools/docs-compare.mjs` for each of the three against its old page. Each line that it prints is a change on purpose. Put the list in the report.
- [ ] **Step 7: Write the guides.** Check each fact in `src/content/`. They say: the page needs the stylesheet, also when a server draws; a source in HTML needs `&lt;`; each molecule and diagram needs a `name`; do not wait for `whenDefined` before the first one is in the page; `describe` must not hold the answer of a question.
- [ ] **Step 8: Run** `npm run docs`, and `tests/docs.spec.ts tests/guides.spec.ts tests/copies.spec.ts tests/workbench.spec.ts tests/reference.spec.ts tests/accessibility.spec.ts tests/creating.spec.ts tests/content.spec.ts` in Chromium. Expected: all pass.
- [ ] **Step 9: Commit:** `feat: maths, molecules and diagrams are elements like every other`.

**With subagents, this task is four:**
1. **4a:** steps 1 to 4, the three guides and `content-server.md`, and a first version of each page that is only long enough for the build. Commit.
2. **4b, 4c, 4d:** one agent for each element writes its page (step 5), compares the words (step 6) and corrects its guide. It changes only `pages/ubc-<name>.html` and `pages/guide/ubc-<name>.md`. They go one after the other, or at the same time each in a worktree of its own. Two agents in one worktree overwrite the files of `npm run docs`.

Steps 8 and 9 are for the whole task, after 4d.

### Task 5: The examples, the public site and the other words

**Files:** `content/examples/**`, `content/scripts/examples.ts`, `content/tests/*examples.spec.ts`, `scripts/docs.ts`, `scripts/site.ts`, `tests/site.spec.ts`, `tests/docs.spec.ts`, `README.md`, `pages/index.html`, `pages/safe-text.html`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, `CREATING.md`, `SECURITY.md`, `content/BUILDING.md`, `.github/workflows/*.yml` (names only); removed `content/README.md`

- [ ] **Step 1: Write the failing tests.**
  - No example and no page has a line for `content.js`. The three `server.js` import from `ubc-web-components/content`, and serve one folder.
  - `docs/content/` is not there. The public site has `dist/content/`, and no `dist/content-server/`.
  - No file of `git ls-files` names `ubc-web-components-content`, but for `CHANGELOG.md`, `plans/` and the test itself.
  - `README.md` names Temml, OpenChemLib, Mermaid and `THIRD_PARTY_NOTICES.txt`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Change the examples** in `content/examples/*/source/`, and the files that `scripts/examples.ts` does not make. Then run `node content/scripts/examples.ts`.
- [ ] **Step 4: Change `scripts/docs.ts`.** A page of `docs/examples/` names `../../../dist/content/content.css`. `ubc.js` loads the script there now, so the line that adds `tabindex` to `ubc-scroll` goes away, and so does the note about `content.js`. The group “Second package” goes away. `scripts/site.ts` copies `dist/content/`.
- [ ] **Step 5: Change the other words.** The accessibility page has its three lines from the list of elements. Write no result there: the release does it, after the whole suite passed.
- [ ] **Step 6: Run** `npm run docs`, then `tests/docs.spec.ts tests/copies.spec.ts tests/site.spec.ts tests/creating.spec.ts`, and the example specs of `content/`, in Chromium. Expected: all pass.
- [ ] **Step 7: Commit:** `docs: one package in every example and every page`.

### Task 6: Compare, try and finish

- [ ] **Step 1: Compare with 0.7.2.** A script in `.superpowers/tools/` serves each of the 54 pages two times: with the two packages from npm and their own lines, and with this branch. The pictures must be equal in Chromium, Firefox and WebKit. Run parts at the same time, at most three browsers. For a page that differs, find the cause. Only the two `arrives` pages have another script.
- [ ] **Step 2: Try the package.** `npm pack`, install it in an empty folder, draw one of each kind on a server and in a browser. Put the size of the download and on the disk in the report.
- [ ] **Step 3: Two fresh agents,** with `.superpowers/tools/outsider/run.sh`. The task: “Build an Express app with the UBC web components: a chemistry quiz page with an equation in the question and molecules in the choices, a flowchart of the lab procedure, and a tutor page whose streamed answers contain maths.” Check both apps in Chromium. Mend a guide that misled one, with a failing test first.
- [ ] **Step 4: Run** `npm run check`, all of Chromium with `npm run test:changed`, the docs specs, `tests/workbench.spec.ts` and `tests/content.spec.ts` in Firefox and WebKit, and `content/` in three browsers. Expected: 0 failed. Run a test that fails under load again alone, here and on `next`.
- [ ] **Step 5: One fresh reviewer** reads the whole branch, with the design, this plan and the Review Focus. It also compares the facts of the three old pages with the nine new ones. Mend what it finds, once.
- [ ] **Step 6: The report,** `.superpowers/reports/one-package.md`: the comparison, the sizes, the trials, the words for the changelog with the three steps for an app, and the command for the old package: `npm deprecate ubc-web-components-content "Now in ubc-web-components 0.8.0"`. Rich runs it after the release.

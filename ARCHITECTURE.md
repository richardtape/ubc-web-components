# How the parts fit together

This text is for a person or an agent who changes the code. It says what each part does, and which part uses which. [CONTRIBUTING.md](CONTRIBUTING.md) has the steps of a change, and [STANDARDS.md](STANDARDS.md) the rules of the code.

```
src/base.ts              what every element shares
src/elements/<name>.ts   one element
src/index.ts             the core: the build makes dist/ubc.js from it
src/extras.ts            the list of the extras, and what loads them
src/<name>.ts            the script of one extra: dist/<name>.js
src/theme/               the look: a file for each element and each part of HTML
src/theme/values.txt     the list of the named values: dist/theme-values.txt
src/node.ts              what a server imports: dist/node.js
src/types.ts             the types that an app imports: dist/types.d.ts
src/content/             how maths, molecules and diagrams are drawn: dist/content/ and dist/content-server/
content/                 their build, tests, examples, fonts and licences
scripts/build.ts         builds dist/
scripts/theme.ts         the order of src/theme/, and what joins it: dist/theme.css
scripts/docs.ts          builds docs/, the two guides and custom-elements.json
tests/                   the tests, and scripts/tests/ for the short run
tools/lint/              the tools that check the format and the rules
```

## The base
Each element is a class that extends `UbcElement` in `src/base.ts`. The base does what all elements need:

- **One shadow root, one stylesheet.** The constructor opens a shadow root. It gives the root the styles of the class, from `static styles`. All elements of one class share one sheet.
- **One list of settings.** `static observedAttributes` names the attributes of an element. A change to one draws the element again. Any other attribute gives a warning with the nearest name.
- **Attributes are properties too.** `define` makes a property for each attribute, because a script and a framework set properties.
- **One drawing for many changes.** An element calls `changed`, and the base calls `render` once, in the next frame.
- **Parts that stay.** An element makes its parts once, in the constructor. `render` only changes them, so the focus and the selection stay. `drawEach` does the same for a list.
- **Events and warnings.** `send` sends an event that the page can hear and cancel. `warn` tells the developer about a mistake in the console, once.

An element never throws for a wrong value of the app. It warns, and keeps the last good data.

## The core and the extras
`src/index.ts` is the script of a page. The build makes `ubc.js` from it. It defines the five elements that most pages use: `ubc-app`, `ubc-stage`, `ubc-table`, `ubc-choice` and `ubc-writing`. Then it calls `loadExtras`.

An extra is an element that not every page needs, such as `ubc-chart` or `ubc-timer`. Each extra has a script of its own.

- `src/extras.ts` holds the list: a tag, and the name of its script. Two tags can have one script.
- `loadExtras` looks for those tags in the page. It also watches for a tag that a script adds later.
- When it finds one, it imports the script from the folder of `ubc.js`. A page asks for each script once.
- Until the script comes, the content of the element shows. Its file in `src/theme/` gives it a look for that time.
- When a script does not load, the core warns. It tries again when the browser is online again.

Each script holds all that it needs, also its own copy of the base. So an old copy in a browser never asks for a file that is gone. It also means that two scripts share no memory. What they must share is in the page, or under a shared symbol, as `came` in `src/extras.ts`.

## The look
`dist/theme.css` is one stylesheet. It gives the look to ordinary HTML: headings, forms, buttons and tables. It also says how each element looks before its script comes, and without it.

The build makes it from the files in `src/theme/`. There is one for each element, one for each pattern such as `steps.css`, and some for ordinary HTML.

- `themeFiles` in `scripts/theme.ts` has each file, and the elements that it is for. A file without an element is for each page.
- The order of that list is the order of the rules. Of two rules that are as strong as each other, the later one wins.
- Each file has one `@layer ubc` around its rules. The build stops when a rule is outside it, or when a file is not in the list.
- A rule that names two elements is in the file of the one that causes the change. A timer on a stage is in `timer.css`.
- A new extra has only its early rules here: what a page needs before the script, without it, and on paper. Its script brings the others, with `addSheet` in `src/sheet.ts`.

- Each rule is in the layer `ubc`. So an ordinary rule of an app always wins.
- The styles inside an element are not in `src/theme/`. They are in `static styles` of its class, because a stylesheet of the page cannot reach into a shadow root.
- Named values cross that wall. So an app changes the look with them, and never with the inside of an element.

The named values have three layers:

| Layer | What it holds | Example |
|---|---|---|
| 1. Base values | The file declares them in `:root`. A change to one goes to everything that uses it | `--ubc-color-brand`, `--ubc-radius` |
| 2. Values for a shared part | A heading, a control, a table | `--ubc-control-height` |
| 3. Values for one element | Only that element reads them | `--ubc-chart-bar` |

The file does not declare the values of layers 2 and 3. A rule reads each one with a fallback to a layer below. So an app sets one of them to change only that part. `src/theme/values.txt` lists each value, with its fallback. The docs build makes the reference from that list, and an app gets it as `dist/theme-values.txt`.

The colours follow one value, `--ubc-color-brand`. `scripts/check-theme.ts` checks the colours of the stylesheet of an app. The package gives it to an app as the command `ubc-check-theme`.

## The file for a server
`src/node.ts` is what a server imports from the package. The build makes `dist/node.js` from it, as one file that a person can read. It gives `assetsDir`, the folder to serve. It also gives functions that need no browser, such as `markdownToHtml`, `joinCode` and `readNumber`. `src/types.ts` gives the types of the elements to an app that uses TypeScript.

## Maths, molecules and diagrams
`ubc-formula`, `ubc-molecule` and `ubc-diagram` are extras with one script, `content/content.js`. They are in `src/elements/`, and they extend the same `UbcElement`. What draws them is in `src/content/`.

That code uses other projects: Temml, OpenChemLib and Mermaid. The build puts their code into files of ours. So an app installs no other package, and there is no dependency at run time. A page without one of the three tags loads none of these files.

A server can draw them too. It imports the functions from `ubc-web-components/content`, which is `dist/content-server/`. An app that does not import them runs none of that code.

They have a build of their own, `content/scripts/build.ts`, and tests of their own, in `content/tests/`. Both use the settings of the core for TypeScript and for Playwright. [content/BUILDING.md](content/BUILDING.md) says how a source becomes a drawing.

## The build
`npm run build` runs `scripts/build.ts`. It makes `dist/`:

1. `tsc` writes the types of `src/`, with their doc comments, for an editor.
2. `tsc` also writes the script of the command `ubc-check-theme`.
3. esbuild makes `ubc.js` from `src/index.ts`, and one script for each name in `src/extras.ts`.
4. `scripts/styles.ts` makes the styles in those scripts small.
5. esbuild makes `node.js` for a server.
6. `scripts/theme.ts` joins the files of `src/theme/` into `theme.css`, and `scripts/styles.ts` takes out the comments that are only for us.
7. The list of named values becomes `theme-values.txt`.
8. `content/scripts/build.ts` makes `content/` for a page, and `content-server/` for a server.

The build works in a folder of its own. Then it moves each file into `dist/`, and removes the old ones. So a test or a server that reads `dist/` always finds each file.

## The docs build
`npm run docs` runs the build, then `scripts/docs.ts`. Five things go in:

- `pages/`: the words of each page, and the sources of the two guides.
- The doc comments in `src/`. `scripts/manifest.ts` reads them, and the list of named values.
- `examples/`: whole pages that use the elements. Those of maths, molecules and diagrams are in `content/examples/`.
- `accessibility/results.json`: each accessibility check of an element, with the version that was checked.
- `CHANGELOG.md`: the page “Changes” is this file.

Three things come out: `docs/`, `guide/` and `custom-elements.json`. Nobody edits them by hand, and each commit has them. So the reference cannot say something else than the code.

The files in `scripts/docs/` each do one job:

- `frame.ts` puts each page in the same frame: the list of all pages and the search at the side.
- `parts.ts` knows the three pages of an element: the overview, “Build with it” and the reference. A page in `pages/` gets them with the line `<!-- build -->`.
- `markdown.ts` makes a copy of each page as Markdown, for an agent. `docs/llms.txt` names the copies.
- `results.ts` reads the accessibility results. It makes a fingerprint of the code of each element, with no spaces and no comments.
- `checks.ts` shows the results on the pages.

A result keeps the fingerprint of the version that was checked. When a line of the element changes, the page shows that result as old. `npm run accessibility` adds a result, and lists what to check again.

## The tests
The tests are in `tests/`. Playwright runs them in three browsers: Chromium, Firefox and WebKit. `playwright.config.ts` has the settings.

- `tests/build.ts` builds `dist/` before a run. So no test reads an old build.
- `open` in `tests/open.ts` gives a page the files of the repository, with no server. `/ui` is `dist/`, as in an app.
- Each page comes under a strict policy: no inline script and no inline style.
- `checkExamples` in `tests/pages.ts` checks each example with axe, without the script, at 320 px, in light and dark.
- A test does what a person does. A test of a decision calls the function, with no page.
- `tests/docs.spec.ts` checks the docs, the size of each script, and the length of the sentences.

`scripts/tests/` is for the short run, `npm run test:changed`, and for two tools that compare styles:

- `scripts/tests/facts.ts` reads which files belong to each element, and what each file of tests names.
- `scripts/tests/choose.ts` decides which tests a change can touch. When it does not know, it chooses more.
- `scripts/tests/changed.ts` runs them in Chromium, and says what it left out.
- `scripts/tests/looks.ts` compares the look of all examples before and after a change of the styles.
- `scripts/tests/late-rules.ts` says which rules of an extra its script could bring.
- `scripts/tests/times.ts` writes the time of each test, and `scripts/tests/slow.ts` prints the slowest.

On GitHub, `.github/workflows/check.yml` runs for each pull request: `npm run check`, and all tests in Chromium. `.github/workflows/browsers.yml` runs all tests in three browsers. A person starts it before a release, and it runs each night when `next` changed. In both, the tests of `content/` are a job of their own.

The tests are not a claim. They test against WCAG 2.2 A and AA with axe and with their own measures. No person has tried the elements with a real screen reader yet.

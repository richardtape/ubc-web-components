# One package: the design

Status: Rich approved it on 2027-01-01, after a throwaway test. On the same day Rich added the three pages for each element: “Let's get everything the same.” Nothing here is built.

## Why
Maths, molecules and diagrams are in a second package, `ubc-web-components-content`. We chose that on 2026-12-22, to keep the core small. Since then, `ubc.js` loads the script of an extra only on a page that has its tag. So the second package now costs more than it saves: two installs, two routes, a script more, and two versions that must fit together. An agent finds half a sentence about it, and no guide.

**Goals**
- One install and one folder to serve. `ubc.js` loads the three elements as it loads each other extra.
- A page without them loads nothing more, and a server without them runs none of their code.
- Each of the three is like every other element: a file in `src/elements/`, a guide, a look file, a reference, three pages, types, and a line on the accessibility page.
- A page of today looks the same.

**Not in this work:** a change of a drawing, a new kind of diagram, or a new setting.

**It fails if** a page without maths becomes heavier, if a drawing changes, or if a screen reader text shows on a page.

## What we tested
Each of the 54 example pages of the second package, as pictures that must be equal. One picture had the lines that a page has today, and the other had the lines of the table. Both used a changed `ubc.js`, so the old script line beside it works too. The build must still compare with the real 0.7.2. The pages had the strict policy, `default-src 'self'`.

| The page has | Result |
|---|---|
| The stylesheet, and `ubc.js` loads the script | Equal in Chromium, Firefox and WebKit, but for two pages, see below |
| No stylesheet | Wrong for each drawing of a server. Also wrong for 10 of the pages that draw in the browser, such as a projector page |
| No stylesheet, and the script adds it | Equal at the end in Chromium and WebKit, but for the same two pages. **The page jumps while it loads**: 0.645 in place of 0.050 for molecules in choices, with each file 300 ms late. In Firefox this test did not finish, so we do not know |

**The two pages** wait for `customElements.whenDefined('ubc-formula')` before they add the first one. Nothing asks for the script then, so they wait for ever. Without that line it works: a source that a script sets before the element is ready is kept, in all three browsers and for all three kinds.

`content.css` has 15.5 KB, compressed, and `theme.css` has 23 KB.

## Approaches
| | What | For | Against |
|---|---|---|---|
| A | Leave two packages, and only mend the docs | No risk | Two installs, two routes and two versions stay |
| **B** | **One package. The page keeps one `<link>` to the stylesheet, and `ubc.js` does the rest** | Tested: nothing changes its look | One line to remember on a page with maths |
| C | One package, with its rules in `theme.css` | No line to remember | 15.5 KB more for each page of each app |
| D | One package, and only the script brings the stylesheet | No line to remember | The page jumps, and a page with no script is wrong |

Rich chose **B, with D as a net**. When the line is missing, the script adds the stylesheet and says so in the console. Then a person still sees the right page, after a jump.

## The parts

### 1. The package
- The files go into `dist/content/` of the main package. So `assetsDir` serves them, and **their addresses stay the same**: `/ui/content/content.css`.
- `src/extras.ts` gets the three tags, with the script `content/content`.
- The functions for a server are at `ubc-web-components/content`: `drawIn`, `formula`, `molecule`, `diagram` and `draw`. An app that does not import them runs none of their code. `contentDir` goes away, because nobody needs it.
- The sources move: the three elements to `src/elements/`, and the rest to `src/content/`. So the tools that read `src/` find them with no special case. The tests, the examples, the fonts, the licences and the build stay in `content/`. `content/package.json` and `content/README.md` go away.
- `THIRD_PARTY_NOTICES.txt` and the licence of the font stay beside the files. `README.md` says that the package carries code of Temml, OpenChemLib and Mermaid. It still needs no other package at run time.

### 2. The old package
`ubc-web-components-content` stays on npm at 0.1.1. Rich marks it as deprecated, with the words "Now in ubc-web-components 0.8.0". It gets no new version.

### 3. What an app changes
1. Remove the second package, its route and its script line. Keep the stylesheet line.
2. Import from `ubc-web-components/content`.
3. Do not wait for `whenDefined` before the first element is in the page.

An old script line does no harm: a browser loads the same address once.

### 4. The documentation
- `guide/ubc-formula.md`, `ubc-molecule.md` and `ubc-diagram.md`, each with its look file, and `guide/content-server.md` for the functions. `SKILL.md` names them like the others, with the stylesheet line.
- **Three pages for each element**, as Rich wants for each extra: `ubc-formula`, `ubc-molecule` and `ubc-diagram`, each with an overview, “Build with it” with the eight headings, and the reference that the build makes. The words move from the three long pages of today. No fact gets lost, and none is invented.
- The old addresses still work: `formula.html`, `molecule.html` and `diagrams.html`, also with a part such as `#chemistry`.
- The named values of the three go into the list of `theme-values.txt`, so `ubc-check-theme` knows them.
- The accessibility page gets a line for each, with “not yet” until the tests of the release passed.
- The changelog has the three steps above.

## Tests
- The 54 pages look the same as with 0.7.2, in three browsers. The test of today becomes a real one.
- A page without the three tags asks for no file of `content/`. `ubc.js` grows by less than 200 bytes.
- `import 'ubc-web-components'` loads no file of `content/`.
- A page without the stylesheet line ends right, and the console says what to write. Also in Firefox, which we do not know yet.
- A source that is set before the script came is drawn.
- The tests in `content/tests/` all stay, and pass.
- The package has the notices, and a fresh install draws one of each kind on a server and in a browser.
- Fresh agents build one app with maths and a molecule, as in the trials of 0.7.2.

## Risks
| Risk | What we do |
|---|---|
| The package grows from 6.8 to about 9.7 MB on a disk, and from 1.7 to about 3 MB to download | Say it in the changelog. Nothing more goes to a page |
| A security fix of Mermaid now needs a release of the whole package | It is a release with a new last number. Only the tests of `content/` must run for it |
| 85 files name the old package or its folder | A test looks for the old name, outside the changelog and `plans/` |
| `CONTRIBUTING.md` and CI treat `content/` as its own package | Keep the job of its own in CI, so its tests still run apart |

## The release
0.8.0, because it adds elements, and because an import changes for an app with the second package. Rich publishes, and marks the old package.

## Left to the builder
How the two builds fit together, the words of the guides, and the words of the message in the console.

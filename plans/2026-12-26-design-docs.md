# The documentation: the design for step 3

Status: Rich chose the look on 2026-12-26. This page waits for a yes. Nothing here is built. It starts when step 1 is done.

## Why
The documentation is for developers and for agents. Today it is right, and hard to use. The page of `ubc-upload` has 7,252 words on 33 screens, with no list of its contents. No page has a search. The state of accessibility is one page of words, with no version.

**Goals**
- A developer finds an element in seconds, and copies code that works.
- An agent gets the same facts as plain text.
- Anyone sees what was checked for accessibility, in which version, and what must be checked again.
- The same fact is written once.

**Not in this step:** a page for teachers, a new look of the elements, other languages, and code of the elements except their comments.

**It fails if** an old result looks current, a page and its text for agents say different things, or a person needs more clicks than now.

## Approaches
| | What | Why not, or why |
|---|---|---|
| A, Wide | One calm column | Further from one element to the next |
| **B, Workbench** | **The list and the search always at the side, the example beside its code** | **Rich chose it for each page** |
| C, Side by side | The example stays in view | Less room for code and tables |

The drawings: `.superpowers/ideas/docs-design/site/`, option B. Copy the look and the behaviour, not the code.

## The parts

### 1. The frame
- At the side: the search, *Start here*, *Accessibility*, the guides, and all elements in four groups: core, loaded when used, patterns, second package.
- The search takes the name, the tag and other words, such as "poll" or "homework". It works in the page, with no request. Without the script, the whole list shows.
- On a phone, the list folds, and the search opens it.
- It is made with our own elements and theme. Where `ubc-app` cannot do it, the docs have styles of their own. The element does not change for this.

### 2. Three pages for each element
| Page | What it has | Limit |
|---|---|---|
| **Overview** | One sentence, the results for accessibility, the example beside its code, when to use it, when not, what the app must provide | 500 words |
| **Build with it** | These headings, in this order: the smallest example, layouts, data and events, what your server does, when things go wrong, keyboard and screen reader, without the script, limits | A list of contents. No limit, but each heading has at most 400 words |
| **Reference** | Made from the code, as now | None |

- A heading that does not fit an element says so in one line. It is never left out in silence.
- The overview keeps the address of today, such as `ubc-upload.html`. An old link to a part leads to its new place.
- The reference also names the words that an app can change. A value that another element uses too no longer says "only this element".

### 3. The accessibility page
- One line for each element, and four checks: automated, expert with a keyboard, expert with a screen reader, phone.
- Four states: passed, changed since, known problem, not yet. Each has the version. A sign and a word say it too, not only the colour.
- **The results are in one file**, `accessibility/results.json`: element, check, version, date, who (a role, never a name), browser, screen reader, result, and the words about a problem.
- **"Changed since" is found by the build.** A result keeps a fingerprint of the code of the element, made without spaces and comments. So a new format does not make a result old, and a real change always does. A change of the shared code shows as one line above the table.
- `npm run accessibility` adds a result, and lists what must be checked again. The expert can report in any way. An agent or a person puts it in the file.
- The automated result is written only after the whole suite passed for that version.
- **It starts with what is true.** Nothing in the repository says that the expert checked an element, so those columns start with "not yet".
- What an app must do itself stays, on a guide page.

### 4. For agents
- `llms.txt` names each page with one line. Each page has a copy as Markdown beside it, made from the same source by `npm run docs`.
- `SKILL.md`, `GUIDE.md` and `EXTRAS.md` stay as they are. They are what an agent reads first.

### 5. The other documents
- `CHANGELOG.md`, from the notes of each release so far, and a page of it in the docs.
- `CONTRIBUTING.md`: how to change code that is there. `CREATING.md` stays for a new element.
- `ARCHITECTURE.md`, two pages: how the base, the extras, the build, the docs and the tests fit together.
- `SECURITY.md`: how to report a fault in private.
- What counts as a breaking change, and how long an old way stays.

### 6. The address
A GitHub workflow builds the docs and gives them to GitHub Pages. It is made and tried here, and **it goes live only when Rich says so**.

## Tests
- Each element has its three pages, the headings in their order, and no overview over 500 words.
- The Markdown copy has the same headings, code and facts as its page.
- Every link works, also the old ones to a part of a page.
- A changed line in an element makes its result old. A changed space does not.
- No page shows a result that is not in the file.
- What is tested today stays: axe, 320 px, large text, the strict policy, short sentences, real code.
- At the end, one developer and one fresh agent each build a page with only the docs. What stops them gets mended.

## Order, and what can run at the same time
1. The frame, the build of three pages, and `ubc-upload` as the first one. Rich looks at it.
2. Then at the same time: the other elements, in groups of four or five, one builder for each group; the accessibility page; the copies for agents; the other documents.
3. The guides, the address, the whole suite, and a fresh reader.

It can run beside the split of `ubc-upload`: that one changes code, and this one changes words. Both change `scripts/manifest.ts` as little as they can.

## Rich decides
- When the address goes live.
- Who gets a report about security, and at which address.
- Whether results that the expert has already can go in the file.

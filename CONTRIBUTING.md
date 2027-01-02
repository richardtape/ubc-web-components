# Change the code

This text is for a person or an agent who mends a fault or changes an element. It is about code that is there already.

- To make a new element, follow [CREATING.md](CREATING.md) and not this text.
- [STANDARDS.md](STANDARDS.md) holds the rules of the code. Your change follows them.
- [ARCHITECTURE.md](ARCHITECTURE.md) says how the parts fit together.
- To report a fault that can harm people or their data, follow [SECURITY.md](SECURITY.md). Do not open an issue for it.

## Before you start
Look in the [issues](https://github.com/richardtape/ubc-web-components/issues) for your fault or your idea.

- For a fault, open an issue when none is there. Say what you did, what you saw and what you expected.
- For a new setting or a new layout, ask in an issue first. We can say no, and then you did not work for nothing.
- A change that breaks an app needs a good reason. [CHANGELOG.md](CHANGELOG.md) says which changes those are.

## Get the code
You need git and Node 24. Make a fork of the repository on GitHub.

```sh
git clone <address of your fork> ubc-web-components
cd ubc-web-components
git remote add upstream https://github.com/richardtape/ubc-web-components.git
git fetch upstream next
git switch -c next upstream/next
git switch -c mend-chart
npm ci
npm ci --prefix tools/lint
npx playwright install chromium firefox webkit
npm run check
```

The branch `next` holds the work for the next release, and `main` holds the last release. So your branch starts from `next`. The last line must pass before you change a file.

## The commands
| Command | What it does |
|---|---|
| `npm ci` | Installs the tools |
| `npm ci --prefix tools/lint` | Installs the lint tools, which have a folder of their own |
| `npm run build` | Builds `dist/` |
| `npm run docs` | Builds `dist/`, `docs/`, `guide/` and `custom-elements.json` |
| `npx tsc` | Checks the types. It must print nothing |
| `npm run format` | Writes the format of the code |
| `npm run lint` | Checks the format and the rules |
| `npm run check` | Builds the docs, checks the types, also those of `content/`, and runs `npm run lint` |
| `npx playwright test tests/chart.spec.ts --project=chromium` | Runs one file of tests in one browser |
| `npm run test:changed` | Runs the tests that your changes since `next` can touch, in Chromium |
| `npm run test:slow` | Prints the slowest tests of the last run |
| `npm run accessibility` | Lists each accessibility check, and what to check again. With `add`, it adds a result |
| `npm run site` | Makes the folder `_site/` for GitHub Pages: `docs/`, and the files of `dist/` that a page loads |
| `npm test` | Runs all tests of the core in three browsers. It takes a long time |
| `npx playwright test -c content --project=chromium` | Runs the tests of maths, molecules and diagrams, in `content/`, in one browser |

## Which files you write
A person writes these. Change them:

- `src/`: the elements, the stylesheet in `src/theme/`, and the file for a server.
- `pages/`: the words of each page of the docs, and of the two guides.
- `examples/`: whole pages that use the elements. The docs show them, and the tests open them.
- `tests/`: the tests.
- `scripts/`: the build, the docs build, and the short run of the tests.
- `content/`: the build, the tests and the examples of maths, molecules and diagrams. [content/BUILDING.md](content/BUILDING.md) says how they work.

The build makes these. Never edit them by hand:

- `dist/`: the files that an app serves. Git ignores this folder.
- `docs/`, `guide/` and `custom-elements.json`: `npm run docs` makes them. Commit them with your change.

A change to the code of an element makes its accessibility checks old. The page “Accessibility” in `docs/` then says “Changed since”. That is right, so leave it. Add a result only for a check that you did yourself.

When you change `src/`, `pages/` or `examples/`, run `npm run docs`. The check of a pull request fails when the built files are not in the commit.

## Make the change
1. Find the tests of the element: `tests/<name>.spec.ts`, and its other files with that name at the start.
2. Write a test for your change first. A test of a mended fault fails without the mend.
3. Run that test, and see it fail for the right reason.
4. Write the change. Follow [STANDARDS.md](STANDARDS.md).
5. Run the test again, until it passes.
6. When the docs must say something new, change the page of the element in `pages/`.
7. Run `npm run docs`, then `npm run format`, then `npm run check`.
8. Run `npm run test:changed`. Read what it left out.

Some rules hold for each change, also a small one. Part 5 of [CREATING.md](CREATING.md#5-what-always-holds) lists them, with a way to check each one. The element still works without its script, and with a keyboard alone. Words from people still go in with `textContent`.

A test measures the sentences of the docs. Write short sentences, in the active voice, with one word for one meaning.

### What the checks do
`npm run check` must pass before each commit. It does four things:

- It builds `dist/` and the docs.
- It checks the types of the core and of `content/`.
- It checks the format.
- It checks the rules of [STANDARDS.md](STANDARDS.md) that have the mark `[lint]`.

`npm run test:changed` is for the time while you work. It compares your branch with `next`, and chooses the tests that your change can touch. It runs them in Chromium only, and it says what it left out.

- `npm run test:changed -- --list` says what would run, and runs nothing.
- `npm run test:changed -- --since=<commit>` compares with another commit.
- `npm run test:changed -- --all-browsers` runs the same tests in Firefox and WebKit too.

It is not a full run. A pull request runs all tests in Chromium. A release needs all tests in three browsers: `npm test`, and `npx playwright test -c content`. Both must pass before a person runs `npm run accessibility -- add --all --check automated`, because that also marks maths, molecules and diagrams.

## Commit
- Add each file by its name. Add `docs` as a folder, after `npm run docs`. Do not use `git add -A`.
- Write in the first line what is true after the commit. Start with a kind, such as `fix:`, `feat:`, `test:` or `docs:`.
- Keep a commit small. One commit has one reason.

## Open a pull request
Push your branch to your fork. Open a pull request against `next`. It must say these things:

- **What changed, and why.** Name the issue.
- **What you tested.** Name the commands, the browsers, and each real device. A sentence such as "all tests in Chromium" is enough.
- **What you did not test.** Say it plainly: a real phone, a real screen reader, Firefox, a projector.
- **What an app must change**, when your change breaks an app.
- **Each exception** to a limit of the code. [STANDARDS.md](STANDARDS.md#exceptions) says how to ask for one.

Make no claim of conformance with WCAG. Nobody has tried the elements with a real screen reader yet. So do not write that one reads your change well, unless you tried it.

We read each pull request. We can ask for changes, and we can say no.

## Never
- Do not add a dependency at run time, a logo, or a request to another site.
- Do not use `innerHTML` for words that come from people.
- Do not skip a test, make a limit larger, or switch a rule off to get a pass.
- Do not publish the package.

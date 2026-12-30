# UBC Web Components

Web components that make a class app at a university look finished and work for everyone. TypeScript, with no framework and no dependency at run time.

## Where to go
- To use the elements in an app, read `SKILL.md`. Then read the section of each element in `GUIDE.md` or `EXTRAS.md`.
- To make a new element, read `CREATING.md` from the first line. Do its steps in order.
- To change an element, read its page in `docs/`, its tests, and parts 4 to 6 of `CREATING.md`.
- To write or review any code, follow `STANDARDS.md`.

## Commands
You need Node 24.

- `npm ci` installs the tools. `npm ci --prefix tools/lint` installs the lint tools.
- `npm run format` writes the format of the code. `npm run lint` checks the format and the rules.
- `npm run check` builds the docs, and checks the types and `npm run lint`. Run it before each commit.
- `npm run docs` builds `dist/`, `docs/`, `GUIDE.md`, `EXTRAS.md` and `custom-elements.json`.
- `npx tsc` checks the types.
- `npx playwright test tests/chart.spec.ts --project=chromium` runs one file of tests in one browser.
- `npm run test:changed` runs the tests that your changes since `next` can touch, in Chromium. It says what it left out.
- `npm run test:changed -- --since=<commit>` compares with another commit. `--list` only says what would run.
- `npm test` runs all tests in three browsers. It takes a long time. A pull request runs all of Chromium.
- `npm run test:slow` prints the slowest tests of the last run.

## Always
- Write the test first. See it fail.
- Write words in short sentences, in the active voice. Use one word for one meaning. A test measures the sentences.
- Work in the files that a person writes: `src/`, `pages/`, `examples/`, `tests/` and `scripts/`.

## Never
- Do not edit `docs/`, `GUIDE.md`, `EXTRAS.md` or `custom-elements.json` by hand. Change `src/`, `examples/` or `pages/`, then run `npm run docs`.
- Do not use `git add -A`. Add each file or folder by its name. `git add docs` is right after `npm run docs`.
- Do not publish the package. Do not push to a branch that is not yours.
- Do not use `innerHTML` for words that come from people.
- Do not add a dependency at run time, a logo, or a request to another site.
- Do not say that an element conforms to WCAG. Say what you tested.

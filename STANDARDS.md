# Coding standards

These rules are for each person or agent who changes this code. They keep it easy to read after many hands. To make a new element, follow `CREATING.md`, and use this page while you write.

A tool checks each rule with a mark. `[lint]` is `npm run lint`, `[tsc]` is `npx tsc`, and `[test]` is a test. A person checks the others in a review, and answers yes or no.

Run `npm run format` before you commit. It decides spaces, quotes and line ends, so no review talks about them. Then run `npm run check`: it builds the docs, and checks the types and `npm run lint`.

Some old code breaks these rules. Do not copy it. New code follows them, and a change leaves old code no worse.

## Structure
- One file has one job. You can say the job in one sentence without “and”.
- `src/elements/<name>.ts` holds the element: its settings, its events, and when it draws.
- `src/<name>.ts` only defines the element, when it is an extra.
- `src/<name>/` holds the parts of a large element, one job in each file. The examples show the job, and some of them are old in other ways:

| Part | Example |
|---|---|
| The words that people see | `src/record/words.ts` |
| Data: it reads and checks what the app gives | `src/plot/data.ts` |
| Sums and decisions, with no page | `src/plot/sums.ts` |
| Behaviour, such as a player | `src/record/player.ts` |
| One file for each layout, with its styles | `src/record/line.ts` |
| The type that all layouts share | `src/record/look.ts` |

- A folder does not import from the folder of another element. What two elements need is a file in `src/`, such as `src/announce.ts`.
- A part takes only types from `src/elements/`, with `import type`.
- Decisions stay apart from the page, so a test can call them. `src/upload/rows.ts` does this for `ubc-upload`.
- A file has at most 500 lines of code. Blank lines and comments do not count. `[lint]`
- A function has at most 60 lines of code, and at most 15 paths through it. `[lint]`
- Each name and import is in use. `[lint]`
- A choice with `? :` has no other `? :` directly inside it. Use `if`, or a table of values. `[lint]`

The limits are for `src/` and `content/src/`.

## Names
- A name says what the thing is for. It is a whole word, except a short name inside one small function.
- A new boolean starts with `is`, `has` or `can`: `isSending`, `hasWarned`, `canRemove`. Use `was` for an earlier state. The setting of an element is a plain word: `required`.
- A private member of a class starts with `#`, never with `_` or `private`.
- A function that makes a thing starts with `make`: `makeVoice`. One that gets a thing from another ends with `Of`: `languageOf`.
- A number with a meaning has a name. Its comment gives the unit: `/** How long a bar takes to move, in ms. */`.
- Exports have names. There is no default export.

## Comments
- A comment says why, or what a reader cannot see. It does not repeat the code.

```ts
this.#list.setAttribute('role', 'list') // Safari takes the role away from a list with no markers
```

- Each export has a doc comment, `/** … */`, on the line above. It says what a caller must know.
- A file outside `src/elements/` starts with a comment that says its job. A file that only defines an element needs none.
- The comment above an element has `@attr`, `@fires`, `@slot` and `@csspart`. The reference comes from it. `[test]`
- No code is in a comment. A comment is not a plan for later work: open an issue.

## Types
- There is no `any`. `[lint]` Data from an app or a server is `unknown` until a function checks it.

```ts
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
```

- There is no `enum`. `[tsc]` Write the values: `'ready' | 'sending' | 'stored'`.
- One value says the state. Two booleans that cannot both be true are one such type.
- Use `as` and `!` only for what the code made or checked itself.
- Each promise has an `await`, a `return`, a `catch` or a `void`. `[lint]`

## Errors
- **The app gives an element a wrong value:** call `warn`, and keep the last good data. The element never throws for it.
- A warning says what is wrong, and what to write: `needs an <article> with the text.`
- **A script calls our function with a wrong value:** throw an `Error` or a `TypeError`, as `joinCode` does. Never throw text.
- **The network, the storage or a device fails:** this is no surprise, so return it. `sendFile` never rejects, and gives `{ ok: false, why: 'lost' }`.
- An empty `catch` has a comment that says why nothing is lost. `[lint]`
- **What a person sees:** plain words that say what happened and what to do next. They never see the text of an exception.
- What a person wrote, chose or recorded is still there after an error.

## Safety
- Words from people, an app or a server go in with `textContent`, or with `setText` or `setWords`. Nothing writes to `innerHTML`.
- An element sends data only to the site of its page. Check the address with `isOurs` in `src/send-file.ts`.
- An address from other people becomes a link only after `readAddress` in `src/address.ts`.
- The strict policy holds: no inline script, no `style` attribute, no `eval`. A script sets a style on the part: `bar.style.width = '50%'`.
- There is no dependency at run time, and no request to another site.

## Accessibility
Part 5 of [CREATING.md](CREATING.md#5-what-always-holds) has the rules, and how to check each one. They hold for each change, also a small one. Say what you tested. Do not say that an element conforms to WCAG.

## Tests
- Write the test first, and see it fail for the right reason.
- A mended fault has a test that fails without the mend.
- A test does what a person does, and finds a control with `getByRole`. A test of a decision calls the function.
- Never skip a test, make a limit larger or switch a rule off to get a pass.
- While you work, run `npm run test:changed`. It runs the tests that your change can touch, and says what it left out.
- A pull request runs all tests in Chromium. A release needs all tests in three browsers.
- A test that opens only the page in its title, and adds no element, gets the mark `onePage` of `tests/pages.ts`.
- `npm run test:changed` runs a test with that mark only for the elements of its page. Any other test is as wide as its file.

## To split a large file
`ubc-upload` was the first: see `src/upload/`.

1. Write down who owns each private field. Only that part changes it.
2. First move what needs no other part: the decisions, the words, what reads the page.
3. Parts that call each other get `src/<name>/desk.ts`. It is the map: it has the types `Desk` and `Host`, and the face of each part. Its comments name each file of the folder. A folder with only helpers needs no desk.
4. A part never imports another part, except for types. A function with no state that two parts need goes in a helper file.
5. The element keeps its settings, its events and the wires.
6. A part takes the browser and the server from the desk, so a test can call it in Node.
7. Move code with its comments. Split a long function into named steps, in the same order.
8. A field of the element stays one for each element. A function at the top of a file is one for all.
9. Before a rule moves, take it out in a copy, and see a test fail.
10. Run all tests of the element after each step.
11. Then a person who did not see your reasons reads the whole change.

Move parts that call each other in one step.

Before you write a helper, look for the same one in `src/` and in the folder.

## Exceptions
The limit of 500 lines can be wrong for one file. Then ask for an exception:

1. Try to split the file by its jobs first.
2. Add one line to `tools/lint/limits.js`, with the reason. A good reason says why two files would be harder to read.
3. Name the exception in your pull request. A person who did not write the code says yes or no.

An exception is a size, not a freedom: the file cannot grow past it. When the file gets smaller, make its number smaller too. Do not switch a rule off in a comment.

A new function gets no exception: split it. `tools/lint/eslint-suppressions.json` holds the old functions that are over a limit. The check of a pull request counts them, and refuses a larger number. It cannot see that an old function grew, so a reviewer looks for that.

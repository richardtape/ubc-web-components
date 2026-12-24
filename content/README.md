# ubc-web-components-content

Maths, molecules and diagrams for a class app. It is an optional package beside `ubc-web-components`.
This page is for the people who build it. The pages for apps come with Task 6 of `plans/2026-12-22-specialist-content.md`.

## How a source becomes a drawing

1. `src/draw.ts` looks at the length, cleans the source, and loads the renderer of its kind.
2. The renderer gives HTML, or a `mistake`.
3. `draw` puts the name and the words beside the drawing. Then `notAllowed` in `src/safe.ts` reads all of it.
4. When it finds anything that is not in its list, the reader sees the source and one sentence.

A server uses `src/index.ts`. A page uses `src/elements.ts`, which is built as `content.js`. Both use the same `draw.ts` and the same file of the renderer.

`content.js` is small, because each page loads it. `draw.ts` and `safe.ts` are a file of their own, `draw-<hash>.js`. `content.js` loads it together with the first renderer, when an element holds a source. So `elements.ts` and `styles.ts` import only types from them.

## How to add a renderer

Each kind has four places. Change only the ones of your kind.

| Place | What to put there |
|---|---|
| `src/<kind>.ts` | `export default` a `Renderer`. The type is in `src/draw.ts`. The build finds the file by its name |
| `src/styles.ts` | The block `molecule` or `diagram`. These rules are in `content.js`, so keep them short. Maths has `src/formula-styles.ts` |
| `tests/<kind>.spec.ts` | Your tests |
| `package.json` | The library, with its exact version, in `devDependencies` |

- The source that you get is clean, not empty, and inside its limit. You test the other limits, such as atoms or boxes.
- Long rules do not belong in `content.js`. The file of a renderer can also `export const styles`, a string of CSS for the shadow root. Each element of its kind gets it before its first drawing, and all share one sheet. A drawing of the server needs the same rules in `content.css`, which `src/page-styles.ts` writes.
- Return `{ mistake: 'a ring is not closed', line: 2 }` for a wrong source. Write it in our words, with no full stop. When you throw, the reader sees "It has a mistake."
- Every word of the source that you put in HTML goes through `escape`. A word from inside the library is a word of the source too.
- `name`, `describe` and `madeName` are plain text. `draw` escapes them.
- `words` is the list, as an `<ol>` or `<ul>`. `draw` puts it in *Read as text*.
- An `id` must be different for each drawing on a page.
- `notAllowed` knows a short list of tags. If your library needs one more, add it with a reason and a test, and tell the reviewer. Never add a tag that can hold HTML, ask for a file, run or move.
- Maths has only parts that can stand in a paragraph: no `<div>`, `<p>` or `<pre>`.

## The maths font

`fonts/stix-two-math.woff2` is a cut copy of STIX Two Math. `fonts/README.md` has its licence and the command that made it. `content.css` declares it. On a page without `content.css`, `content.js` adds it when it first shows maths. A browser asks for the file only when maths uses it. Until it comes, the maths shows in the browser's own font, and then the element sends `ubc-refit` again.

## Tests

From the root of the repository: `npx playwright test -c content`. Before the tests, it builds the core, and builds this package with the test renderers of `tests/renderers/` into `tests/dist/`. To test your own renderer, build with `node content/scripts/build.ts --out <folder>`.

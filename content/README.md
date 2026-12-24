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
- `notAllowed` knows a short list of tags, attributes and classes. The section below says which. If your library needs one more, add it with a reason and a test, and tell the reviewer. Never add a tag that can hold HTML, ask for a file, run or move.
- Maths has only parts that can stand in a paragraph: no `<div>`, `<p>` or `<pre>`.

## What `notAllowed` accepts

There are two walls. The styles cut everything that a drawing paints outside its own box. `src/safe.ts` holds lists of what is allowed. Everything else is a fault, and then the reader sees the source. So change what your library writes, before you return it. The lists are short on purpose. Ask for a name that you need, with a reason and a test.

**The form.** Write one plain space before each attribute, and a value between double quotes: `<path d="M0 0" fill="none"/>`. There is no space before `>` or `/>`. In words, write only the five codes of `escape`. Write `&#39;`, not `&#x27;`.

**Names.** Each class and each `id` that you write begins with the prefix of your kind: `ubc-m-` or `tml-` for maths, `ubc-mol-` for a molecule, `ubc-dia-` for a diagram. The other `ubc-` names are of our own parts: `ubc-voice` hides words, and `ubc-problem` looks like our message. Two drawings on a page must not share an `id`, so put something of the drawing in it: `ubc-dia-3f9a-arrow`. `url(#…)` points only to such an `id`.

**HTML in the list of words, and around maths**
- Tags: `b bdi br code dd details div dl dt em h3 h4 h5 h6 i li ol p small span strong sub summary sup ul`. Each stands only where HTML allows it: an `li` in a list, no `p` in a `p`, no `div` in an `li`. Maths has only `span` around `math`.
- Attributes: `class`, `lang`, and `dir` with `ltr` or `auto`. Only `draw` writes `role`, `aria-label` and `ubc-drawing`.
- `draw` looks at your drawing alone and at your words alone, so each closes every tag that it opens.

**SVG** (molecules and diagrams)
- Tags: `circle defs desc ellipse g line marker path polygon polyline rect svg text title tspan`.
- The `svg` itself has only `xmlns`, `viewBox`, `width`, `height`, `preserveAspectRatio`, `fill` and `class`. Put a `<g>` inside it for everything else, such as `transform` or `stroke`.
- Other attributes: the place, the size and the paint of a shape. The list is `ofSvg`.
- `width` and `height` of `svg` are numbers up to 20,000, or `100%`. The drawing is at most 20,000 px tall.
- A `marker` stands in a `defs` directly in the `svg`. `marker-start`, `marker-mid` and `marker-end` stand on `path`, `line` and `polyline`, not on a group, and not in a marker. The length of all markers times their uses is at most a million characters.
- One number in `x`, `y`, `dx` and `dy`. Numbers have at most five digits before the point. Dashes and gaps together are at least 1 long.

| Not allowed | Write in its place |
|---|---|
| `style`, a `<style>` | An attribute, or a class with a rule in `src/styles.ts` |
| `font-family` | A rule in `src/styles.ts` |
| `role`, `aria-*`, `data-*`, `version`, `overflow` | Nothing. `draw` writes the name |
| `<use>`, `<symbol>` | The shape again |
| `<foreignObject>` | `<text>` and `<tspan>` |
| `<clipPath>`, `<mask>`, `<pattern>`, `<filter>`, a gradient | A plain shape with one colour |
| `12em`, `1e2` as a size of `svg` | A number of pixels |
| `oklch()` | A named value, `color-mix()` or a hex colour |
| `<table>` in the words | A list |

**MathML**: the tags and attributes that Temml writes, as `math`, `ofMath` and the limits below them say. `mi`, `mo`, `mn`, `ms` and `mtext` hold only words. `mathsize` is in `em` or `%`.

**Limits:** 40 tags in each other, and 8 fractions and roots with an index in each other. A drawing is at most a million characters, and a value 20,000.

**Characters.** The words of your drawing can have characters that the source did not have, as `\char"202E` does. So `notAllowed` looks at the words too, and refuses what `clean` takes out.

A drawing in which nobody sees anything gives "There is nothing to draw."

## Tests

From the root of the repository: `npx playwright test -c content`. Before the tests, it builds the core, and builds this package with the test renderers of `tests/renderers/` into `tests/dist/`. To test your own renderer, build with `node content/scripts/build.ts --out <folder>`.

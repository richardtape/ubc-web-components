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

## How an app serves the files

| File | Header |
|---|---|
| `content.js`, `content.css` | `Cache-Control: no-cache`. Their names never change, and they name the other files. An update removes the old ones, so an old copy asks for files that are gone |
| All others, with a hash in the name | `Cache-Control: public, max-age=31536000, immutable` |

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

`src/safe.ts` holds lists of what is allowed. Everything else is a fault, and then the reader sees the source. So change what your library writes, before you return it. The lists are short on purpose. Ask for a name that you need, with a reason and a test. The author of a list does not guess.

**The form.** Write one plain space before each attribute, and a value between double quotes: `<path d="M0 0" fill="none"/>`. There is no space before `>` or `/>`. In words, write only the five codes of `escape`. Write `&#39;`, not `&#x27;`.

**HTML around a drawing, and the list of words**
- Tags: `b bdi br code dd details div dl dt em h3 h4 h5 h6 i li ol p small span strong sub summary sup ul`. Each stands only where HTML allows it: an `li` in a list, no `p` in a `p`, no `div` in an `li`. Maths has only `span` around `math`.
- Attributes: `class`, `lang`, and `dir` with `ltr` or `auto`. Only `draw` writes `role` and `aria-label`.

**SVG** (molecules and diagrams)
- Tags: `circle defs desc ellipse g line marker path polygon polyline rect svg text title tspan`. There is no `style`, `use`, `foreignObject`, `pattern`, `mask`, `filter`, `clipPath` or gradient.
- Attributes: the place, the size and the paint of a shape. The list is `ofSvg`. Take out `role`, `aria-*`, `data-*`, `style`, `version`, `overflow` and `font-family`.
- **Each class begins with `ubc-`.** Rename the classes of your library, or take them out.
- **Each `id` begins with `ubc-`**, and `url(#…)` points only to such an `id`. Two drawings on a page must not share one, so put something of the drawing in it: `ubc-3f9a-arrow`.
- A marker holds no `url()`, and all markers together hold at most 50 tags.
- `width` and `height` of `svg` are numbers under 10,000, or `100%`. Shapes outside the `svg` are cut off.

**MathML**: the tags and attributes that Temml writes, as `math`, `ofMath` and the limits below them say. A class begins with `ubc-` or `tml-`. `mi`, `mo`, `mn`, `ms` and `mtext` hold only words.

**Limits:** 40 tags in each other, and 8 fractions in each other. Safari needs twice the time for each fraction in a fraction.

**Characters.** The words of your drawing can have characters that the source did not have, as `\char"202E` does. So `notAllowed` looks at the words too, and refuses what `clean` takes out.

A drawing in which nobody sees anything gives "There is nothing to draw."

## The number and the look of an equation

`src/settings.ts` has the rules for `number`, `look` and the `id`. `content.js` has it too, so it imports nothing.

`draw` writes this around all maths with `block`. The styles of the looks need exactly this. With no number, `ubc-number` is not there. For wrong LaTeX, `ubc-problem` stands in the place of `ubc-scroll`.

```html
<span class="ubc-equation"><span class="ubc-number"><span class="ubc-word" lang="en">Equation </span>2.2</span><span class="ubc-scroll"><span class="ubc-line">MathML</span></span></span>
```

- The number is the attribute `number`, or the `number` that the renderer returns for a `\tag`. It can stand beside a `mistake` too. The attribute wins.
- A number has at most 12 letters and digits, with `.`, `-` and `′` after the first one. Any other shows nothing, and warns.
- `formula()`, `drawIn` and the element write `id="equation-2.2"`, and `data-ubc-id` with the same words beside it. That mark says that we made the `id`. An `id` with no mark is the author's: it stays, and no other equation gets it.
- Two equations can have one number. The one with the attribute `number` gets the `id` before one with a `\tag`, and then the first in the page. The other one gets none, and warns. `src/numbers.ts` decides this again after each change of the page.
- `formula()` knows only its own equation, and `drawIn` only its own text. So the HTML of two calls can have the same `id` twice. In the page, the element takes the second one away. With no script it stays, and a link goes to the first. Give each equation of a page its own number.
- When the address asks for an equation that the browser draws later, the page goes to it, unless the reader moved. An app that changes the address with `history.pushState` scrolls by itself, because the browser tells nobody.
- `draw` does not know the look. Only the styles read it.
- `src/look-styles.ts` has the three looks. A look is a set of private values, `--_formula-…`, and they inherit. So `look` on one equation and `data-formulas` around many use the same rules, and the nearest one wins.
- `content.css` has all rules of maths, for the drawings of a server. A shadow root gets them in two parts: `mathStyles` with `formula-<hash>.js`, and the looks with `draw-<hash>.js`, because `content.js` must stay small.
- On `ubc-stage` the maths is 1.75 times as large, but not in the aside. Maths that is too wide there gets a smaller size in px from `src/more.ts`, not under 24 px, or under the size of the words when they are smaller. After that it scrolls in its box, as on a page. With no script it only scrolls.

## Maths in a label, a button, a link or a summary

Chrome gives maths no words there, so a choice of a quiz would have no name for a screen reader. The element writes the LaTeX in `ubc-voice`, hides the maths from the screen reader, so that nothing is heard twice, and warns. Write `describe`: LaTeX is hard to listen to.
With no script, or before it, nothing does this. So a server that writes maths in a label needs `describe`.

## The maths font

`fonts/stix-two-math.woff2` is a cut copy of STIX Two Math. `fonts/README.md` has its licence and the command that made it. `content.css` declares it. On a page without `content.css`, `content.js` adds it when it first shows maths. A browser asks for the file only when maths uses it. Until it comes, the maths shows in the browser's own font. When it changes the size of the maths, the element sends `ubc-refit` again.

## Tests

From the root of the repository: `npx playwright test -c content`. Before the tests, it builds the core, and builds this package with the test renderers of `tests/renderers/` into `tests/dist/`. To test your own renderer, build with `node content/scripts/build.ts --out <folder>`.

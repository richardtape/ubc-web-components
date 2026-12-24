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

## What a page must do

- **Load `content.css`. It is not optional.** A drawing of the server has no other styles. Without them, nothing cuts what a drawing paints outside its box, and the words for a screen reader stand on the page.
- **Never put a molecule or a diagram in a `<p>`.** The browser ends the `<p>` before the `<div>` of the drawing. Then the drawing stands outside the element, and its styles do not reach it. Use a `<div>`, a `<figure>` or an `<li>`. Maths can stand in a `<p>`.

## What `notAllowed` accepts

There are two walls. The styles cut everything that a drawing paints outside its own box. `src/safe.ts` holds lists of what is allowed. Everything else is a fault, and then the reader sees the source. So change what your library writes, before you return it. The lists are short on purpose. Ask for a name that you need, with a reason and a test.

**The form.** Write one plain space before each attribute, and a value between double quotes: `<path d="M0 0" fill="none"/>`. There is no space before `>` or `/>`. In words, write only the five codes of `escape`. Write `&#39;`, not `&#x27;`.

**Names.** Each class and each `id` that you write begins with the prefix of your kind: `ubc-m-` or `tml-` for maths, `ubc-mol-` for a molecule, `ubc-dia-` for a diagram. The other `ubc-` names are of our own parts: `ubc-voice` hides words, and `ubc-problem` looks like our message. Two drawings on a page must not share an `id`, so put something of the drawing in it: `ubc-dia-3f9a-arrow`. `url(#…)` points only to such an `id`.

**HTML in the list of words, and around maths**
- Tags: `b bdi br code dd details div dl dt em h3 h4 h5 h6 i li ol p small span strong sub summary sup ul`. Each stands only where HTML allows it: an `li` in a list, no `p` in a `p`, no `div` in an `li`. A `details` can hold `h4`, `h5` and `h6`. Maths has only `span` around `math`.
- Attributes: `class`, `lang`, and `dir` with `ltr` or `auto`. An `li` can have a `value` with one to four digits. Only `draw` writes `role`, `aria-label`, `ubc-drawing`, and `open=""` on a `details`.
- `draw` looks at your drawing alone and at your words alone, so each closes every tag that it opens.

**SVG** (molecules and diagrams)
- Tags: `circle defs desc ellipse g line marker path polygon polyline rect svg text title tspan`.
- The `svg` itself has only `xmlns`, `viewBox`, `width`, `height`, `preserveAspectRatio`, `fill` and `class`. Put a `<g>` inside it for everything else, such as `transform` or `stroke`.
- Other attributes: the place, the size and the paint of a shape. The list is `ofSvg`.
- `width` and `height` of `svg` are numbers up to 20,000, or `100%`, or a size in `em`: up to 200em for a molecule, and 1250em for a diagram. A drawing in `em` grows with the text of the page. The drawing is at most 20,000 px tall.
- A `marker` stands in a `defs` directly in the `svg`. `marker-start`, `marker-mid` and `marker-end` stand on `path`, `line` and `polyline`, not on a group, and not in a marker. The length of all markers times their uses is at most a million characters.
- One number in `x`, `y`, `dx` and `dy`. Numbers have at most five digits before the point. `stroke-dasharray` has only plain numbers, together at least 1, and not on `text` or in a marker. Very long lines with short dashes are refused. At most 200 groups have `opacity`.

| Not allowed | Write in its place |
|---|---|
| `style`, a `<style>` | An attribute, or a class with a rule in `src/styles.ts` |
| `font-family` | A rule in `src/styles.ts` |
| `role`, `aria-*`, `data-*`, `version`, `overflow` | Nothing. `draw` writes the name |
| `<use>`, `<symbol>` | The shape again |
| `<foreignObject>` | `<text>` and `<tspan>` |
| `<clipPath>`, `<mask>`, `<pattern>`, `<filter>`, a gradient | A plain shape with one colour |
| `1e2`, `12rem` as a size of `svg` | A plain number, or a size in `em` |
| `oklch()` | A named value, `color-mix()` or a hex colour |
| `<table>` in the words | A list |

**MathML**: `math` has one child, `semantics`, and all maths stands in it. Neither has a `mathsize`. The other rules: the tags and attributes that Temml writes, as `math`, `ofMath` and the limits below them say. `mi`, `mo`, `mn`, `ms` and `mtext` hold only words. `mathsize` is in `em` or `%`.

**Limits:** 40 tags in each other, and 8 fractions and roots with an index in each other. A drawing is at most a million characters, and a value 20,000.

**Characters.** The words of your drawing can have characters that the source did not have, as `\char"202E` does. So `notAllowed` looks at the words too, and refuses what `clean` takes out.

A drawing in which nobody sees anything gives "There is nothing to draw."

## The tag that `drawIn` writes

`drawIn` reads the attributes of a tag, and writes the tag new: only the names in `kept` of `src/index.ts`, each value through `escape`. A new setting of your kind needs its name there. Never use `replace` on HTML that is written. A value can look like an attribute, and then the words of a person become `onclick`.

## The number and the look of an equation

`src/settings.ts` has the rules for `number`, `look` and the `id`. `content.js` has it too, so it imports nothing.

`draw` writes this around all maths with `block`. The styles of the looks need exactly this. With no number, `ubc-number` is not there. For wrong LaTeX, `ubc-problem` stands in the place of `ubc-scroll`.

```html
<span class="ubc-equation"><span class="ubc-number"><span class="ubc-word" lang="en">Equation </span>2.2</span><span class="ubc-scroll"><span class="ubc-line">MathML</span></span></span>
```

- The number is the attribute `number`, or the `number` that the renderer returns for a `\tag`. It can stand beside a `mistake` too. The attribute wins.
- A number has at most 12 letters and digits, with `.`, `-` and `′` after the first one. Any other shows nothing, and warns.
- `formula()`, `drawIn` and the element write `id="equation-2.2"`, and `data-ubc-id` with the same words beside it. That mark says that we made the `id`. An `id` with no mark is the author's: it stays, and no other equation gets it.
- Two equations can have one number. The one with the attribute `number` gets the `id` before one with a `\tag`, and then the first in the page. The other one gets none, and warns. `src/numbers.ts` decides this again after each change of an equation.
- When other code takes our `id` away, the equation gets it back. When other code does that again and again, it comes back at most once in a second. A heading that gets or loses `id="equation-1"` later counts only at the next change of an equation.
- The `id` is there when `ubc-drawn` comes, unless something else in the page still has it. Then the equation can get it a moment later.
- `formula()` knows only its own equation, and `drawIn` only its own text. So the HTML of two calls can have the same `id` twice. In the page, the element takes the second one away. With no script it stays, and a link goes to the first. Give each equation of a page its own number.
- When the address asks for an equation that the browser draws later, the page goes to it, unless the reader moved. An app that changes the address with `history.pushState` scrolls by itself, because the browser tells nobody.
- `draw` does not know the look. Only the styles read it.

## How a diagram is made

| File | What it does |
|---|---|
| `src/mermaid.ts` | Starts Mermaid. Takes settings, colours, links and pictures out of a source. Says a mistake in our words |
| `src/mermaid-svg.ts` | Reads the SVG of Mermaid. Gives each colour a role, such as `var(--_dia-box)` |
| `src/diagram-marks.ts` | Finds a free place for the number of a box, "Here" and "!" |
| `src/diagram.ts` | Makes up to three drawings, and the classes that show one of them at each width |
| `src/words.ts` | Writes the list |

- 16 units of a drawing are 1em. The styles must draw words in Arimo, Arial, Liberation Sans or Helvetica at 16 units, because Mermaid measures those.
- Each line has room for the text spacing of WCAG 1.4.12.
- **After an update of Mermaid:** run `node content/tests/mermaid-output.ts`, and read what changed in `tests/mermaid-output/`. A colour with no role fails a test.

## The maths font

`fonts/stix-two-math.woff2` is a cut copy of STIX Two Math. `fonts/README.md` has its licence and the command that made it. `content.css` declares it. On a page without `content.css`, `content.js` adds it when it first shows maths. A browser asks for the file only when maths uses it. Until it comes, the maths shows in the browser's own font. When it changes the size of the maths, the element sends `ubc-refit` again.

## Tests

From the root of the repository: `npx playwright test -c content`. Before the tests, it builds the core, and builds this package with the test renderers of `tests/renderers/` into `tests/dist/`. To test your own renderer, build with `node content/scripts/build.ts --out <folder>`.

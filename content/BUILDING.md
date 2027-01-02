# How we build maths, molecules and diagrams

This page is for the people who change `ubc-formula`, `ubc-molecule` and `ubc-diagram`. They are in the package `ubc-web-components`, and have its version. Each has three pages for apps in `docs/`, made from `pages/ubc-formula.html`, `pages/ubc-molecule.html` and `pages/ubc-diagram.html`. A new kind gets a page of its own there.

`npm run build` makes `dist/content/` for a page, and `dist/content-server/` for a server. An app imports the second one as `ubc-web-components/content`.

## How a source becomes a drawing

1. `src/content/draw.ts` looks at the length, cleans the source, and loads the renderer of its kind.
2. The renderer gives HTML, or a `mistake`.
3. `draw` puts the name and the words beside the drawing. Then `notAllowed` in `src/content/safe.ts` reads all of it.
4. When it finds anything that is not in its list, the reader sees the source and one sentence.

A server uses `src/content/index.ts`. A page uses `src/content/content.ts`, which is built as `content.js`. It defines the three elements of `src/elements/`. What they share is in `src/content/drawings/`. Both use the same `draw.ts` and the same file of the renderer.

`content.js` is small, because each page with one of the three tags loads it: `ubc.js` asks for it. `draw.ts` and `safe.ts` are a file of their own, `draw-<hash>.js`. `content.js` loads it together with the first renderer, when an element holds a source. So the elements, `drawings/` and `styles.ts` import only types from them.

## How an app serves the files

| File | Header |
|---|---|
| `content.js`, `content.css` | `Cache-Control: no-cache`. Their names never change, and they name the other files. An update removes the old ones, so an old copy asks for files that are gone |
| All others, with a hash in the name | `Cache-Control: public, max-age=31536000, immutable` |

## How to add a renderer

Each kind has these places. Change only the ones of your kind.

| Place | What to put there |
|---|---|
| `src/content/<kind>.ts` | `export default` a `Renderer`. The type is in `src/content/draw.ts`. The build finds the file by its name |
| `src/content/styles.ts` | The block `molecule` or `diagram`. `host` is in `content.js`, so keep it short. `parts` comes with `draw-<hash>.js`. Maths has `src/content/formula-styles.ts` |
| `src/content/index.ts` | In `kept`, each attribute of your kind. `drawIn` takes all others away |
| `tests/<kind>.spec.ts` | Your tests |
| `examples/<kind>/` | The example pages. Write them in `examples/<kind>/source/`. `scripts/examples.ts` draws them, and `scripts/preview.ts` shows them. Both take every folder there |
| `scripts/examples.ts` | In `inBrowser`, each page that draws in the browser, such as `formula/tutor.html`. The script does not draw it |
| `src/elements/<kind>.ts`, `src/content/content.ts` | The element, and its name in `define` |
| `src/extras.ts` | The tag, with the script `contentScript` |
| `../pages/ubc-<kind>.html` | The page for apps. The build makes three pages from it, and puts them in the menu and on the start page |
| `../pages/guide/ubc-<kind>.md` | The guide for an agent |
| `../scripts/docs.ts` | The kind in `ofContent` |
| `../package.json` | The library, with its exact version, in `devDependencies` |

- The source that you get is clean, not empty, and inside its limit. You test the other limits, such as atoms or boxes.
- Long rules do not belong in `content.js`. The file of a renderer can also `export const styles`, a string of CSS for the shadow root. Each element of its kind gets it before its first drawing, and all share one sheet. A drawing of the server needs the same rules in `content.css`, which `src/content/page-styles.ts` writes.
- Return `{ mistake: 'a ring is not closed', line: 2 }` for a wrong source. Write it in our words, with no full stop. When you throw, the reader sees "It has a mistake."
- Every word of the source that you put in HTML goes through `escape`. A word from inside the library is a word of the source too.
- `name`, `describe` and `madeName` are plain text. `draw` escapes them.
- `words` is the list, as an `<ol>` or `<ul>`. `draw` puts it in *Read as text*.
- `notAllowed` knows a short list of tags, attributes and classes. The section below says which. If your library needs one more, add it with a reason and a test, and tell the reviewer. Never add a tag that can hold HTML, ask for a file, run or move.
- Maths has only parts that can stand in a paragraph: no `<div>`, `<p>` or `<pre>`.

## What a page must do

- **Load `content.css`. It is not optional.** A drawing of the server has no other styles. Without them, nothing cuts what a drawing paints outside its box, and the words for a screen reader stand on the page.
- An app that lets Vue or Angular compile the HTML of its server must keep them out of these elements, as with `v-pre`. `{{x}}` is good LaTeX, and it stays in the page as text. They would run it.
- **Never put a molecule or a diagram in a `<p>`.** The browser ends the `<p>` before the `<div>` of the drawing. Then the drawing stands outside the element, and its styles do not reach it. Use a `<div>`, a `<figure>` or an `<li>`. Maths can stand in a `<p>`.

## What `notAllowed` accepts

There are two walls. The styles cut everything that a drawing paints outside its own box. `src/content/safe.ts` holds lists of what is allowed. Everything else is a fault, and then the reader sees the source. So change what your library writes, before you return it. The lists are short on purpose. Ask for a name that you need, with a reason and a test.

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
- `width` and `height` of `svg` are numbers up to 20,000, or `100%`, or a size in `em`: up to 200em for a molecule, and 1250em for a diagram. In a diagram, 16 units are 1em, so it grows with the text of the page. In a molecule, 1em is the length of one bond, and the styles set it. The drawing is at most 20,000 px tall.
- A `marker` stands in a `defs` directly in the `svg`. `marker-start`, `marker-mid` and `marker-end` stand on `path`, `line` and `polyline`, not on a group, and not in a marker. The length of all markers times their uses is at most a million characters.
- One number in `x`, `y`, `dx` and `dy`. Numbers have at most five digits before the point. `stroke-dasharray` has only plain numbers, together at least 1, and not on `text` or in a marker. Very long lines with short dashes are refused. At most 200 groups have `opacity`.

| Not allowed | Write in its place |
|---|---|
| `style`, a `<style>` | An attribute, or a class with a rule in `src/content/styles.ts` |
| `font-family` | A rule in `src/content/styles.ts` |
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

## How `drawIn` reads and writes HTML

`src/content/read-tags.ts` reads the text from the first letter to the last, as the tokenizer of the HTML standard does. So `drawIn` knows what is text, and what stands in a comment, in a script or in the value of an attribute. **Never search in HTML with an expression, and never use `replace` on HTML that is written.** Words of a person can look like a tag or an attribute. Two attackers made `onclick` and `<img onerror>` of them, before this file was there.

- Where a browser can read a part in two ways, such as a `style` in an SVG, both ways must end in text. If not, it draws nothing after that, and the console says where and why.
- It writes the tag of an element new, with the names in `kept` of `src/content/index.ts`, and warns about the others. A new setting of your kind needs its name there. A value goes back with its codes as they were.
- The source is read with each form of a code, so `f&#x27;(x)` is f′(x).
- It draws nothing directly in an `svg`, a `math` or a `select`, because a browser shows nothing there.
- Each tag of a molecule counts as 2.5, because the library takes longer for it.
- A wrong source counts as 1,000 of the 20,000 tags that one call can draw, because it can take as long as a good one. Wrong maths counts by its length. Give the text of each person a call of its own.
- The start of an `id` with `equation-` is ours. An app gives its own elements other names.

## How an equation is made

`src/content/formula.ts` runs the steps, and its parts are in `src/content/formula/`. A lost sign gives a wrong equation that looks right, so look at each equation of the tests after a change.

| File in `src/content/formula/` | What it does |
|---|---|
| `prepare.ts` | Before Temml: takes the number out of the source, and refuses what Temml would draw wrong |
| `commands.ts` | The commands that work in another way here |
| `parts.ts`, `signs.ts` | Before the MathML: count the parts, and check the signs beside each other |
| `walk.ts` | Checks the MathML, and keeps each part near its place |
| `rows.ts`, `to-classes.ts` | Make the rows of a table as long as each other, and turn each inline style into a class |
| `sizes.ts`, `mathml.ts` | About how wide a part is, and what a part of the MathML holds |
| `reasons.ts` | The words of a refusal |

## The number and the look of an equation

`src/content/settings.ts` has the rules for `number`, `look` and the `id`. `content.js` has it too, so it imports nothing.

`draw` writes this around all maths with `block`. The styles of the looks need exactly this. With no number, `ubc-number` is not there. For wrong LaTeX, `ubc-problem` stands in the place of `ubc-scroll`.

```html
<span class="ubc-equation"><span class="ubc-number"><span class="ubc-word" lang="en">Equation </span>2.2</span><span class="ubc-scroll"><span class="ubc-line">MathML</span></span></span>
```

- The number is the attribute `number`, or the `number` that the renderer returns for a `\tag`. It can stand beside a `mistake` too. The attribute wins.
- A number has at most 12 letters and digits, with `.`, `-` and `′` after the first one. Any other shows nothing, and warns.
- `formula()`, `drawIn` and the element write `id="equation-2.2"`, and `data-ubc-id` with the same words beside it. That mark says that we made the `id`. An `id` with no mark is the author's: it stays, and no other equation gets it.
- Two equations can have one number. The one with the attribute `number` gets the `id` before one with a `\tag`, and then the first in the page. The other one gets none, and warns. `src/content/numbers.ts` decides this again after each change of an equation.
- When other code takes our `id` away, the equation gets it back. When other code does that again and again, it comes back at most once in a second. When other code takes away only the mark `data-ubc-id`, the `id` is the author's from then on: it stays, also when the number changes. A heading that gets or loses `id="equation-1"` later counts only at the next change of an equation.
- The `id` is there when `ubc-drawn` comes, unless something else in the page still has it. Then the equation can get it a moment later.
- `formula()` knows only its own equation, and `drawIn` only its own text. So the HTML of two calls can have the same `id` twice. In the page, the element takes the second one away. With no script it stays, and a link goes to the first. Give each equation of a page its own number.
- When the address asks for an equation that the browser draws later, the page goes to it, unless the reader moved. An app that changes the address with `history.pushState` scrolls by itself, because the browser tells nobody.
- `draw` does not know the look. Only the styles read it.
- A page takes about 1 ms for each equation that the browser draws. So a very long page should come in parts.
- `src/content/look-styles.ts` has the three looks. A look is a set of private values, `--_formula-…`, and they inherit. So `look` on one equation and `data-formulas` around many use the same rules, and the nearest one wins.
- `content.css` has all rules of maths, for the drawings of a server. A shadow root gets them in two parts: `mathStyles` with `formula-<hash>.js`, and the looks and the rules that all kinds share with `draw-<hash>.js`, because `content.js` must stay small.
- On `ubc-stage` the maths is 1.75 times as large, but not in the aside, and not in a window under 48rem wide or 30rem high, where the stage shows its page as on a phone. Maths that is too wide there gets a smaller size in px from `src/content/fit.ts`, which comes with `draw-<hash>.js`, not under 24 px, or under the size of the words when they are smaller. After that it scrolls in its box, as on a page. With no script it only scrolls.
- Paper cannot scroll. At `beforeprint`, `src/content/more.ts` gives each equation of the page that is wider than about 600 px a size for paper, `--_formula-paper`, and `afterprint` takes it away. Only the rules for print read it. With no script, wide maths goes over the edge of the paper, and we do not cut it.

## Maths in an element that takes its name from its words

Chrome gives maths no words there, so a choice of a quiz would have no name for a screen reader. The element writes the LaTeX in `ubc-voice`, hides the maths from the screen reader, so that nothing is heard twice, and warns. Write `describe`: LaTeX is hard to listen to. When the maths leaves the label, it takes both away. Its own words have the mark `data-ubc-voice`.

In `src/content/drawings/holder.ts`, `controls` has what a person presses or chooses: `label`, `button`, `a`, `summary`, and the roles of a control, such as `tab` and `option`. `names` has also `legend`, `th` and the roles of a head, which name another thing. In a heading the maths stays maths, because a person reads a heading as part of the page. Its name in a list of headings has no maths then, unless there is a `describe`.
With no script, or before it, nothing does this. So a server that writes maths in a label needs `describe`.

## How a diagram is made

| File | What it does |
|---|---|
| `src/content/mermaid.ts` | Starts Mermaid. Takes settings, colours, links and pictures out of a source. Says a mistake in our words |
| `src/content/mermaid-svg.ts` | Reads the SVG of Mermaid. Gives each colour a role, such as `var(--_dia-box)` |
| `src/content/diagram-marks.ts` | Finds a free place for the number of a box, "Here" and "!" |
| `src/content/diagram.ts` | Makes up to three drawings, and the classes that show one of them at each width |
| `src/content/words.ts` | Writes the list |
| `src/content/words/` | The parts of `words.ts`: one file for each kind of diagram, and what they share |

- 16 units of a drawing are 1em. The styles must draw words in Arimo, Arial, Liberation Sans or Helvetica at 16 units, because Mermaid measures those.
- Each line has room for the text spacing of WCAG 1.4.12.
- **After an update of Mermaid:** run `node content/tests/mermaid-output.ts`, and read what changed in `tests/mermaid-output/`. A colour with no role fails a test.

## A molecule

`src/content/molecule.ts` draws with OpenChemLib, and its parts are in `src/content/molecule/`. A wrong drawing that looks right is the worst fault, so three things watch it:

- `src/content/smiles.ts` reads the source on its own, and refuses a wrong one in our words. The library takes some wrong ones in silence. It also refuses a dense net of rings, and an atom that joins more than 8 others: the library can take minutes for one, and nobody can stop it.
- The checks in `src/content/molecule/` compare the drawing of the library with that: each atom, hydrogen, charge and bond in `atoms.ts`, the wedges in `turns.ts`, the sides of a double bond in `sides.ts` and `chains.ts`, and the letters of its SVG in `letters.ts`. When one is not the same, there is no drawing. **Never mend a line.** When letters cover a bond or other letters, `layout.ts` turns the places of all atoms, and the library draws again. A crowded drawing of at most 60 atoms also gets other places, and the clearest one stays. `places.ts` refuses a molecule with more than 40 small rings, because the time for the places grows with the square of that number. A side that only a drawn hydrogen would show, as in `CC=N`, gets crossed lines.
- `src/content/molecule-words.ts` writes the list from what the drawing shows.

| Other parts in `src/content/molecule/` | What it does |
|---|---|
| `try-out.ts` | One try: takes the places, lets the library draw, and runs the checks |
| `from-library.ts` | Reads the bonds, the letters of `stereo` and the small rings from the library |
| `clear.ts` | Finds hidden bonds, crossed bonds, and atoms or letters that stand on others |
| `svg.ts` | Writes the SVG again, with no style |
| `charges.ts`, `stereo.ts`, `band.ts`, `outline.ts` | The signs of charges, the letters of `stereo`, the band of `mark` and the line around it |
| `boxes.ts` | The space that each letter takes, and the clearest place for one |
| `mark.ts` | Reads the numbers of `mark` |
| `shared.ts` | The refusal, the sizes and the sums with places that the parts share |

The library gets a fixed seed, so one source gives one drawing. After a new version of the library, look at each molecule of `tests/molecule-list.ts` again. A chemist looks at `review/for-a-chemist/for-a-chemist.html` before a release. `make.ts` beside it makes that page.

`src/content/molecule-styles.ts` has the three looks: a set of private values, `--_ubc-mol-…`, as in maths. The rules for a choice, a label and a stage are only in `content.css`. They are in a function, `moleculePage`, so the build leaves them out of the file of the molecule, which has at most 352 KiB with `gzip -9`.

## Licences

The build writes `THIRD_PARTY_NOTICES.txt` beside the files that an app serves. It has the licence of each library that is in them. The build stops when a library has no entry in `scripts/notices.ts`. Read the licence of a new library, then add it there.

## The maths font

`fonts/stix-two-math.woff2` is a cut copy of STIX Two Math. `fonts/README.md` has its licence and the command that made it. `content.css` declares it. On a page without `content.css`, `content.js` adds it when it first shows maths. A browser asks for the file only when maths uses it. Until it comes, the maths shows in the browser's own font. When it changes the size of the maths, the element sends `ubc-refit` again.

## Tests

From the root of the repository: `npx playwright test -c content`. Before the tests, it runs `npm run build`. Then it builds `src/content/` with the test renderers of `tests/renderers/` into `tests/dist/`, and with the real ones into `tests/real/dist/`. To test your own renderer, build with `node content/scripts/build.ts --out <folder>`. The build removes files in that folder, so it does nothing without `--package` or `--out`.

After a change of a drawing or an example, run `npm run build`, then `node content/scripts/examples.ts`, then `npm run docs`. The examples in `docs/` come from there.

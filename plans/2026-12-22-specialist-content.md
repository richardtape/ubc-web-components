# Specialist Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Status: written 2026-12-22 and approved by Rich the same day. Nothing here is built.** It starts after `0.1.0`. Task 0 checks it against `0.1.0` first.

**Goal:** Maths in LaTeX, molecules in SMILES and diagrams in Mermaid, drawn inside a class app under the strict policy, and equal for a person who cannot see them.

**Architecture:** One optional package, `ubc-web-components-content`, beside the core. It has one function for each kind. The function takes source text and gives HTML with no inline style and no script. The same code runs on the app's server, which is the normal way, and in the browser, for text that arrives while the page is open. Three small elements hold the result: `ubc-formula`, `ubc-molecule` and `ubc-diagram`.

**Tech Stack:** As `plans/web-components.md`, and `esbuild` 0.28.2 (MIT) to build. Built into our files, so an app installs none of them: Temml 0.14.1, OpenChemLib JS 9.26.0, Mermaid 13.0.0 (five diagram types) and the font STIX Two Math (from `@fontsource/stix-two-math` 5.3.1, OFL-1.1). No browser on the server.

**Spec:** this file, and `plans/web-components.md`: its *Design guidance*, *Global Constraints* and *What Rich added* bind every task here.

## Who this is for

| App | What it uses |
|---|---|
| A chemistry quiz | Molecules in the question and in the choices; equations such as `\ce{2H2 + O2 -> 2H2O}` |
| A statistics tutor | Formulas in a line and on their own, in answers that arrive from a model |
| A systems class | Flowcharts, sequences and states, drawn from text that students write |
| A reading with equations | Maths on the server's page, readable with no script |

**All three kinds are feasible to the standard**, by the route below. Several well-known libraries are not. Two things are still unproved: how real screen readers read our maths, and Mermaid 13, which was six days old when this was written.

## Decisions for Rich

> **Approved 2026-12-22.** Rich: *"yes to all the recommendations in the three plans"*. D1 to D6 stand as recommended. Building starts after `0.1.0` is finished, with Task 0.

| | Question | Recommended | What it costs |
|---|---|---|---|
| **D1** | One separate, optional package in this repository, named `ubc-web-components-content`? | Yes. The core stays under 40 KB with no dependency. One name to install, and a page loads only the kind it uses | A second package to publish, about 3 MB installed |
| **D2** | Order: maths, molecules, diagrams? | Yes. Maths serves the most classes and has the least risk. Diagrams wait for Mermaid 13 to settle | The systems class waits longest |
| **D3** | Draw on the server, and in the browser only for text that arrives later? | Yes | A page that draws in the browser downloads about 60 KB for maths, up to 350 KB for diagrams, 340 KB for molecules, once |
| **D4** | Five diagram types only: flowchart, sequence, state, class, entity relationship? | Yes. We can write an honest text version of each of these from its source | A Gantt chart or mind map shows its source and one message |
| **D5** | Ignore colours that an author writes in a diagram, and map four colour names in maths to ours? | Yes. An author's red on our dark page fails contrast | A teacher cannot colour one box |
| **D6** | Before publishing, a person who uses a screen reader every day reads six equations, a molecule and a diagram | Yes. No tool can check this. The chat plan asks for the same people | You find the person; about an hour |

## What we tested (2026-12-22)

Each library drew similar content on a page served with the real header `default-src 'self'; style-src 'self'; script-src 'self'`. Browsers: Chromium 160, Firefox 162 and WebKit 27.2, headless. The rows marked * ran in Chromium alone. Sizes are compressed.

| Library | Licence, release | Size | Under the policy | Server needs a browser |
|---|---|---|---|---|
| **Temml 0.14.1** | MIT, 2026-12-09 | 50 KB as published, 60 KB in our own bundle, and a font | **Works** in the browser. Its server text has inline styles, so we rewrite them (below) | No |
| KaTeX 0.19.1 | MIT, 2026-10-23 | 76 KB, chemistry 8 KB, CSS 4 KB, fonts to 296 KB | **Works** in the browser. Its MathML from the server has no inline style, **but Chromium then loses matrix rules, bars, `\cancel` and `\boxed`**, and `\ce{^{227}_{90}Th+}` overlaps itself | No |
| MathJax 4.1.3 * | Apache-2.0, 2026-07-03 | 281 KB (HTML), 615 KB (SVG) | **Fails.** Style tags, a `blob:` worker, and a request to `cdn.jsdelivr.net` for chemistry are all refused. The maths loses its layout | Not tested |
| Mermaid 12.4.1 * | MIT, 2026-12-01 | 1.7 MB in one file | **Fails.** 46 refusals; boxes are solid black and the words are gone | Not tested; it draws with the page's own DOM |
| **Mermaid 13.0.0** | MIT, 2026-12-16 | 347 KB for our five types | **One refusal**: a style attribute on the root. That is enough to turn the drawing black. We move it (below), and then it **works** | **No.** It draws in plain Node |
| SmilesDrawer 2.4.2 | MIT, 2026-11-17 | 59 KB | **Fails, and quietly.** The letters of the atoms vanish. A chemist reads a different molecule | Not tested |
| **OpenChemLib JS 9.26.0** | BSD-3-Clause, 2026-11-11 | 340 KB | **One refusal**: a style tag we do not need. We remove it, and then it **works** | No |
| RDKit 2026.9.3 * | BSD-3-Clause, 2026-11-26 | 2.4 MB | **Fails**: WebAssembly needs `'wasm-unsafe-eval'`. With that added, 32 inline styles are refused and the drawing is a black square | Not tested |

Looked at and not tried: `beautiful-mermaid` 1.1.3, whose SVG asks for Google Fonts, and `indigo-ketcher` 1.49.0, 46 MB installed.

**The prototype.** Temml, Mermaid 13 and OpenChemLib with our rewriting, seven equations, six diagrams and four molecules, made by Node: **no refusal in any of the three browsers**, readable in light, dark and forced colours (seen in Chromium), and no sideways page scroll at 320 px. One file built from the same code also ran in Node and in all three browsers, with no refusal. `<ubc-formula>` drawn in its own shadow root, as the chat plan's hook asks, also worked in all three.

| Also measured | Result |
|---|---|
| Server, after the first use | maths 0.1 ms, a small diagram 0.7 ms, aspirin 3 ms. The first molecule takes 0.3 s. All three loaded: 138 MB of memory for the whole process |
| Big input | 20,000 terms of maths 43 ms; 480 dense arrows 67 ms; a chain of 300 carbons 114 ms, of 600 0.5 s |
| Endless input | A macro that calls itself stops at once. 2,000 nested fractions give an error that we can catch, after 0.2 s |
| Hostile input | `\href` and `\includegraphics` are refused by Temml. In Mermaid 13, `<img onerror>` in a label is shown as words and a `javascript:` link is removed. **An `https:` link stays**, so we remove it |
| axe on the prototype | Two faults, both ours to fix: a scrolling part that the keyboard cannot reach, and drawings with no name |
| The font | 394 KB; 252 KB with only the maths and Latin ranges |

**Not checked:** a real screen reader; a real phone or projector; printing; `ubc-stage` with this content; Safari two versions back; the drawing's look beside a chemist's own standard; many readers at once.

### Maths and screen readers

| Reader | What we know | Source |
|---|---|---|
| NVDA | Reads MathML with MathCAT, built in since 2026.1. Earlier versions need an add-on | [NV Access, 2026-05-06](https://www.nvaccess.org/post/nvda-2026-1/) |
| JAWS | MathCAT is on by default from JAWS 2026. Enter opens the Math Viewer. Its speech is said to be English only | [DAISY guide, no date](https://daisy.github.io/math-a11y/docs/ms-math/recommended_jaws_settings), [Freedom Scientific, no date](https://www.freedomscientific.com/math) (read in search results only) |
| VoiceOver | One test read native MathML in Safari on Mac and iPhone. Other reports of its quality disagree | [HTMHell, 2025-12-12](https://www.htmhell.dev/adventcalendar/2025/12/) |
| TalkBack | **We found nothing current.** Treat it as not supported until Task 2 tries it | none |

Chrome and Edge show MathML since version 109. Native MathML is the best route we found. It is not enough alone, so an equation can also carry words (`describe`), and Task 2 has a rule for what to do if a reader fails.

## How it works

**On the server, the normal way.** The function gives the whole element, already drawn.
```js
import { formula, molecule, diagram, drawIn, contentDir } from 'ubc-web-components-content'
app.use('/ui/content', express.static(contentDir))
const flow = await diagram(source, { name: 'How a request is checked' })   // HTML. Put it in the page as it is.
const page = await drawIn(markdownToHtml(reading))                          // all the maths and drawings in a text
```
```html
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
```
**In the browser**, for text that arrives later: an element that holds only source text draws itself. It loads `formula.js`, `molecule.js` or `diagram.js` from beside `content.js`, the first time a page needs it.
```html
<ubc-formula block>\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i</ubc-formula>
```

| Its content | What the element does |
|---|---|
| One text node (written by hand, or by the chat plan's reader) | Reads it once with `textContent`, draws in **its own shadow root**, and leaves the text node alone |
| Elements (made by our server functions) | Shows them through its slot, and loads no renderer |

**What shows when the script never loads.** From the server: everything, drawn, with its words. From the browser alone: the source text, in a code typeface. So the documentation says: *draw on the server what the server knows.*

The styles are written once, in `src/styles.ts`. The build makes `content.css` from them for the page, and `content.js` puts the same rules in the shadow roots as a constructed sheet. A font cannot be declared in a shadow root, so the script adds it with `FontFace`; this works under the policy.

### Removing inline styles

This is the centre of the plan. **The output of each function has no `style` attribute, no `style` tag, no script, no link and no address of another site.** One test searches for them after every drawing.

- **Temml** writes a small set of styles. Rewrite each to a class of ours:

  | Temml writes | We write |
  |---|---|
  | `display:block math` | nothing; its class `tml-display` does it |
  | `padding-left`, `padding-right` of `0em 0pt 0.4em 1em 5.9776pt`; `padding:0`, `3pt`, `0.3em` | one class each |
  | `margin-left` of `-0.1667em -0.2222em -0.2778em` | one class each |
  | `border-*` of `0.06em` or `0.15em`, solid, dashed or double; `border:1px solid` | one class each |
  | `position`, `right:0`, `bottom:0`, `width:100%`, `math-depth`, `text-align:left`, `font-weight` | one class each |
  | `color` | the four names in *Named values*, else nothing |
  | any other value, such as `\hspace{-3em}` | removed; the function reports it in `warnings` |

  The prototype's equations needed no value outside this table. Task 2 runs a longer list, and adds what common maths needs.
- **Mermaid** puts one style attribute on the root. It declares short values (`--_mb: var(--mermaid-mainBkg, …)`) that the shapes use. Read those declarations, put each one's text in place of `var(--_mb)` in the shapes' own attributes, again until none is left, then remove the attribute. The shapes then hold `var(--mermaid-mainBkg, …)`, which the policy allows and our styles set. Use `theme: 'neutral'`: the default theme writes fixed colours for some types.
- **OpenChemLib**: remove the style tag and the unseen `class="event"` shapes. Set `noImplicitAtomLabelColors`, and change `rgb(0,0,0)` to a named value.
- In the browser, put the same text into the page through `DOMParser`. It is our function's own output. An element never takes HTML from anyone else.

### The alternative that is really equal

| Kind | Name | The same information as text | Who writes it |
|---|---|---|---|
| Maths | None. The MathML is the content | The MathML itself; `describe` adds words | The library. The author may add words |
| Molecule | `name`, required | A list: each atom, its hydrogens and charge, what it joins, single, double or aromatic, (R), (S), (E), (Z); then the rings and the formula | We make it from the molecule. The author may write `describe` |
| Diagram | `name`, required | A list: each step and where it goes, with the words on each arrow. A sequence is its messages in order | We make it from the source. The author may write `describe` |

- The text is in the page, in a `<details>` that **everybody** can open: *Read as text: How a request is checked*.
- **When we made it, it says so:** *This text was made from the drawing's source. No person has checked it.* An author's `describe` comes first, and the list stays below it.
- The list says what is connected. It does not say why it matters. The documentation asks the author for that in `describe`.
- **Nobody wrote a name:** the name is *Flowchart, 4 steps* or *Molecule, C9H8O4*, the sentence above says so, and the console warns once with the exact line to write. The server function puts the same words in `warnings`.
- **How an agent is pushed:** `name` is in every example; `SKILL.md` lists a missing name as a common mistake; the types mark `name` as required.
- **In a quiz the name can give the answer away.** The documentation says: write `name="Molecule A"`. The text list tells only what the drawing shows. A drawing from the server does not hold the SMILES; one drawn in the browser does.

## Global Constraints

- Everything in the core's *Global Constraints*. The package has no runtime dependency and installs nothing else.
- **The core does not grow.** `content.js`, with all three elements, is at most 8 KB compressed. `formula.js` at most 65 KB, `diagram.js` 360 KB in parts that load by type, `molecule.js` 350 KB, the font 260 KB. A page downloads a renderer only when it holds source text of that kind, and the font only when it shows maths.
- **Limits, checked before any drawing:** maths 2,000 characters; a molecule 300 characters and 150 atoms; a diagram 10,000 characters, 200 boxes, 300 arrows and 10 levels. Source text cannot raise them. The slowest drawing inside them takes under 250 ms on a laptop after the first use, because a page cannot stop a drawing that has begun. If Task 2, 3 or 4 finds a slower one, lower the limit.
- **A function never throws for what a person wrote.** Bad source gives the source text and one message. It never gives a blank.
- Pin exact versions of the libraries. A new version goes in only after every test here passes: our rewriting depends on what they write.
- `THIRD_PARTY_NOTICES` ships with every licence, including the notices inside Mermaid and the Open Font License.
- Requests go only to our own files beside `content.js`. No other policy is needed.

## Review Focus

1. **A chemist, or a student, reads a wrong drawing that looks right**: a lost letter, a lost matrix rule, a lost minus sign. Compare pictures of a fixed list in three browsers, and look at each by eye once. *(Tasks 2, 3, 4)*
2. **An old cached renderer beside a new `content.js`** after an app is updated: the drawing still works, or shows its source. *(Task 1)*
3. **Source with HTML, a link, a script or endless macros** draws as words or shows its source, and asks nothing of another site. *(Tasks 2, 3, 4)*
4. **Fifty equations in one answer, or a page that changes twenty times a second**: each draws once, and nothing jumps while a person reads. *(Task 5)*
5. **A drawing inside something you press**: a molecule in a choice still selects that choice, and holds no second control. *(Task 3)*

## Files

```
content/
  package.json                name, version, and `exports`: "." for a server
  src/index.ts                formula(), molecule(), diagram(), draw(), drawIn(), contentDir
  src/formula.ts              Temml, and its styles as classes
  src/molecule.ts             OpenChemLib, and the list of atoms
  src/diagram.ts              Mermaid 13 with five types, and its colours
  src/words.ts                a diagram's model, as a list in words
  src/safe.ts                 escaping, limits, the message for bad source, the search for what is not allowed
  src/elements.ts             the three elements; built as content.js
  src/styles.ts               the rules, in @layer ubc; the build makes content.css from it
  tests/*.spec.ts, examples/{formula,molecule,diagram,live}/*.html
```
**Interfaces — Produces:**
```ts
type Options = { name: string; describe?: string; brief?: boolean }
formula(source: string, options?: { block?: boolean; describe?: string }): Promise<string>   // the whole element, as HTML
molecule(source: string, options: Options): Promise<string>
diagram(source: string, options: Options): Promise<string>
draw(kind: 'formula' | 'molecule' | 'diagram', source: string, options?: Partial<Options> & { block?: boolean }):
  Promise<{ html: string; ok: boolean; warnings: string[] }>
drawIn(html: string): Promise<string>     // draws each of our three elements that holds one text node; changes nothing else
contentDir: string
```
The first three and `drawIn` call `draw`, and write each warning once to the console. All are `async`, so an agent has one rule: always `await`.

`drawIn` takes the output of the chat plan's `markdownToHtml`, whose form is exact: a tag, one escaped text, the end tag. It is not a general reader of HTML, and says so.

## The elements

`source` is a property; setting it puts in a new text node and draws again. The event `ubc-drawn` has the detail `{ ok: boolean, message?: string }`. After drawing, each sends `ubc-refit`, which `ubc-stage` already listens for.

| | `<ubc-formula>` | `<ubc-molecule>` | `<ubc-diagram>` |
|---|---|---|---|
| Attributes | `block`, `describe` | `name`, `describe`, `brief` | `name`, `describe`, `brief` |
| Property | `source` | `source` | `source` |
| Slot | LaTeX, or what `formula()` made | SMILES, or what `molecule()` made | Mermaid, or what `diagram()` made |
| Smallest example | `<ubc-formula>x^2</ubc-formula>` | `<ubc-molecule name="Ethanol">CCO</ubc-molecule>` | `<ubc-diagram name="Two steps">flowchart LR`<br>`A[Ask] --> B[Answer]</ubc-diagram>` |

- **`brief`** is for a drawing inside a label, a button or on a projector, where a control for text does not belong. It has no `<details>`. The words follow the drawing, for a screen reader alone. An element inside a `label`, `button`, `a` or `ubc-stage` without `brief` warns, and acts as if it had it. In the server's functions, the author writes it.
- In a `brief` drawing, `describe` replaces the made list, because a list of 13 atoms is too long to hear for each choice. Without `describe`, the list is read, and the element warns.
- A diagram sits on its own background, so a chosen `ubc-choice` cannot hide its words. Maths and molecules use the colour of the words around them.

**Bad source** looks like this, in every kind, and is the same from the server and in the browser:
> **We could not draw this diagram.** Line 2: a box has no closing bracket. Here is what was written: *(the source, in a `<pre>` that wraps)*

A formula in a line says it in the line: *We could not read this maths:* and the source. The message is the library's reason in our words where we know it, else *It has a mistake*, with the line when there is one. It is text, not an alert: a page with ten mistakes must not shout ten times.

### Named values

| Value | Falls back to | Sets |
|---|---|---|
| `--ubc-formula-font` | `"STIX Two Math", math` | The maths typeface. It must be a maths font |
| `--ubc-formula-size` | `1em` | The size beside the words |
| `--ubc-diagram-box` | `var(--ubc-color-surface)` | The inside of a box |
| `--ubc-diagram-edge` | `var(--ubc-color-control)` | The edge of a box, 3 to 1 or more |
| `--ubc-diagram-line` | `var(--ubc-color-text)` | Arrows |
| `--ubc-diagram-text` | `var(--ubc-color-text)` | All words in a diagram |
| `--ubc-diagram-background` | `var(--ubc-color-page)` | Behind the drawing and the words on arrows |
| `--ubc-molecule-line`, `--ubc-molecule-label` | `currentColor` | Bonds, and the letters of atoms |

- A theme reaches everything through these. Our styles set Mermaid's own values from them: `mainBkg`, `stateBkg`, `actorBkg`, `noteBkgColor`; `nodeBorder`, `primaryBorderColor`, `actorBorder`, `noteBorderColor`, `actorLineColor`; `lineColor`, `arrowheadColor`, `signalColor`, `transitionColor`; the text and label values; `background` and each label background; and `dropShadow: none`. A test fails when a drawing uses a `--mermaid-` value that we do not set.
- **Colours in maths:** `red`, `green`, `blue` and `orange` become `--ubc-color-bad`, `-good`, `-action` and `-warn`. Other colours are ignored with a warning.
- **Atoms have one colour.** Their letters already say what they are.
- **A diagram's typeface is not a named value.** Mermaid measures words on the server from a table of widths, for a font like Arial. Another typeface can run out of its box. Diagrams use `Arial, "Liberation Sans", Helvetica, sans-serif`.
- `ubc-check-theme` needs no new colour pair for the defaults. A theme that changes these values needs four: diagram text on box, text on background, edge on background, line on background.

## WCAG 2.2 AA

| Criterion | How it is met | How it is tested |
|---|---|---|
| 1.1.1 text alternative | Drawing: `role="img"` with its name. The list has the same facts | The list names every box, arrow and atom of the source, by count and by words |
| 1.3.1, 1.3.2 | Native MathML; the list is a real `<ol>`; the drawing comes before its words | The accessibility tree |
| 1.4.1 colour | Letters, shapes and words carry the meaning | Pictures in grey |
| 1.4.3, 1.4.11 contrast | Words 4.5 to 1; lines, edges and bonds 3 to 1, light and dark | Measured from the page's own colours |
| 1.4.4, 1.4.10 | Sizes in `em`, so a drawing grows with the page's text. Wide content scrolls in its own box; the page does not. WCAG excepts content that needs two dimensions, such as diagrams, **but the list reflows at 320 px** | 320 px; text at 200% |
| 1.4.12 text spacing | Words in an SVG do not wrap. Spacing on the page must not push them out of a box, so drawings keep `letter-spacing` and `word-spacing` at normal. The list takes the spacing | With the spacing values set, no words leave a box |
| 2.1.1, 2.4.7 | A box that really scrolls gets `tabindex="0"`, `role="region"` and a name from the script. One that fits is not a stop. Without the script, the keyboard may not scroll it in Safari; the text below has the same facts | Keyboard alone, three browsers |
| 2.4.6, 2.5.3 | Every `<summary>` has the drawing's name in it, in sight | Two drawings on a page have two different names |
| 2.5.8 | `<summary>` is at least 44 px high | Measured |
| 3.1.2 language | `lang` on the element reaches the words. Our own sentences are English in this version, and marked so | A French example |
| 4.1.3 status | Drawing does not speak. Only the chat element says that an answer is complete | No live region in our output |

**Forced colours:** the shapes of an SVG do not follow the system's colours alone. Our styles set every value to `CanvasText` or `Canvas` there; the prototype was readable. **Reduced motion:** nothing moves. **Time limits:** there are none.

**What a screen reader hears** (we expect; Tasks 2 to 4 write down what it does). Maths: the equation, in the reader's own maths voice, and its own keys explore it. A diagram: *"How a request is checked, image. Read as text: How a request is checked, collapsed"*, then the list when it is open.

**On a projector:** sizes come from `--ubc-stage-size`, so maths grows with the stage. A drawing in a `ubc-stage` takes the width that is free, keeps its shape, and stays inside the height. If its words would be under 24 px, it warns: *too many boxes for a projector*.

## The hook in the chat plan

`plans/2026-12-22-chat-and-prose.md`, *Hook for specialist content*, is what this plan uses. **The two agree**: the names `ubc-formula`, `ubc-diagram`, `ubc-molecule` and the attribute `block` are the same; the element is made once, when its source is complete; we read one text node, once; we draw in our own shadow root; bad source is shown with a message. The chat plan owns `$`, the fence names and the live region. Neither package needs the other.

**Three things we asked of it.** The chat plan has all three. Compared again on 2026-12-23: the two plans agree.

1. **A name in the fence.** Item 8 of the hook. ` ```smiles Aspirin ` gives `<ubc-molecule name="Aspirin">`, and the same for `mermaid`. The reader cleans the name and cuts it at 200 characters. It is not trusted, so we put it in the page as text. A diagram has another way too: Mermaid's own `accTitle` and `accDescr`, which we read as `name` and `describe`.
2. **A drawing changes its height after the element is made.** Item 9 of the hook. We send `ubc-drawn` then, with `{ ok, message? }`. It bubbles out of the shadow root. `ubc-chat` listens and keeps the reader's place, and Task 5 of the chat plan has the test.
3. **One line in its safe-text page:** for a finished text, the server can `await drawIn(markdownToHtml(text))`. Item 10 of the hook, and Task 7, Step 1.

---

### Task 0: Check this plan against `0.1.0`

> **Checked 2026-12-23, for the shared part and maths.** Molecules and diagrams check their own parts.
> - **The core:** `UbcElement`, `define`, `setText`, `ubc-refit` (its detail is `null`), `--ubc-stage-size`, `@layer ubc`, `/ui` and each colour name are as written here. The base already takes early properties, tests attributes, and reads `block="false"` as off. `ubc-choice` leaves the content of a label alone. `--ubc-code-font` and `--ubc-prose-width` are not in `0.1.0`: they come with the chat plan, so we read them with a fallback.
> - **The hook:** the reader (branch `reader`, `src/markdown.ts`) writes what this plan expects. A block of maths can stand inside a `<p>`, so our HTML for maths has only `<span>`, `<code>` and MathML. The three requests are in the chat plan, as points 8, 9 and 10 of its hook.
> - **One thing to settle with the chat plan:** its `theme.css` gives `ubc-formula:not(:defined)` the look of code, with a box. A drawing from our server is also not defined when no script loads. `content.css` takes that look away again. A `:not(:has(*))` in the rule of the core is cleaner.
> - **Versions, 2026-12-23:** Temml 0.14.1 (2026-12-09), STIX Two Math 5.3.1 (2026-12-06), OpenChemLib 9.26.0 (2026-11-11). Each is the newest, and more than a week old. Mermaid 13.0.0 is of 2026-12-16 and is still the newest: it is a week old that evening, and Task 4 has its own condition.

- [x] **Step 1:** Compare every name here with the finished code: `UbcElement`, `define`, `ubc-refit`, `--ubc-stage-size`, `@layer ubc`, `/ui`, the colour names, how `ubc-choice` treats the content of a label. Correct this file.
- [x] **Step 2:** Compare *The hook in the chat plan* with the finished `src/markdown.ts`, or with the plan if it is not built. Write here what became of the three requests.
- [ ] **Step 3:** Look up the newest version of each library that is at least a week old. **Mermaid: read its list of changes since 13.0.0.** Record it here.
- [ ] **Step 4: Commit** — `docs(plans): specialist content, checked against 0.1.0`

### Task 1: The package, its safety, and the shape of an element

> **Built 2026-12-23. The security review by a fresh reader is still to do.** What is different from the text of this plan:
> - `draw` also gives `message`, the reason as a sentence. `src/draw.ts` holds `draw` and the type `Renderer`, because a server and a page share it. `content/README.md` says how a kind adds its renderer.
> - `problem(kind, source, reason, { line, isInLine })`.
> - `notAllowed` is a list of what **is** allowed, and `draw` uses it on each drawing, not only a test. It refuses tables, `foreignObject`, `use`, and an unusual code in a value.
> - Names, descriptions and sources are cleaned: no characters that turn a line round, at most eight accents on a letter, and short gaps. A drawing has at most 5,000 tags (a diagram 10,000). `drawIn` stops after about 20,000 tags, and leaves the rest as source.
> - An element draws again when its text changes, also in place. The plan said that it reads its text once. A framework can change the text, and an old equation beside a new source is a wrong one.
> - `drawIn` and the elements let other work run after each 12 ms. One drawing cannot be stopped.
> - The box that scrolls (2.1.1) is here, because the three kinds share it.

**Files:** Create `content/package.json`, `content/src/{safe,index,elements,styles}.ts`, the build; Test `content/tests/safe.spec.ts`

**Interfaces — Consumes:** `UbcElement`, `define`, `setText`. **Produces:** `draw`, `drawIn` and the element shape above, with a renderer made for tests; `escape(text: string): string`; `notAllowed(html: string): string[]`; `problem(kind, source, reason, line?): string`.

- [x] **Step 1: Failing tests:** `notAllowed` finds a `style` attribute, a `style` tag, a script, an `on…` attribute, a link, and an address with `http` in any attribute but `xmlns`; bad source shows the source and one message, and `<img onerror>` in it stays words; text over the limit is refused before the renderer runs; an element with one text node draws in its shadow root and leaves the node alone; one that already holds a drawing loads no renderer; ten elements of one kind load it once; a renderer that fails to load leaves the source and a message; `drawIn` draws three elements in a text and leaves every other character as it was; with the script blocked, a server's drawing and its words are readable; no message under the policy in three browsers.
- [x] **Step 2–4: Fail, implement, pass.** `content.js` finds its renderers with `import.meta.url`, so any address works, and their file names hold a hash, so an old one is never used with a new script. It holds its own copy of `base.ts`, about 3 KB, so it does not depend on where the core is served. **Step 5: Commit** — `feat(content): a safe place to draw`

### Task 2: Maths

> **Replaced on 2026-12-23** by `plans/2026-12-23-formula.md`, after Rich saw the designs. The design is in `plans/design-formula.md`. The steps below stay for their facts: the new plan names the ones that it still uses.

**Files:** Create `content/src/formula.ts`, `examples/formula/{reading,line,tutor,chemistry}.html`; Test `content/tests/formula.spec.ts`, and `tests/formula-list.ts`: 60 equations from first-year statistics, calculus, linear algebra, physics and chemistry

- [ ] **Step 1: Failing tests:** all 60 pass `notAllowed` with no warning; Node and the browser give the same text; each picture matches the one approved for that browser; matrix rules, `\cancel`, `\boxed`, `\ce{A <=> B}` and `\ce{^{227}_{90}Th+}` are looked at by eye once; `\href`, `\includegraphics`, `\class`, `\style` and a macro that calls itself give the message; 240 nested `\frac1{…}`, which is inside the limit, give maths or the message and never a crash; a wide equation scrolls in its own box at 320 px and by keyboard; the page asks for no font when it has no maths; the MathML keeps its LaTeX in `annotation`; `\textcolor{red}{x}` passes contrast in dark; a `block` equation starts at the same edge in three browsers.
- [ ] **Step 2–4: Fail, implement, pass.** Temml's options: `throwOnError: true, annotate: true, trust: false, strict: false, maxExpand: 1000, maxSize: [20, 20]`. The font is cut to about 252 KB with `pyftsubset`, keeping every layout feature; the cut file is committed with the command that made it. Check that the Open Font License lets the cut font keep its name; if not, rename it.
- [ ] **Step 5: Screen readers.** Six equations: a fraction, a sum, a matrix, two cases, a reaction, a long line, each from the server and in a shadow root. Try VoiceOver on a Mac and an iPhone, NVDA with Firefox and Chrome, and TalkBack. Write here what each said. **Rule: if VoiceOver or TalkBack leaves out or changes any of the six, every `block` equation gets a `<details>` named *Read the LaTeX*,** and the documentation says why.
- [ ] **Step 6: Commit** — `feat(content): maths`. **Rich looks:** the reading and the tutor, on his phone and laptop.

Known now: in Chromium the arrow under `\ce{->[\Delta]}` is short. It is correct, and plainer than in the other two.

### Task 3: Molecules

**Files:** Create `content/src/molecule.ts`, `examples/molecule/{question,choices}.html`; Test `content/tests/molecule.spec.ts`

- [ ] **Step 1: Failing tests:** aspirin (`CC(=O)Oc1ccccc1C(=O)O`) gives C9H8O4, 13 atoms, one aromatic ring, and a list with every bond; `C[C@H](N)C(=O)O` says (S) and `C/C=C/C` says (E); `[Na+].[Cl-]` is two parts, each with its charge; every letter in the drawing is in the list; `aspirin`, `C1CC(((`, an empty string and `<img src=x>` give the message; a chain of 301 carbons is refused; a carbon with five bonds is drawn with a warning; the drawing passes contrast in light, dark and forced colours; four molecules in a `ubc-choice` each select their choice by click and by keyboard, stay readable when chosen, and hold no second control.
- [ ] **Step 2–4: Fail, implement, pass.** Load OpenChemLib on first use. After `fromSmiles`, call `ensureHelperArrays(Molecule.cHelperCIP)` to read (R), (S), (E) and (Z). An empty string draws nothing and does not throw, so test for it first. The library's reasons for bad SMILES name its own classes, so remove that part: *A ring is not closed.*
- [ ] **Step 5: Commit** — `feat(content): molecules`. **Rich looks:** the chemistry quiz. **Ask him for a chemist** to look at ten drawings, among them a salt, a ring system and a molecule with (R) and (S).

### Task 4: Diagrams

> **Replaced on 2026-12-24** by `plans/2026-12-24-diagram.md`, after Rich chose the designs in `plans/design-diagram.md`. The forms of words in Step 2 stay.

**Files:** Create `content/src/{diagram,words}.ts`, `examples/diagram/{request,sequence,states,projector}.html`; Test `content/tests/{diagram,words}.spec.ts`

**It starts now.** The plan was to wait until Mermaid 13 had a release after 13.0.0, or was a month old. Rich decided on 2026-12-23 to skip that wait. So keep a set of drawings that shows what an update changes, and run it on each new version before the release.

- [ ] **Step 1: Failing tests:** each of the five types passes `notAllowed`; no `--_` value and no fixed colour is left; a `--mermaid-` value that our styles do not set fails; `style`, `classDef` and `linkStyle` do not change the colours, and a warning says so; `click` leaves no link; an `init` line cannot change limits or colours; `gantt` gives *We draw five kinds of diagram*, and names them; 301 arrows are refused; two diagrams on a page share no `id`; the words stay inside their boxes in three browsers and with text spacing set; on a `ubc-stage` at 1024 × 768 and 1920 × 1080 the drawing fits, and warns under 24 px.
- [ ] **Step 2: Failing tests for the words**, one for each type, with these exact forms:
  ```
  flowchart   Request: goes to Valid? (token).      Store: nothing follows.
  sequence    Student to Server: Send answer.       Repeat, every minute: …   If ok: …  Otherwise, bad: …
  state       Start: goes to Ready.                 Running: goes to Ready (timeout), and to the end.
  class       Dog is a kind of Animal.              Animal has: int age (public).
  entity      One CUSTOMER places zero or more ORDER.
  ```
  A group in a flowchart is a heading over its own steps. A part of a diagram that has no form here gives the source in place of the list, and a warning. It never gives a list with a part missing.
- [ ] **Step 3–5: Fail, implement, pass.** The model comes from `mermaid.prepare(source)`, in `parse.model`. Set the limits with the config key `limits`, as `{ maxSourceLength, maxNodes, maxEdges, maxDepth }`. Use `@mermaid-js/mermaid-base` with the five diagram packages; `diagram.js` loads each type in its own part. **Step 6: Commit** — `feat(content): diagrams`. **Rich looks:** the systems class, on a phone and a projector.

If Mermaid 13 fails here, **do not go back to 12**: it does not work under our policy. Ship maths and molecules. Show a diagram's source as code, and recommend a picture with a description.

### Task 5: Text that arrives, and text that students write

**Files:** Create `examples/live/{stream,student}.html`; Test `content/tests/live.spec.ts`. After Task 2b of the chat plan: `ubc-prose` exists, and its Markdown reader has passed the security review.

- [ ] **Step 1: Failing tests:** an answer with 50 equations and two diagrams, sent in pieces of five characters, draws each once and logs nothing; a block that never closes stays as code; `markdownToHtml` then `drawIn` gives the same drawings as the browser; a student's box that draws as they type waits 400 ms after the last key, keeps their focus, and keeps the last good drawing while the source is broken; *It costs $5 or $10* stays as words; the line a person is reading does not move when a drawing above it arrives.
- [ ] **Step 2–4: Fail, implement, pass. Step 5: Commit** — `feat(content): maths and drawings in text that arrives`

### Task 6: Documentation, a try, and the package

- [ ] **Step 1:** A page for each element, as in the core. Its own `SKILL.md`, at most 4,000 characters, beginning *"Use when an app shows equations, chemical structures or diagrams."* The five mistakes: no name; no `await`; escaping the result; drawing in the browser what the server knows; a name that gives the answer away.
- [ ] **Step 2:** One line in the core's `SKILL.md` names this package. Nothing else in the core changes.
- [ ] **Step 3: Try it on an agent that has not seen it**, with the two `SKILL.md` files alone: a chemistry quiz with four molecules, then a statistics reading. Fix the words, not the agent. Record each try here.
- [ ] **Step 4:** `npm pack`; install it in an empty Express app with a read-only disk; open each example under the policy. Check sizes, `THIRD_PARTY_NOTICES`, and that no install script runs.
- [ ] **Step 5:** D6: the person who uses a screen reader. Their findings come first. **Then Rich publishes.** Commit.

## What can be built at the same time

- After Task 1: Tasks 2, 3 and 4 touch different files and can run in three worktrees. They share `styles.ts` and `index.ts`; each adds one block.
- Task 5 needs Task 2 here, and Task 2b of the chat plan. Task 6 needs all that ship.
- Tasks 1 to 4 do not wait for the chat plan: they use only the core. Nothing here blocks the chat plan or *Running a class*.

## Not in this version

| What | Why not now |
|---|---|
| **Code with highlighting** | Plain code comes with the chat plan's prose styles, and serves a systems class until an app asks for colours |
| **Plots of data** | `ubc-chart` has bars. A scatter, a line and a histogram for statistics are the next real need, and a plan of their own: each needs its own table of the data |
| **Phonetic script** | It is Unicode text. It needs a font check, not an element |
| **Music notation** | A different library and a different alternative. No app has asked |
| Writing an equation with a visual editor | A large thing. MathLive exists; nobody has asked |
| Drawing a molecule by hand; molecules in three dimensions; finding a chemical name from a structure | Each is large, and no app has asked |
| The other diagram types | Each waits for an honest list of words |
| Pictures or PDF files of a drawing | Nothing more than the page has been asked for |

## What executing this plan found

*(filled in as it runs)*

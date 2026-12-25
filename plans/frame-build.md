# The looser frame: how it is built

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Read *Global Constraints*, *Interfaces* and your own task.

**Goal:** `ubc-app` gets a place for the app's own thing, a one-line bar on a phone with three menus, and parts of a page that run from edge to edge.
**Spec:** `plans/design-frame.md` (approved by Rich, 2026-12-23). It wins over this file. The look: `.superpowers/design/frame.css` and `frame.js` in the frame worktree, a throwaway model. Copy its look, not its code.
**Parallel work (Rich asked for it):** each task has its own worktree and files. The controller merges.

## Global Constraints
- WCAG 2.2 AA: keyboard alone, a visible focus, 4.5 to 1 for words, 3 to 1 for edges, 44 px for what you press, 320 px with no sideways scroll, 200% text, the spacing of 1.4.12, forced colours, reduced motion, light and dark. axe reports nothing.
- Policy `default-src 'self'; style-src 'self'; script-src 'self'`: no inline style or script. CSSOM (`el.style.setProperty`) is allowed. No dependency. No network.
- Words of people go in with `textContent`. An app's own one-class rule wins over ours (`theme.css` is in `@layer ubc`).
- A page made for 0.1.0 needs no change. **On a laptop it is the same to the pixel**, in every theme, also with 200% text.
- `ubc.js` grows by at most 2,200 bytes: `gzip -9 -c dist/ubc.js | wc -c` is 30,936 on main, so at most 33,136. All of the bytes are for `src/elements/app.ts`.
- Without the script, everything is there and readable, in the order of the page.
- Leave `SKILL.md`, `GUIDE.md` and the version alone. `docs/` and `custom-elements.json` are made by `npm run docs`; only the controller commits them. Never rename a `--ubc-header-…` value.
- Documentation in the manner of Simplified Technical English: at most 20 words in an instruction and 25 in a description, active, one word for one meaning.
- Never push, publish, tag or merge into main. Install nothing. Stage files by name. Each commit ends with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- **Browser runs take turns**: `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh npx playwright test tests/<spec>.ts --project=chromium --workers=2 --output=<your scratch folder>`. The computer is busy: run only your own spec, in chromium, while you work, and `-g` for one case. Never run a server on ports 7100 to 7199. Stop only what you started.

## Interfaces (names are fixed: every task uses exactly these)
| Name | Meaning |
|---|---|
| `slot="bar"` | The app's own thing in the bar |
| `bar-place="name\|person\|end"` | Default `name`. Applies when the bar is not the phone's bar |
| `bar-look="plain\|filled\|block"` | Default `plain` |
| `menu="over\|push\|full"` | Default `over`. Only for the phone's bar |
| `data-ubc-band`, `data-ubc-band="wide"` | On a part of the content |
| `:state(phone)` on `ubc-app` | It has the phone's bar. It is there beside `bar` or `menu` |
| `--ubc-header-height` | The least height of the bar: 4rem, and 3.5rem for the phone's bar |
| `--ubc-bar-background`, `--ubc-bar-text` | The app's thing when it is `filled` or `block`. Defaults: the header's two colours, the other way round |
| `--ubc-band-background`, `--ubc-band-text` | A band. Defaults: `--ubc-color-surface`, `--ubc-color-text` |
| `--ubc-band-padding`, `--ubc-band-inset` | The space above and below (2.5rem), and at the two sides of a wide band (1.25rem) |

## Review Focus
1. A name of 2,000 characters with no space, a person's name as long, and a thing in the bar that is too wide, at 320 px.
2. The person, the links or the thing arrive, change or go while the menu is open.
3. The window crosses 30rem and 48rem, both ways, with the menu open and the focus on a link, on *Sign out*, on the thing and on *Menu*.
4. Bands with an always-visible scrollbar, right-to-left, and the first and last part of a page.
5. A page of an app that has `position: fixed` or `sticky` parts in the content: the frame must not change where they are.

### Task 1: The bar (`frame`, worktree root)
**Files:** `src/elements/app.ts`; the `ubc-app` block and the value list of `src/theme.css`; create `tests/bar.spec.ts`; change `tests/frame.spec.ts`, `tests/page.spec.ts`, `tests/settings.spec.ts` only where the approved design changes what 0.1.0 did.
**Produces:** `slot="bar"`, `bar-place`, `bar-look`, `:state(phone)`, `--ubc-header-height`, `--ubc-bar-*`, and `menu="over"`. It leaves clear places for Task 2: the panel that opens is one part that holds, in this order, the full name, the links, and the person with *Sign in* or *Sign out*.
- [ ] Read the comments of `#barOrMenu` and `#sideOrMenu` first. The choice of a layout uses room and words only, never the present layout.
- [ ] Failing tests in `tests/bar.spec.ts`, then the code, then green, in small commits:
  - Below 30rem: always the phone's bar. From 30rem to below 48rem: the phone's bar when the name, the thing, the links and the person do not fit on one line. From 48rem: the rule of 0.1.0. Room is in rem, so text at 200% counts. One change at most from 320 to 1440 px.
  - The phone's bar has one line: name, thing, Menu. The links, the person, *Sign in* or *Sign out* are in the menu. The Tab key follows what a person sees.
  - No links and nobody signed in: no Menu, and *Sign in*, if any, is in the bar. Signed in with no links: Menu.
  - The name is cut with an ellipsis when there is a Menu, the thing stays whole, and the open menu starts with the full name only when the name is cut. That copy is `aria-hidden`, because a screen reader hears the full name in the bar. With no Menu, the name wraps and is never cut.
  - When the name would have less than 3rem, the thing goes to a second line, nothing is cut, and `this.warn` says so once.
  - `bar-place` and `bar-look`, each value, at 1280 px. An unknown value warns, as `layout` does. The Tab order is the seen order.
  - A link or button in the bar is 44 px high, with a focus ring of 3 to 1 on each look, in light and dark. Forced colours show the edge of `filled` and `block`.
  - Focus and the open menu live through a change of the window (Review Focus 3) and of the content (2).
  - Without the script the thing is in the header area or in the flow, readable, in light and dark.
- [ ] `tests/bar.spec.ts`, `frame`, `page` and `settings` pass in chromium. Report the size of `ubc.js`.

### Task 2: The two other menus (`frame`, after Task 1)
**Files:** `src/elements/app.ts`, `src/theme.css` (same block), create `tests/menus.spec.ts`.
- [ ] `menu="push"`: the bar grows and the page moves down. The person is first, then the links in two columns (one, when a word does not fit in a half). The button says `Menu (12)`, and its name for a screen reader holds the same words.
- [ ] `menu="full"`: a real `<dialog>` with `showModal()`, so the browser holds the focus and the page behind is not read. In the colours of the page. At the top the name and *Close*, then the full name large, the links large, *You are here* on the link to this page, and the person at the bottom.
- [ ] Each of the three: Escape closes and gives the focus back; following a link closes; the cases of `the menu` in `tests/frame.spec.ts` hold; Review Focus 2 and 3; 320 px with twelve links, 200% text; reduced motion; forced colours. An unknown value warns.
- [ ] The size stays within the limit. If it cannot, stop and report: Rich decides.

### Task 3: Bands (`frame-bands`)
**Files:** one new block at the end of `src/theme.css` and its lines in the value list; at most a few lines in `src/elements/app.ts` if the CSS cannot do it alone; create `tests/bands.spec.ts` and its pages in `tests/bands/`.
- [ ] Failing tests, then the code: a band reaches both edges of the content area at 320, 390, 768, 1280 and 1920 px, with a scrollbar that takes room, right-to-left, with `layout="side"` (from the column of links to the edge of the window), and inside the content only when there is an aside. Its words start where the column's words start. `wide` uses the full width less `--ubc-band-inset`; with an inset of `0px` a picture touches both edges. No sideways scroll. A first band touches the header, a last band touches the footer or the end of the content.
- [ ] `container-type` on a part of the frame is not allowed when it changes the containing block of `position: fixed` in any browser we support (Chrome 140, Firefox 140, Safari 18). A test holds this.
- [ ] Headings, ordinary words and links in a band take `--ubc-band-text`. Buttons and our elements in it stay readable. axe passes, light and dark, with the defaults and with an app's two values.
- [ ] Without the script and on a plain page without `ubc-app` a band is readable and nothing scrolls sideways.

### Task 4: Pages and examples (`frame-docs`)
**Files:** `pages/ubc-app.html`, `pages/look.html` or the page where changing the look is explained, `pages/accessibility.html` if it is wrong now; create `examples/app/bar.html`, `examples/app/menus.html`, `examples/app/bands.html` (a home page), `examples/app/run.html` (a presenter page that uses both kinds of band), `examples/app/no-frame.html` with `no-frame.css`. Each is a whole page to copy, under the strict policy.
- [ ] The docs say what goes in the bar (one short thing; not something that a person regrets pressing by accident), the three places, three looks and three menus with when to use each, the two kinds of band and that a developer sets the background and the words together, what happens on a phone, and that the bar scrolls away and its least height is `--ubc-header-height`.
- [ ] The smallest right page without `ubc-app`: its own `<main id="content">` and its own skip link as the first thing. Check that `theme.css` holds on it at 320 px, in light and dark.
- [ ] *Never style the inside of an element. Set its `--ubc-` values.* With the real mistake: `display: flex` on `fieldset label` moved the numbers of a rating.
- [ ] `tests/docs.spec.ts` passes for the new pages, except what needs Tasks 1 to 3. Say which.

### Task 5: The same as before (`.superpowers/compare/`, not committed)
- [ ] A script that opens every page in `examples/` with a frame, in each theme, light and dark, at 1280 and 1440 px, with 100% and 200% text, once with the `dist/` of main and once with a given `dist/`, and compares the pictures to the pixel. It prints the count compared and each difference, and saves the two pictures of a difference. It first proves itself: main against main has no difference, and a header 1 px higher is found. One full run takes about a minute.

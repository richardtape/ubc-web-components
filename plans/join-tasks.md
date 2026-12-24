# Join code: the tasks

**Spec:** `plans/design-join.md`, and Task 2 of `plans/2026-12-22-running-a-class.md`. Pictures: https://claude.ai/artifact/Bu8UAN9XNoUXLZaDg4CQbL.
Rich approved the design on 2026-12-23 and asked for sub-agents in parallel. So lanes A to D run at the same time, each in its own worktree, on files that no other lane changes.

## Global Constraints
- WCAG 2.2 AA at least. axe with `wcag2a wcag2aa wcag21a wcag21aa wcag22aa` reports nothing, in light and dark. Words 4.5 to 1, edges 3 to 1, things you press 44 px or more. 320 px wide with no sideways scroll, and with the text spacing of 1.4.12. Forced colours. Never claim conformance.
- The strict policy: `default-src 'self'; style-src 'self'; script-src 'self'`. No inline style or script.
- `src/theme.css` declares base values only. A new named value goes in the list in its first comment (layer 3), is read with that same fallback everywhere, and is read in a rule whose selector has `ubc-stage`, so the reference finds it. Rules stay in `@layer ubc`. An app's own one-class rule wins.
- Colours come from the named values, never fixed ones, except the black and white inside the picture. All five themes in `examples/themes` must work.
- On a stage no words are under 24 px, at 1024 × 768, 1440 × 900 and 1920 × 1080, and nothing scrolls.
- No gradient, tiny capital label, decorating icon, or card in a card. A page that looks right with 0.1.0 looks right after this.
- Do not touch `src/elements/`, `src/node.js`, `src/index.ts`, `scripts/build.ts`, `SKILL.md`, `GUIDE.md`, `pages/GUIDE.md`, `package.json`.
- Words in the manner of Simplified Technical English: at most 20 words in a step, 25 in other sentences. "In the manner of", never "conforms to".

> **Changed while it ran, 2026-12-23:** `join-side` is not in these lanes. It is built later on the slot `side` of `ubc-stage`, which the timer's branch makes. All join styles together stay under 1.5 KB compressed.

## The markup, fixed for every lane
The pages in `examples/join/` are the contract. One markup serves the three join pages, and one serves the three codes during a question: a developer changes the second class only.
- `class="join"` in the content of a stage is `join-picture`. `join-letters` and `join-both` change it. Inside: the svg, then `.join-words` with `.join-address`, `.join-code`, `.join-count`, `.join-note`. The count and the note can be absent.
- `class="join"` with `slot="aside"` is `join-line`. `join-corner` and `join-side` change it. Inside: the svg and two paragraphs.
- `main.join-large` is the phone page, and `join-in` with it is the page after joining. `.join-wrong` is the message for a wrong code.
- The names of the defaults, `join-picture` and `join-line`, work when written, and do what `join` alone does.
- `node examples/join/build.ts` puts the pictures in the pages. `tests/join-read.ts` reads them back from a screenshot.

## Task A: the join page
Files: the block "the page before the activity" in `src/theme.css`; its values in the list; `examples/join/{before,dark,long,letters,both}.html`; new `tests/join-wall.spec.ts`.
- `join-picture`: the picture is as tall as the stage allows, at least 85% of the window's height at 16:9, and reaches 57% of the width at most. The words are at its side on a dark panel, which reaches the edges of the window. In a dark stage the white behind the picture also reaches the edges.
- `join-letters`: the address in one line above; the code across the whole width; below it the count and the note, and the picture at the right, 33% of the height.
- `join-both`: below a title. Picture at the left, words at the right, each about half.
- Codes of 4, 5 and 6 letters and addresses of 15 to 40 letters all fit, on one line for the code. Prefer to size words by the stage's own fitting (`--ubc-stage-size`, `em`), so that no class for a length is needed.
- Tests: both decoders read each page at the three window sizes, light and dark; the sizes above; fit, axe, 320 px, spacing, forced colours, script blocked, every theme; address and code are text of 24 px or more; no console message and no request to another site.

## Task B: the code during a question
Files: the block "the code during a question" in `src/theme.css`; its values; `examples/join/{during,during-long,corner,side}.html`; new `tests/join-during.spec.ts`.
- `join-line`: a band across the whole bottom edge: address, code, picture (about 15% of the height). `join-corner`: a picture of about 20% of the height, two lines of words beside it, no band.
- `join-side`: a column at the right, about 23% of the width, full height. No change in `src/elements/stage.ts`: padding on the host and a fixed column can do it. If they cannot, stop and report.
- The stage's own words "There is more below" never show for these. The pictures keep their quiet edge on a dark band.
- Tests: as Task A, for its pages. Also: the question and the chart are never covered, and the existing `.join-code` lines of `ubc-stage` and `ubc-app` look as before.

## Task C: the phone
Files: the block "the phone" in `src/theme.css`; `examples/join/{type,wrong,in,plain,plain-in}.html`, `examples/join/in.js`; new `tests/join-phone.spec.ts`.
- `join-large`: a very large box for the code, letters in capitals as shown, one large button. `join-in`: the whole screen has the dark colour of the app's header, and very large words.
- A wrong code: the message is tied to the box, is announced, and does not depend on colour. The person's letters stay.
- `in.js` asks the app again and again, and opens the question. It must be polite: no request while the page is hidden, one at a time, and again at once when the page is shown.
- Tests: axe, keyboard, 320 px, spacing, 200% text, forced colours, script blocked, light and dark, every theme; six wide letters (`WWWWWW`) fit the box at 320 px; the form posts; in.js with a controlled clock.

## Task D: the documentation, and what the server does
Files: new `pages/join.html`; `scripts/docs.ts` (the link in the menu, and the name of a server file that is not copied); new `examples/join/server.js`; `src/join.ts` and `tests/join.spec.ts`; `docs/` and `custom-elements.json` by `npm run docs`.
- The page begins with the table of which layout for which room. Then: the smallest example, each layout live, the phone, changing the look, what the server checks, who sees what, and what is not measured.
- `server.js`: Express, plain JavaScript, in memory. It makes a code of 4 to 6 letters without `0 O 1 I L`, takes capital and small letters, checks that the code is open, limits wrong guesses for each browser and never for each address (a room shares one), ends the code with the class, and draws the picture with `joinCode`. It gives the wall a count and never names.
- `joinCode` also refuses an empty label, with a clear message and a test. The package does not export `joinCode` yet: another branch does that first. Say so in the report.
- Tests in `tests/join.spec.ts`: the picture in each example is what `joinCode` makes now; each example with a picture shows the address and the code as text; the rules of `server.js`.

## Then
The coordinator of this branch merges the four lanes, runs all the specs in three browsers, and a fresh reviewer reads the whole change.

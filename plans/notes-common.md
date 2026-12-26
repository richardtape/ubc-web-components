# What the five new pieces share
Written 2026-12-25. Each plan in this folder includes this page. Pieces: `ubc-notes`, `ubc-plot`, `ubc-pick`, `ubc-record`, and the toolbar of `ubc-writing` with `ubc-speak`.

## What Rich decided
- Rich liked the drawings (*"a lot to like here"*) and keeps **all three designs** of notes, plot, pick and record (*"yes, keep all 3 designs for the others"*). The developer chooses one with `layout`. An unknown value warns, and gives the default.
- Speaking is a tool in a **toolbar of `ubc-writing`** (*"I agree with the concept of a toolbar for ubc-writing"*).
- All are **optional extras**: a page loads the script only when it has the tag. The toolbar itself is a small change in the core.

The defaults and everything else in the plans are our proposals, until Rich approves the plans.

The drawings: https://claude.ai/artifact/3iLNjaMh9tUv7DRDSNb5Qu, source in `.superpowers/ideas/next-designs/site/`. Copy their look and their behaviour. They are sketches: their code sets `innerHTML`, has no tests, and must not be copied.

## Global Constraints
- TypeScript, no run-time dependency, no framework. Node 24. Test first.
- The policy `default-src 'self'; style-src 'self'; script-src 'self'` allows all of it. No inline style or script. A script may set `element.style`.
- **The element makes no request itself.** The app's form posts, or the app answers an event with its own `fetch`, as `ubc-chat` does with `detail.answer(…)`.
- Words from people go in with `textContent`. Our own words are English, set with `setWords`. The app can replace each one.
- It works with no script: what is inside the element is readable HTML, and its form posts the same fields.
- Real form fields and the app's own HTML stay in the page, not in a shadow root. Styles for them go in through `addSheet` of `src/sheet.ts`.
- WCAG 2.2 A and AA: go through each criterion in the ledger, with the test that shows it. Keyboard alone, 44 px, 320 px, 200% text, text spacing, forced colours, reduced motion, light and dark. Nothing needs a drag. Never write that an element conforms.
- Named values of the theme, never a colour of our own. A new value goes in the list of layer 3 in `src/theme.css`.
- An extra has 8,000 bytes (`gzipSync`, as `tests/docs.spec.ts` measures), with about 2,000 for the base. Each plan has its aim. Over 8,000: bring a table of the parts to the coordinator before the third layout is merged.
- `EXTRAS.md`: at most 1,000 characters for each tag. `EXTRAS.md` as a whole has room for all five (its limit is 20,000 characters). Do not change `SKILL.md` or `GUIDE.md`; give the coordinator your words.
- Sentences: short, active, under 20 words. Commit files by name. No push, no merge, no publish, no install.

## What to test, and what not (Rich, 2026-12-25)
Rich: "we've tended to over-chase edge cases in our tests. Let's NOT do that. Let's cover our bases, but make good decisions on when something is likely vs not, that we need to test for and fix." This rule wins over each list in a plan.
- **Test and mend what a real student or instructor is likely to meet:** normal use on a phone, a laptop and a projector, by keyboard and by touch, in three browsers, with the accessibility checks above.
- **Also when it is rare, if the harm is serious:** lost work, the data of another person, a microphone that stays on, an action nobody meant, hostile text that runs as a script, something that a keyboard or a screen reader cannot do.
- **All else:** one line under "known, not mended". No test, no mend.
- **Reviews:** one full review for each task, then one look at the mends. A third round only for serious harm. Give this rule to each builder and reviewer.

## When Rich is away
Do not wait. Take what the plan and the drawings say. When they say nothing, take the choice that is easy to change, and write it in your ledger under "For Rich".

**Rich sees each design choice on a phone, by a link** (Rich, 2026-12-25). For a real choice of looks, and when your piece is ready to show:
1. Put the real element, with each layout, on one private artifact page that works on a phone. A page on localhost does not open there. Look at it yourself first, at 390 px.
2. Send `ubc-lead` the link, what is new in two lines, your question with your advice, and what is not tested. `ubc-lead` gives it to Rich.
3. Go on with other work. When Rich says nothing for 45 minutes after `ubc-lead` gave the link, the design counts as good. `ubc-lead` tells you.
All the layouts stay, so that the developer of an app can choose.

## Commands
```sh
/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh npx playwright test tests/<name>.spec.ts --project=chromium --workers=2 --output=<scratch>
npm run docs && npx tsc
```
"Run" in a plan means the first line. A log counts only when it says how many tests passed. A new test must fail before the code exists.

## The last task of each plan: docs, attack, handover
- [ ] `pages/<tag>.html`, its section in `pages/EXTRAS.md`, a link in the text of `pages/index.html`, `npm run docs`, `npx tsc`.
- [ ] A fresh reviewer who has not seen the reasons reads the whole change. Mend what is Critical or Important: a lost answer, a wrong action, a leak, something that a person cannot reach, read or see. Write the rest under "known, not mended", with its case.
- [ ] In three browsers: your specs, and `docs guides extras creating bands theme themes page base`.
- [ ] Your own pictures beside the drawings: laptop, phone 390 px, dark, forest green.
- [ ] Show Rich the real thing. Then hand over to the coordinator, as `.superpowers/sessions/COMMON.md` says.

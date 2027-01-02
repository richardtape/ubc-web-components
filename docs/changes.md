# Changes

What each release changed, newest first, and what a version number means.

This is what each release of `ubc-web-components` changed, newest first. The page of a release on GitHub has its full notes. Each date is the day of that release, in UTC.

From 0.1.0 on, the page of each release has the package file. It is the same file as on npm. No release page is an official UBC site or product page.

## What a version number means {#what-a-version-number-means}

A version has three numbers, such as 0.5.0. The first number is 0 until version 1.0.

- **The middle number** goes up when a release adds something: an element, a layout or a setting.
- **The last number** goes up when a release only mends faults.

Each release so far followed this.

### A change that breaks an app {#a-change-that-breaks-an-app}

A change breaks an app when a page that worked needs an edit after the update. These changes count:

- A tag, an attribute, a property, a method, an event, a slot or a part goes away, or gets another name.
- One of them keeps its name, and gets another meaning or another default.
- A named value, such as `--ubc-radius`, goes away or gets another name.
- A function for a server, such as `joinCode`, goes away, or takes or gives other data.
- A file that an app serves, such as `ubc.js` or `theme.css`, gets another name.
- The package needs a newer Node, or leaves a browser that `README.md` names.

These changes do not count:

- A change inside an element. The reference in `custom-elements.json` names what an app can use, and the rest can change.
- A small change of the look, such as a space or a weight.
- A new warning in the console, or other words in an old one.

### What we promise {#what-we-promise}

- A release with a new last number breaks no app.
- Below 1.0, a release with a new middle number can break an app. Then the first lines of its notes say so, and say what to change.
- Where we can, the old way stays for one more release with a new middle number. Until then, the element warns in the console.

From 0.2.0 to 0.6.0, the notes of each release say that no page needs a change. 0.7.0 and 0.8.0 say which apps need one.

npm helps here. When `package.json` asks for `^0.5.0`, the command `npm update` takes 0.5.1, and never 0.6.0. So you choose the day for a new middle number.

Maths, molecules and diagrams are in this package since 0.8.0, and have its version. Before, they were in a second package, `ubc-web-components-content`. It gets no new version.

## 0.8.0 {#v0-8-0}

Released on 2027-01-02. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.8.0).

**Two kinds of app need an edit.** In this release, maths, molecules and diagrams are in this package. The second package, `ubc-web-components-content`, stays at 0.1.1 and gets no new version.

\*\*An app that has `ubc-web-components-content`\*\* does these steps, in this order:

- Look for `customElements.whenDefined('ubc-formula')`, and the same line for `ubc-molecule` and `ubc-diagram`. Our old example had it. Remove it first. When it stays and the old script line is gone, nothing shows, and the console does not say why.
- Import from `ubc-web-components/content`. `contentDir` is gone: `assetsDir` has these files.
- Remove the route for the old package. When it stands before the route for `/ui`, it still gives the old files. Then no mend of ours reaches the page.
- Remove the line for `content.js`. Keep it when a tag is in a shadow root of your own element, because `ubc.js` does not look there.
- Keep the line for `/ui/content/content.css`.
- Remove the old package.

\*\*An app that shows text with `ubc-prose`, or replies of an AI with `ubc-chat`:\*\*

- Maths, and the fences `mermaid` and `smiles`, in that text are drawn now. Without the second package, people saw the source before.
- Add `<link rel="stylesheet" href="/ui/content/content.css">` to those pages. Without it, the script adds it, the console warns, and the page can jump.
- The browser loads the files that draw only when such a text is there.

Any other app needs no change.

**What else changes**

- `ubc.js` loads the script of `ubc-formula`, `ubc-molecule` and `ubc-diagram` on a page that has one of them. A page without them loads nothing more.
- A page that your server drew, with no script line, gets the script now. Then a keyboard can scroll a wide drawing, and wide maths fades at its edge.
- In `data-diagrams="key"`, the script opens the list of each diagram. So a page that had no script line gets longer.
- A drawing of your server stays in its place when the script comes. Before, molecules and diagrams had the wrong space around them until then.
- Each of the three has a guide for agents, three pages in the docs, and types.
- On a part with `data-ubc-band`, a molecule, a diagram and a block of maths have the colour of the page behind them. So a person can read them on a dark band. In a label, a button or a link they have no box.
- The guides say how an AI writes maths and diagrams in Markdown, and how a server draws them in a saved reply.
- A TypeScript server without the types of a browser can import `ubc-web-components/content`.
- The package is larger than 0.7.2, and smaller than the two packages together. It has 2.53 MB to download, and 9.36 MB on a disk. 0.7.2 had 1.70 MB and 6.79 MB. With the second package, it had 3.00 MB and 9.73 MB.

## 0.7.2 {#v0-7-2}

Released on 2027-01-01. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.7.2).

Shorter documentation for a developer and for an AI agent. The elements are the same as in 0.7.1, and no page needs a change.

**New in the documentation**

- `SKILL.md` says what a page loads, how the script of an element comes, and where to read next.
- `guide/look.md` has the look of a whole page. `guide/look/` has one short file for the look of each element, some with a few lines of CSS to copy.
- `guide/question-server.md` says what `ubc-question` needs from your server.
- `llms.txt` names the short guides first. It is now also at the root of the public site.

**Changed**

- The guides say more where agents from outside had to guess. Examples are a reply that streams, a menu in a table, a line from a script, and the end of a time limit.
- Long code in the Markdown pages is now a file of its own, in `docs/code/`. The HTML pages still show all of it.
- `README.md` has a link to the list of elements, in place of the list.

## 0.7.1 {#v0-7-1}

Released on 2027-01-01. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.7.1).

A mend for apps that show text from an AI or from students. No page needs a change.

**Mended**

- `ubc-prose` and `markdownToHtml`: a link to a page of your app now shows as words with its address in more cases where maths touches it. Before, the two could read as another address.

**A correction**

- The notes of 0.7.0 name a fault with links in right-to-left text. That was a mistake of our own test, and the reader was right.

## 0.7.0 {#v0-7-0}

Released on 2027-01-01. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.7.0).

Most pages load less, and no page looks different. An app that serves the whole `dist/` folder needs no change. Two kinds of app do:

- An app that copied only some files of `dist/` must copy all of them.
- An app with a `ubc-chart`, `ubc-cards` or `ubc-message` in the shadow root of its own element must load that script itself.

A page with none of these three elements loads about 11 KB less, compressed. With one of them it loads about 5 KB less. With all three it loads about 5 KB more.

\*\*A smaller core: `ubc-chart`, `ubc-cards` and `ubc-message` have scripts of their own\*\*

- `ubc.js` loads their scripts only on a page that has the tag. So `ubc.js` is about 32 KB compressed, and not 39 KB.
- A page with one of them loads one more file: `chart.js`, `cards.js` or `message.js`, with 4 to 6 KB each. The content of the element shows until then.
- So a chart can draw a moment later than before. On a page that always has one, such as a projector page, write this in the `<head>`: `<link rel="modulepreload" href="/ui/chart.js">`. Give it the same ending as `ubc.js`, such as `chart.js?v=2`.
- Your app can still set data, settings and listeners at any time.
- \*\*Serve the whole `dist/` folder.\*\* An app that copied only `ubc.js` and `theme.css` must copy the new files too.
- **In a shadow root of your own element,** load the script yourself: `<script type="module" src="/ui/chart.js"></script>`. `ubc.js` does not look there.
- \*\*Write a `ubc-message` in the page from the start, with `hidden`.\*\* Its script is then there when a later try finds no network.

**For AI agents: one short file for each element**

- `guide/ubc-chart.md` tells all about `ubc-chart`, and each other element has such a file. They take the place of `GUIDE.md` and `EXTRAS.md`.
- An agent reads `SKILL.md` first, and then only the files that it needs.
- New there: the server for files, a form with words and files, and a projector page that gets its answers while people answer.

**Changed**

- `theme.css` is smaller: about 23 KB compressed, and not 27 KB. The list of the named values was a comment at its top. Now it is a file of its own, `theme-values.txt`, beside `theme.css`.
- `ubc-check-theme` reads that file. So copy the whole `dist/` folder when you copy it.
- The source of `theme.css` is now a file for each element, in `src/theme/`. This matters only to a person who changes our code.

**Known**

- When a reply still arrives, a link in right-to-left text can be unclear for a moment. 0.6.0 has this too.

**Not tested**

- A real screen reader, and an old phone.
- We make no claim of accessibility conformance.

## 0.6.0 {#v0-6-0}

Released on 2027-01-01. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.6.0).

A new element, `ubc-flashcards`: a deck of cards that a person turns. No page needs a change for this version.

\*\*New: `ubc-flashcards`\*\*

- It has four layouts. In `turn`, a card turns in its place. In `piles`, each choice is a pile. In `beside`, the answer comes beside the question. In `strip`, a person swipes along a row.
- A side of a card holds ordinary HTML: words, tables, pictures and our own elements.
- Your app gives the choices, and hears each turn and each choice. It decides what to save and which card comes next.
- The answer is hidden before the turn, also from a screen reader and the Tab key. But it is in the page, so do not use this element for an exam.
- It is an extra: only a page with the tag loads its script.

**Mended**

- In Safari, `ubc-menu`, `ubc-notes`, `ubc-pick`, `ubc-question` and `ubc-speak` could add their styles to the page again and again. Now they add them once.

\*\*The second package: `ubc-web-components-content` 0.1.1\*\*

- It comes out with this release. Update it when you put drawings on cards.
- A molecule stands in the middle of a card. A diagram on a card in `ubc-stage` fits in the window.
- The drawings are the same as those of 0.1.0. No page needs a change.

**Not tested**

- A real screen reader, and an old phone.
- We make no claim of accessibility conformance.

## 0.5.6 {#v0-5-6}

Released on 2026-12-31. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.6).

Mended faults in `ubc-speak`, `ubc-record` and `ubc-notes`. No page needs a change for this version.

\*\*Mended in `ubc-speak`\*\*

- A recording is not lost when your app closes the box. The sound stays, and "Try again" works when the box is open again. This also holds while the words are on their way.
- After your app moves the element to another box, the box before does not change it.

\*\*Mended in `ubc-record`\*\*

- The takes are there again when your app shows another layout and then `takes`. Before, only the chosen take stayed.
- After a change of the layout, the button says "Listen to take 1" with `takes`, and "Listen" with the others.

\*\*Mended in `ubc-notes`\*\*

- Your app can take its form away right after `form.reset()`. Before, the console showed an error.

**Not tested**

- A real screen reader, and a real phone.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.5.5 {#v0-5-5}

Released on 2026-12-31. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.5).

Mended faults in `ubc-upload` and `ubc-notes`, and clearer code inside. No page needs a change for this version.

\*\*Mended in `ubc-upload`\*\*

- In Safari, the page does not go to its top after "Try again".

\*\*Mended in `ubc-notes`\*\*

- The button "Finish" fits on a phone of 320 px with text of 200%, also in Arial.

**Good to know**

- Sizes, compressed: `ubc.js` is about 1.5 KB larger, and so is `ubc-notes.js`. `speak.js` and `record.js` are about 1.1 KB larger. `plot.js` is about 1 KB larger, and `menu.js` 0.7 KB.

**For people who change the code**

- No file has more than 500 lines of code now. `STANDARDS.md` says how the parts of an element work together.
- These are in small files now, one job each: `ubc-app`, `ubc-writing`, `ubc-speak`, `ubc-notes`, `ubc-menu`, `ubc-plot`, `ubc-record` and the reader of Markdown.
- All tests can pass on GitHub's machines too. `.github/fonts.conf` gives them letters as wide as Arial.

**Not tested**

- A real screen reader, and a real phone.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.5.4 {#v0-5-4}

Released on 2026-12-30. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.4).

Mended faults in `ubc-chat`, `ubc-table` and `ubc-question`. No page needs a change for this version.

\*\*Mended in `ubc-chat`\*\*

- A screen reader reads out the first reply also when `prose.js` loads after the reply is complete. Before, it said "0 words", or nothing.
- "Show earlier messages" stays in its place on a page that is scrolled a little.
- Older messages that arrive above a person at the very top do not move the page.

\*\*Mended in `ubc-table`\*\*

- When a page writes over a cell that came from `rows`, the words come back, and new rows show.
- A sortable table in a cell of another one sorts alone, and gives no error.

\*\*Mended in `ubc-question`\*\*

- A field that the page disables keeps its answer in the layout "lines" too. A disabled line of an order stays at its place, and the others move around it.
- When a page disables the field that a person is in, the focus goes on to one that takes an answer.
- A change by the page while a person types gives no error in Chromium.

**Good to know**

- When `prose.js` does not load in 5 seconds, a screen reader hears "has finished", with no number of words.
- Sizes, compressed: `timer.js` is about 1.6 KB larger, and `pick.js` and `question.js` about 1.2 KB. They have clearer code inside, as `ubc-chat` has since 0.5.3.

**For people who change the code**

- `ubc-timer`, `ubc-pick`, two looks of `ubc-question` and the formula are in small files now, one job each.

**Not tested**

- A real screen reader, and a real phone.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.5.3 {#v0-5-3}

Released on 2026-12-30. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.3).

Clearer code inside. No page needs a change for this version, and nothing that a person sees or an app uses is different.

**For people who change the code**

- `ubc-chat` and `ubc-table` are in small files now, one job each, in `src/chat/` and `src/table/`. In the second package, the code of a molecule and the words of a diagram are too.
- 26 new tests guard the rules of `ubc-chat` and `ubc-table`.

**Good to know**

- `chat.js` is about 1.4 KB larger, and `ubc.js` about 1 KB.

**Known, and the same in 0.5.2**

- `ubc-chat`: the first reply can be complete before `prose.js` has loaded. Then a screen reader hears "0 words", or nothing.
- `ubc-chat`: "Show earlier messages" can move the page when a person has scrolled a little. Older messages that arrive at the very top can do so too.
- `ubc-table`: when a page writes over a cell that came from `rows`, the table shows no new rows after that. A sortable table in a cell of another one gives an error in the console.

**Not tested**

- A real screen reader, and a real phone.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.5.2 {#v0-5-2}

Released on 2026-12-30. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.2).

New documentation. No page needs a change for this version, and no script of the elements changed.

**New in the documentation**

- **A list of all pages and a search** at the side of each page. The search takes a name, a tag, or a word such as "homework" or "poll".
- **Three pages for each element:** an overview, "Build with it" and the reference. "Build with it" has the same eight headings for each element. An old link to a part of a page leads to its new place.
- **Accessibility:** a page shows what was checked for each element, and in which version. A check shows as old when the code of its element changed since.
- **For an AI agent:** each page has a copy as Markdown beside it, and `docs/llms.txt` names each copy.
- **Changes:** this text is a page of the docs now, with what a version number means.
- The reference names each word that an app can change, for `ubc-notes`, `ubc-record` and `ubc-upload`.

**Good to know**

- The page of `ubc-speak` says to ask a person before their voice goes to another service. The page of `ubc-record` said so before.
- The package is larger: about 1.5 MB as a file, and 1.1 MB before. The new pages and their copies are the reason.
- In the package, one type file of `ubc-upload` has a new name. No app can import it.
- `CREATING.md`: a new extra brings three pages, with the eight headings.
- For people who change the code: `CONTRIBUTING.md`, `ARCHITECTURE.md` and `SECURITY.md` are new. The tests no longer depend on the sound output of the computer, or on its load.

**Tested**

- The whole suite, in Chromium, Firefox and WebKit.
- A fresh AI agent built a small app with only the new docs. A fresh reader checked the new pages against the code.

**Not tested**

- The new pages with a real screen reader, on a real phone, or in the real Safari.
- A developer who builds a page with only the docs. That comes after this release.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.5.1 {#v0-5-1}

Released on 2026-12-30. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.1).

Three mended faults. No page needs a change for this version.

**Mended**

- **A rating with an error** in `ubc-choice`: on Windows and Linux the numbers became thin strips beside the error. The error has a line of its own now.
- \*\*`ubc-speak`\*\* could lose the first words when the sound device of the computer was slow to wake. It says "Listening" only when the sound comes.
- \*\*`ubc-cards`\*\* could lose the place of a reader in Safari, when cards above went away.

**Good to know**

- The reference names 40 more theme values, in seven elements. They were there before, and had no line in the reference.
- `check-theme` takes 3 seconds for one theme, and took 23.
- Sizes, compressed: `upload.js` 20 KB (17), only on a page with `ubc-upload`. `theme.css` is 0.8 KB larger. Nothing in them works in another way.
- The code of `ubc-upload` is in parts now, each with one job. Its settings, events, words and HTML are the same.
- For people who change the code: `STANDARDS.md`, `npm run check`, `npm run test:changed`, and checks on GitHub for each pull request.

**Tested**

- The whole suite, in Chromium, Firefox and WebKit. All of it passed but two things, and both are the same in 0.5.0.

**Known, and the same in 0.5.0**

- In WebKit, about a quarter of the tests of `ubc-speak` fail on our test computer since 29 December: the element says "We heard nothing." The tests use a tone and no microphone. In Chromium and Firefox they pass. We do not know the cause yet, and nobody has tried a real voice in the real Safari since then.
- One test of `ubc-notes` fails about 1 time in 15.

**Not tested**

- A real screen reader, a real voice on a phone, a real projector, and a real transcription service.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.5.0 {#v0-5-0}

Released on 2026-12-27. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.5.0).

Six new pieces. No page needs a change for this version.

**New**

- \*\*A toolbar in `ubc-writing`.\*\* The buttons of your app and the files that a person added stand in one frame with the words. It has two layouts: `toolbar`, the default, and `line`. A page with no tools looks as before.
- **Dictation:** `ubc-speak`, a microphone in that toolbar. Your app turns the sound into words, after the person stops or while they speak. We connect no service.
- **Spoken answer:** `ubc-record`. A person records, listens, records again, and sends it with an ordinary form. Three layouts: `line`, `button`, `takes`.
- **Notes:** `ubc-notes`, notes on exact words of a text. They find their words again after an edit, or say that the words are gone. Three layouts: `margin`, `between`, `one`.
- **Plots:** `ubc-plot`, line, scatter, histogram and box plots from an ordinary table. Three layouts: `plain`, `reader`, `panels`.
- **Long lists:** `ubc-pick`. A person searches, and chooses one or several. Three layouts: `sheet`, `field`, `list`. It can search on your server.
- `ubc.js` loads each script by itself, only on a page that has the tag.

**What your server must do**

- `ubc-speak`, `ubc-record`: say who gets the voice, and how long you keep it. Serve HTTPS. Give a recording only to its person and staff.
- `ubc-notes`: send only the notes that this person may see.
- `ubc-pick`: one rule says who may be found, for the search and for each posted value.

**Good to know**

- Quartiles are as in Excel (QUARTILE.INC), R and NumPy.
- Whole numbers with less than 20 from the lowest to the highest get one bar each.
- When a person signs out, `clearAll()` of `ubc-writing` also stops `ubc-speak`, and forgets its sound.
- Sizes, compressed: `ubc.js` 36 KB (35 before), `theme.css` 27 KB (25 before).
- Only a page with the tag loads these: plots 18 KB, long lists 16, notes 16, spoken answer 13, dictation 11.
- In `CREATING.md`, the example is `arts-raffle` now.

**Known limits**

- In rare edits of a text, a note can stand on the same words in another place.
- A letter grade in a histogram is read as a value. For groups with words, use `ubc-chart`.
- A part of an app with `overflow: hidden` cuts off the list of `ubc-pick` in the layout `field`.
- `ubc-speak` and `ubc-record` on one page do not stop each other.

**Tested**

- All tests, in Chromium, Firefox and WebKit.
- One person tried the toolbar, the notes, the plots and the long lists on a real phone.
- That person tried both voice pieces with a real microphone on a laptop.

**Not tested**

- A real screen reader, a real voice on a phone, a real projector, and a real transcription service.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.4.0 {#v0-4-0}

Released on 2026-12-26. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.4.0).

Four more kinds of question, and a menu for short lists of actions. No page needs a change for this version.

**New**

- **Questions:** `ubc-question`, for quizzes, polls and exams. Its kinds: put in order, match, fill the blank, and a number with its unit. Three layouts: `turns`, the default, `lines` and `pieces`. They are ordinary form fields, and work with no script.
- **Menu:** `ubc-menu`, a button that opens a short list of actions about one thing, such as Rename, Copy and Delete. Three layouts: `sheet`, the default, `card` and `strip`. It asks before a dangerous action.
- **For a server:** `readNumber(typed)` reads a number that a person typed, such as "3.5" or "12,500". It says when the number is not clear. `docs/question-server.html` has a server to copy.
- `ubc.js` loads each of the two scripts by itself, only on a page that has the tag.

**Mended**

- In a page from right to left, such as Arabic, the arrow of a `select` stood on its words. So did the arrow of "Sort by" in `ubc-table`. All versions before have this fault.

**Changed**

- `ubc-table` leaves the words of a `ubc-menu` out of the search, the order and the download. A column of only menus has no sort button.
- `EXTRAS.md` can be longer now: up to 20,000 characters. It still has one section for each extra.

**What your server must do**

- For a menu: check each time who the person is and what they may do. `asked=yes` is no proof.
- For a question: shuffle on the server, and take only values that you offered. Send marks and right answers only after the answer.

**Known limits**

- On a page with one of the new questions, what is below it moves once when the script comes. In most cases this is less than 40 px.
- With text of 200% on a very narrow phone, or with 15 actions, the `sheet` of a menu covers nearly the whole page.
- The example server for questions refuses an exam that is only half answered when the time is up. An app must save answers along the way.

**Sizes, compressed**

- `ubc.js` is 35 KB, as before. `theme.css` is 25 KB (23 KB in 0.3.1).
- A page with a menu loads 13 KB more. A page with one of the new questions loads 26 KB more.

**Tested**

- All tests, in Chromium, Firefox and WebKit, with the new pieces.

**Not tested**

- The menu and the questions on a real phone, with a real screen reader, in a real classroom or in a real Canvas page.
- We make no claim of accessibility conformance.

`ubc-web-components-content` stays at 0.1.0.

## 0.3.1 {#v0-3-1}

Released on 2026-12-25. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.3.1).

One fault mended. No page needs a change.

**Mended**

- **Maths in the title of a projector page.** This fault was in Chrome and Edge. A formula in the title of `ubc-stage` made all words of the page as small as they can be. Now they keep their size. Titles without maths are the same as before.

**Tested**

- The parts that use a projector page, in Chromium, Firefox and WebKit.

**Not tested**

- The same as in 0.3.0.

`ubc-web-components-content` stays at 0.1.0.

## 0.3.0 {#v0-3-0}

Released on 2026-12-25. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.3.0).

Chat, upload, a timer, time slots, a join code and steps. And a new second package for maths, molecules and diagrams. No page needs a change: pages made with 0.2.0 look the same.

**New**

- **Time slots:** a person books office hours or a field trip with `ubc-choice`, in three layouts.
- **Join code:** a QR code with the address in words, for the wall and for the side of a stage.
- **Chat:** `ubc-chat` and `ubc-turn`, a conversation with an AI, between people, or both, in four layouts.
- **Text of an AI or a student, shown safely:** `ubc-prose`, `ubc-sources`, and `ubc-cite`, a number that opens its source.
- **Upload:** `ubc-upload` takes files, also over a bad connection, in four layouts.
- **Timer:** `ubc-timer`, a fair clock for an activity or a quiz, in three looks.
- **Steps:** where a person is in a long form. It needs only HTML and `theme.css`.
- **For creators:** `CREATING.md` says how a faculty makes an element of its own.
- `ubc.js` loads the scripts of chat, text, upload and timer by itself, only on a page that has them.
- `EXTRAS.md`, beside `SKILL.md` and `GUIDE.md`, tells a coding agent about all of these.

**Good to know**

- The class `ubc-error` is public now: words below a wrong ordinary field.
- `docs/ubc-upload.html` says what a server must do for an upload. `docs/chat.html` and `docs/safe-text.html` say it for a chat, and `docs/ubc-timer.html` for a timer.
- Sizes, compressed: `ubc.js` is 35 KB (33 KB in 0.2.0). `theme.css` is 23 KB (15 KB), for the looks of the new parts.
- In the built `theme.css`, only the comments for apps stay, with the list of named values at its top.
- The package is larger to install, because the docs show maths, molecules and diagrams: about 800 KB, and 0.2.0 has 190 KB.

**Known limits**

- In Safari, a radio button shows no ring after an arrow key. The answer that is chosen still moves. All pages have this, not only ours.
- A person can write a text of rare signs that makes a page slow for some seconds. Nothing leaks.
- `quoteIsIn` says no when it is not sure. It can say yes wrongly in two cases. One is a page number between two halves of a split word. The other is "5" in "5 bn".
- In Firefox, a file that grows on the disk while it is sent can arrive without its end. The server must refuse it, as the docs say.
- On a phone at 200% text, a long app name shows only its first letters. The menu has all of it.
- All words of ours are in English.

\*\*The second package, `ubc-web-components-content` 0.1.0 (new, optional)\*\*

- `ubc-formula` (LaTeX), `ubc-molecule` (SMILES) and `ubc-diagram` (Mermaid), each with a version in words.
- `[S@]` and `[P@]` as the first atom are refused, because we could not prove which way they turn.
- When an app gives a diagram no name, `accTitle` in the source is its name. So give each diagram of a student or an AI a name.
- `THIRD_PARTY_NOTICES.txt` goes with the files that an app serves.

**Not tested, both packages**

- Tried on a real phone: the chat, with made-up answers, the upload and the timer. Not the other new parts.
- A real screen reader, the real Safari on a Mac, Windows with a contrast theme, paper, a projector.
- The join code from the back of a real hall. An upload on a bad connection.
- A real AI behind the chat, or behind UBC's gateway.
- We make no claim of accessibility conformance.

## 0.2.0 {#v0-2-0}

Released on 2026-12-25. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.2.0).

A looser frame for your app. No page needs a change.

\*\*New in `ubc-app`\*\*

- The bar has a place for one short thing of your own, such as a join code: `slot="bar"`. `bar-place` and `bar-look` set where it is and its shape.
- On a phone, the bar is one line. The links, the person and "Sign out" are in the menu. Short links no longer stay along the top.
- The phone's menu opens over the page, pushes it down, or fills the screen: `menu="over"`, `"push"` or `"full"`.
- A part of a page can run from edge to edge: `data-ubc-band`, or `data-ubc-band="wide"`.

**Good to know**

- On a phone, links in the header keep its colour, whatever the page says about links. `--ubc-header-text` changes it. Set it also on a link that has its own background.
- With text at 200%, more pages get the phone's bar.
- The server must check the length of an answer too. In Chrome and Edge, a very long text of some rare signs is slow to show. For a card, 500 characters is enough.
- The docs show a page without `ubc-app`. They say how to style our elements: never the inside of one, but its `--ubc-` values.

**Known limits**

- From 768 px, a full bar with your own thing and many links can take two lines.
- In a long full-screen menu, Close scrolls away with the name.
- With `html, body { height: 100% }` and `body { overflow-x: hidden }`, the full-screen menu sends the page to the top when it opens.

**Tested**

- Automatic tests in Chromium, Firefox and WebKit.
- We also looked at the pages on a real projector and a real phone.

**Not tested**

- A real screen reader, the real Safari, and a Windows contrast theme.
- We do not claim that the elements conform to WCAG. See `docs/accessibility.html`.

## 0.1.0 {#v0-1-0}

Released on 2026-12-23. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.1.0).

The first release. The elements are the same as in 0.1.0-rc.1.

- Eight elements: `ubc-app`, `ubc-stage`, `ubc-chart`, `ubc-cards`, `ubc-table`, `ubc-message`, `ubc-choice` and `ubc-writing`.
- An AI agent starts with `SKILL.md`. `GUIDE.md` has a section on each element. The documentation for people is in `docs/`.

**Tested**

- Automatic tests in Chromium, Firefox and WebKit.
- We also looked at the pages on a real projector and a real phone.

**Not tested**

- A real screen reader, the real Safari, and a Windows contrast theme.
- We do not claim that the elements conform to WCAG. See `docs/accessibility.html`.

## 0.1.0-rc.1 {#v0-1-0-rc-1}

Released on 2026-12-23, as a pre-release. [The notes on GitHub](https://github.com/richardtape/ubc-web-components/releases/tag/v0.1.0-rc.1).

A first look at 0.1.0, before it went to npm. It was not on npm: people installed it from the page of the release. Names and settings could still change before 0.1.0.

- Eight elements: `ubc-app`, `ubc-stage`, `ubc-chart`, `ubc-cards`, `ubc-table`, `ubc-message`, `ubc-choice` and `ubc-writing`.
- An AI agent starts with `SKILL.md`. `GUIDE.md` has a section on each element. The documentation for people is in `docs/`.

**Tested**

- 3,369 automatic tests passed in Chromium, Firefox and WebKit.
- We also looked at the pages on a real projector and a real phone.

**Not tested**

- A real screen reader, the real Safari, and a Windows contrast theme.
- We do not claim that the elements conform to WCAG. See `docs/accessibility.html`.

# Accessibility

This page shows what was checked for each element, and in which version. We build and test the elements against WCAG 2.2, levels A and AA.

We do not claim that the elements conform to WCAG. We also do not claim it for an app that uses them. Our accessibility tester did not check the elements by hand yet. Until then, the tests of a program are most of what we know.

## The checks of each element

The current version is **0.5.0**. A number in the table is the version that was checked.

The code that all elements share changed after version 0.5.0. It is in `src/base.ts`, `src/language.ts` and `src/theme.css`. That change makes no result old, so read the results with it in mind.

| Element | Automated | Expert, keyboard | Expert, screen reader | Phone |
|---|---|---|---|---|
| [App frame](ubc-app.md) `ubc-app` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Projector page](ubc-stage.md) `ubc-stage` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Bar chart](ubc-chart.md) `ubc-chart` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Cards](ubc-cards.md) `ubc-cards` | ↻ Changed since 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Table](ubc-table.md) `ubc-table` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Message](ubc-message.md) `ubc-message` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Choice](ubc-choice.md) `ubc-choice` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Writing](ubc-writing.md) `ubc-writing` | ✓ Passed 0.5.0 | – Not yet | – Not yet | ✓ Passed 0.5.0 |
| [Conversation](ubc-chat.md) `ubc-chat` | ✓ Passed 0.5.0 | – Not yet | – Not yet | ↻ Changed since 0.3.0 |
| [Citation](ubc-cite.md) `ubc-cite` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Actions menu](ubc-menu.md) `ubc-menu` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Notes on a text](ubc-notes.md) `ubc-notes` | ✓ Passed 0.5.0 | – Not yet | – Not yet | ✓ Passed 0.5.0 |
| [Long list](ubc-pick.md) `ubc-pick` | ✓ Passed 0.5.0 | – Not yet | – Not yet | ✓ Passed 0.5.0 |
| [Plot](ubc-plot.md) `ubc-plot` | ✓ Passed 0.5.0 | – Not yet | – Not yet | ✓ Passed 0.5.0 |
| [AI text](ubc-prose.md) `ubc-prose` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Question](ubc-question.md) `ubc-question` | ↻ Changed since 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Spoken answer](ubc-record.md) `ubc-record` | ↻ Changed since 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Sources](ubc-sources.md) `ubc-sources` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Dictation](ubc-speak.md) `ubc-speak` | ↻ Changed since 0.5.0 | – Not yet | – Not yet | – Not yet |
| [Timer](ubc-timer.md) `ubc-timer` | ✓ Passed 0.5.0 | – Not yet | – Not yet | ↻ Changed since 0.3.0 |
| [Chat message](ubc-turn.md) `ubc-turn` | ✓ Passed 0.5.0 | – Not yet | – Not yet | – Not yet |
| [File upload](ubc-upload.md) `ubc-upload` | ↻ Changed since 0.5.0 | – Not yet | – Not yet | ↻ Changed since 0.3.0 |

## What each state means

- **Passed**: the check passed in that version. The code of the element itself did not change since. The code that all elements share can be newer, and a line above the table says so.
- **Changed since**: the check passed in that version, and the code of the element changed later. The build finds this by itself. Someone must check it again.
- **Problem**: the check found a problem. [Each result](#results) says what. It stays until someone checks the element again.
- **Not yet**: nobody did this check.

## Who checks

- **Automated**: a program does the tests below, in three browsers. We write this result only after all tests passed for a version.
- **Expert, keyboard** and **Expert, screen reader**: our accessibility tester uses the element by hand. No element has such a result yet.
- **Phone**: a person uses the element on a real phone.

## Each result

The results are in the file `accessibility/results.json` of the repository. `npm run accessibility` adds one, and lists what to check again.

| Element | Check | Result | Version | Date | Who | With | More |
|---|---|---|---|---|---|---|---|
| Writing `ubc-writing` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project |  | One person tried the tools of the writing box on a real phone, and not the rest of it. The phone and its browser are not on record. The date is that of the release, in UTC. |
| Long list `ubc-pick` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project |  | One person tried it on a real phone. The phone and its browser are not on record. The date is that of the release, in UTC. |
| Plot `ubc-plot` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project |  | One person tried it on a real phone. The phone and its browser are not on record. The date is that of the release, in UTC. |
| Notes on a text `ubc-notes` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project |  | One person tried it on a real phone. The phone and its browser are not on record. The date is that of the release, in UTC. |
| Writing `ubc-writing` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| File upload `ubc-upload` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Chat message `ubc-turn` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Timer `ubc-timer` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Table `ubc-table` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Projector page `ubc-stage` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Dictation `ubc-speak` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Sources `ubc-sources` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Spoken answer `ubc-record` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Question `ubc-question` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| AI text `ubc-prose` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Plot `ubc-plot` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Long list `ubc-pick` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Notes on a text `ubc-notes` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Message `ubc-message` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Actions menu `ubc-menu` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Citation `ubc-cite` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Choice `ubc-choice` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Conversation `ubc-chat` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Bar chart `ubc-chart` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Cards `ubc-cards` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| App frame `ubc-app` | Automated | Passed | 0.5.0 | 2026-12-26 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Timer `ubc-timer` | Phone | Passed | 0.3.0 | 2026-12-25 | a person of the project |  | One person tried it on a real phone. The phone and its browser are not on record. The date is that of the release, in UTC. |
| File upload `ubc-upload` | Phone | Passed | 0.3.0 | 2026-12-25 | a person of the project |  | One person tried it on a real phone. The phone and its browser are not on record. The date is that of the release, in UTC. |
| Conversation `ubc-chat` | Phone | Passed | 0.3.0 | 2026-12-25 | a person of the project |  | One person tried it on a real phone. The phone and its browser are not on record. The date is that of the release, in UTC. |

## What we tested, and how

A program opens the pages in Chromium, Firefox and WebKit on a computer, and does each test again after a change. It does these things:

- It runs the axe checker, with its rules for WCAG 2.2 A and AA, on each example and on each page of this documentation. It does so in light and in dark, wide and at 320 px.
- It uses the elements with the keyboard, and looks for the focus ring.
- It measures contrast, also in the states that axe does not see. It measures the size of what a person presses.
- It makes the window 320 px wide, and sets the text spacing of WCAG 1.4.12.
- It makes the window of a projector page as small as a zoom does. All words then become at least two times as large.
- It reads the names, the roles and the announcements that a browser gives to a screen reader.
- It sends messages in a conversation, and compares each announcement with the words that we planned.
- It blocks the script, and looks if the words and the forms still work.
- In Chromium and Firefox, it uses the setting for forced colours.

An AI agent also reviewed the elements against each rule of WCAG 2.2 A and AA. We corrected the faults that it found.

## What we did not test

- A real screen reader, such as NVDA, JAWS, VoiceOver or TalkBack.
- A real tablet, and the zoom and the voice control of a phone. One person tried the frame, the chat, the upload, the timer, the tools of `ubc-writing`, `ubc-notes`, `ubc-pick` and `ubc-plot` on a real phone. Nobody tried the other parts there.
- A real voice on a phone. One person tried `ubc-record` and `ubc-speak` with a real microphone on a laptop.
- The real Safari. WebKit is the engine of Safari, but it is not the same program.
- A Windows contrast theme. We used only the same setting in a test browser.
- A check by hand of our accessibility tester, with a keyboard and with a real screen reader.

## What we know is not perfect

- The words that the elements add are in English, and most parts say so with `lang="en"`. Some names have our words and your words together. These are the orders in the “Sort by” list, and the names of the Hide and Show buttons. HTML cannot give such a name two languages.
- The names of the landmarks of `ubc-app`, such as “Main”, have the language of your page. Write `aside-name` in that language.
- Chromium can tell a screen reader that a required choice is invalid before the person answers.
- The browser writes some messages itself, in the language of the browser.

## What your app must do

The elements cannot do these things for you:

- Say the language of the page: `<html lang="en">`. Write `lang` on words in another language too. [Cards](ubc-cards-build.md#smallest) and [charts](ubc-chart-build.md#rows) take it in their data.
- Give each page its own `<title>`, and one `<h1>` that says what the page is for.
- Say in words what is required, before the first question. [ubc-choice](ubc-choice-build.md#required) shows how.
- Add a Pause button when the data of a page changes by itself. [The live chart](ubc-chart-build.md#rows) has one to copy.
- Let a person check and correct the answers before they send a quiz or a grade.
- Give each picture a text that says what it shows.
- Do not set a time limit, or let the person make it longer.
- Choose the two colours of a band, or of your thing in the bar, so that people can read them in light and in dark.
- Check your own colours with [check-theme](themes.md).
- Try each page with a keyboard only, with a zoom of 400%, and with a screen reader.

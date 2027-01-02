# Accessibility

This page shows what was checked for each element, and in which version. We build and test the elements against WCAG 2.2, levels A and AA.

We do not claim that the elements conform to WCAG. We also do not claim it for an app that uses them. Our accessibility tester did not check the elements by hand yet. Until then, programmatic tests, which do not capture all of the potential conformance issues, are reported in the “Automated” column.

## The checks of each element {#checks}

The current version is **0.8.0**. A number in the table is the version that was checked.

The code that all elements share changed after version 0.5.0. It is in `src/base.ts`, `src/language.ts` and `src/theme/`. That change makes no result old, so read the results with it in mind.

| Element | Automated | Expert, keyboard | Expert, screen reader | Phone |
|---|---|---|---|---|
| <a id="check-ubc-app"></a>[App frame](ubc-app.md) `ubc-app` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.2.0 |
| <a id="check-ubc-stage"></a>[Projector page](ubc-stage.md) `ubc-stage` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-table"></a>[Table](ubc-table.md) `ubc-table` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-choice"></a>[Choice](ubc-choice.md) `ubc-choice` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-writing"></a>[Writing](ubc-writing.md) `ubc-writing` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.5.0 |
| <a id="check-ubc-cards"></a>[Cards](ubc-cards.md) `ubc-cards` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-chart"></a>[Bar chart](ubc-chart.md) `ubc-chart` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-chat"></a>[Conversation](ubc-chat.md) `ubc-chat` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.3.0 |
| <a id="check-ubc-cite"></a>[Citation](ubc-cite.md) `ubc-cite` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-diagram"></a>[Diagrams](ubc-diagram.md) `ubc-diagram` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-flashcards"></a>[Flashcards](ubc-flashcards.md) `ubc-flashcards` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-formula"></a>[Maths and chemical equations](ubc-formula.md) `ubc-formula` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-menu"></a>[Actions menu](ubc-menu.md) `ubc-menu` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-message"></a>[Message](ubc-message.md) `ubc-message` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-molecule"></a>[Molecules](ubc-molecule.md) `ubc-molecule` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-notes"></a>[Notes on a text](ubc-notes.md) `ubc-notes` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.5.0 |
| <a id="check-ubc-pick"></a>[Long list](ubc-pick.md) `ubc-pick` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.5.0 |
| <a id="check-ubc-plot"></a>[Plot](ubc-plot.md) `ubc-plot` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.5.0 |
| <a id="check-ubc-prose"></a>[AI text](ubc-prose.md) `ubc-prose` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-question"></a>[Question](ubc-question.md) `ubc-question` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-record"></a>[Spoken answer](ubc-record.md) `ubc-record` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-sources"></a>[Sources](ubc-sources.md) `ubc-sources` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-speak"></a>[Dictation](ubc-speak.md) `ubc-speak` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-timer"></a>[Timer](ubc-timer.md) `ubc-timer` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.3.0 |
| <a id="check-ubc-turn"></a>[Chat message](ubc-turn.md) `ubc-turn` | ✓ Passed 0.8.0 | – Not yet | – Not yet | – Not yet |
| <a id="check-ubc-upload"></a>[File upload](ubc-upload.md) `ubc-upload` | ✓ Passed 0.8.0 | – Not yet | – Not yet | ↻ Changed since 0.3.0 |

## What each state means {#states}

- **Passed**: the check passed in that version. The code of the element itself did not change since. The code that all elements share can be newer, and a line above the table says so.
- **Changed since**: the check passed in that version, and the code of the element changed later. The build finds this by itself. Someone must check it again.
- **Problem**: the check found a problem. [Each result](#results) says what. It stays until someone checks the element again.
- **Not yet**: nobody did this check.

## Who checks {#who}

- **Automated**: a program does the tests below, in three browsers. We write this result only after all tests passed for a version.
- **Expert, keyboard** and **Expert, screen reader**: our accessibility tester uses the element by hand. No element has such a result yet.
- **Phone**: a person uses the element on a real phone.

## Each result {#results}

The results are in the file `accessibility/results.json` of the repository. `npm run accessibility` adds one, and lists what to check again.

| Element | Check | Result | Version | Date | Who | With | More |
|---|---|---|---|---|---|---|---|
| Writing `ubc-writing` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| File upload `ubc-upload` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Timer `ubc-timer` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Table `ubc-table` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Projector page `ubc-stage` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Dictation `ubc-speak` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Spoken answer `ubc-record` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Question `ubc-question` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Plot `ubc-plot` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Long list `ubc-pick` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Notes on a text `ubc-notes` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Molecules `ubc-molecule` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Message `ubc-message` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Actions menu `ubc-menu` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Maths and chemical equations `ubc-formula` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Flashcards `ubc-flashcards` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Diagrams `ubc-diagram` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Choice `ubc-choice` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Bar chart `ubc-chart` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Cards `ubc-cards` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| App frame `ubc-app` | Automated | Passed | 0.8.0 | 2027-01-02 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.7.1 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.7.1 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.7.1 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.7.1 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.7.1 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Writing `ubc-writing` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| File upload `ubc-upload` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Timer `ubc-timer` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Table `ubc-table` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Projector page `ubc-stage` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Dictation `ubc-speak` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Spoken answer `ubc-record` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Question `ubc-question` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Plot `ubc-plot` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Long list `ubc-pick` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Notes on a text `ubc-notes` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Message `ubc-message` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Actions menu `ubc-menu` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Flashcards `ubc-flashcards` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Choice `ubc-choice` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Bar chart `ubc-chart` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Cards `ubc-cards` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| App frame `ubc-app` | Automated | Passed | 0.7.0 | 2027-01-01 | program | Chromium, Firefox, WebKit |  |
| Writing `ubc-writing` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| File upload `ubc-upload` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Timer `ubc-timer` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Table `ubc-table` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Projector page `ubc-stage` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Dictation `ubc-speak` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Spoken answer `ubc-record` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Question `ubc-question` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Plot `ubc-plot` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Long list `ubc-pick` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Notes on a text `ubc-notes` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Message `ubc-message` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Actions menu `ubc-menu` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Flashcards `ubc-flashcards` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Choice `ubc-choice` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Bar chart `ubc-chart` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Cards `ubc-cards` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| App frame `ubc-app` | Automated | Passed | 0.6.0 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Writing `ubc-writing` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| File upload `ubc-upload` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Timer `ubc-timer` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Table `ubc-table` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Projector page `ubc-stage` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Dictation `ubc-speak` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Spoken answer `ubc-record` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Question `ubc-question` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Plot `ubc-plot` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Long list `ubc-pick` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Notes on a text `ubc-notes` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Message `ubc-message` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Actions menu `ubc-menu` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Choice `ubc-choice` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Bar chart `ubc-chart` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Cards `ubc-cards` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| App frame `ubc-app` | Automated | Passed | 0.5.6 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Writing `ubc-writing` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| File upload `ubc-upload` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Timer `ubc-timer` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Table `ubc-table` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Projector page `ubc-stage` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Dictation `ubc-speak` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Spoken answer `ubc-record` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Question `ubc-question` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Plot `ubc-plot` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Long list `ubc-pick` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Notes on a text `ubc-notes` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Message `ubc-message` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Actions menu `ubc-menu` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Choice `ubc-choice` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Bar chart `ubc-chart` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Cards `ubc-cards` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| App frame `ubc-app` | Automated | Passed | 0.5.5 | 2026-12-31 | program | Chromium, Firefox, WebKit |  |
| Writing `ubc-writing` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| File upload `ubc-upload` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Timer `ubc-timer` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Table `ubc-table` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Projector page `ubc-stage` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Dictation `ubc-speak` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Spoken answer `ubc-record` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Question `ubc-question` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Plot `ubc-plot` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Long list `ubc-pick` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Notes on a text `ubc-notes` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Message `ubc-message` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Actions menu `ubc-menu` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Choice `ubc-choice` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Bar chart `ubc-chart` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Cards `ubc-cards` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| App frame `ubc-app` | Automated | Passed | 0.5.4 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Writing `ubc-writing` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| File upload `ubc-upload` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Chat message `ubc-turn` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Timer `ubc-timer` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Table `ubc-table` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Projector page `ubc-stage` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Dictation `ubc-speak` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Sources `ubc-sources` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Spoken answer `ubc-record` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Question `ubc-question` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| AI text `ubc-prose` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Plot `ubc-plot` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Long list `ubc-pick` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Notes on a text `ubc-notes` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Message `ubc-message` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Actions menu `ubc-menu` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Citation `ubc-cite` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Choice `ubc-choice` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Conversation `ubc-chat` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Bar chart `ubc-chart` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Cards `ubc-cards` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| App frame `ubc-app` | Automated | Passed | 0.5.3 | 2026-12-30 | program | Chromium, Firefox, WebKit |  |
| Writing `ubc-writing` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| File upload `ubc-upload` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Chat message `ubc-turn` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Timer `ubc-timer` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Table `ubc-table` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Projector page `ubc-stage` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Dictation `ubc-speak` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Sources `ubc-sources` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Spoken answer `ubc-record` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Question `ubc-question` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| AI text `ubc-prose` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Plot `ubc-plot` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Long list `ubc-pick` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Notes on a text `ubc-notes` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Message `ubc-message` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Actions menu `ubc-menu` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Citation `ubc-cite` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Choice `ubc-choice` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Conversation `ubc-chat` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Bar chart `ubc-chart` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Cards `ubc-cards` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| App frame `ubc-app` | Automated | Passed | 0.5.2 | 2026-12-29 | program | Chromium, Firefox and WebKit, with Playwright 1.66 | The whole suite passed for this version. |
| Writing `ubc-writing` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project | Safari on an iPhone | One person tried the tools of the writing box on a real phone, and not the rest of it. The date is that of the release, in UTC. |
| Long list `ubc-pick` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project | Safari on an iPhone | One person tried it on a real phone. The date is that of the release, in UTC. |
| Plot `ubc-plot` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project | Safari on an iPhone | One person tried it on a real phone. The date is that of the release, in UTC. |
| Notes on a text `ubc-notes` | Phone | Passed | 0.5.0 | 2026-12-27 | a person of the project | Safari on an iPhone | One person tried it on a real phone. The date is that of the release, in UTC. |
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
| Timer `ubc-timer` | Phone | Passed | 0.3.0 | 2026-12-25 | a person of the project | Safari on an iPhone | One person tried it on a real phone. The date is that of the release, in UTC. |
| File upload `ubc-upload` | Phone | Passed | 0.3.0 | 2026-12-25 | a person of the project | Safari on an iPhone | One person tried it on a real phone. The date is that of the release, in UTC. |
| Conversation `ubc-chat` | Phone | Passed | 0.3.0 | 2026-12-25 | a person of the project | Safari on an iPhone | One person tried it on a real phone. The date is that of the release, in UTC. |
| App frame `ubc-app` | Phone | Passed | 0.2.0 | 2026-12-25 | a person of the project | Safari on an iPhone | One person tried it on a real phone. The date is that of the release, in UTC. |

## What we tested, and how {#tested}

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

## What we did not test {#not}

- A real screen reader, such as NVDA, JAWS, VoiceOver or TalkBack.
- A real tablet, and the zoom and the voice control of a phone. One person tried the frame, the chat, the upload, the timer, the tools of `ubc-writing`, `ubc-notes`, `ubc-pick` and `ubc-plot` on a real phone. It was an iPhone with Safari. Nobody tried the other parts there.
- A real voice on a phone. One person tried `ubc-record` and `ubc-speak` with a real microphone on a laptop.
- The real Safari. WebKit is the engine of Safari, but it is not the same program.
- A Windows contrast theme. We used only the same setting in a test browser.
- A check by hand of our accessibility tester, with a keyboard and with a real screen reader.

## What we know is not perfect {#known}

- The words that the elements add are in English, and most parts say so with `lang="en"`. Some names have our words and your words together. These are the orders in the “Sort by” list, and the names of the Hide and Show buttons. HTML cannot give such a name two languages.
- The names of the landmarks of `ubc-app`, such as “Main”, have the language of your page. Write `aside-name` in that language.
- Chromium can tell a screen reader that a required choice is invalid before the person answers.
- The browser writes some messages itself, in the language of the browser.

## What your app must do {#you}

The elements cannot do some things for you, such as the language of the page and a title for each page. [Accessibility in your app](accessibility-app.md) lists them.

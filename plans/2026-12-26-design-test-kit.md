# A test kit for the accessibility expert: the design

Status: Rich liked the idea on 2026-12-26. This page waits for a yes, and for what the expert says about the sample sheet.

## Why
Programs check the elements today. They cannot say if a page makes sense to someone who hears it. The team has an expert tester. The kit makes each hour of that person count, and gives the accessibility page of the docs results that are true.

**Goals**
- The expert can start in minutes, with no install and no question to us.
- A check of one element is short, and stands alone. Any order works.
- A result says the version, so an old one cannot look current.
- The expert's own judgement comes first. The sheet is a help, not a fence.

**Not in this step:** mending what the expert finds, a claim about WCAG, and tests with students.

**It fails if** the expert spends the time on our paperwork, or if we ask only for what we already know.

## Approaches
| | What | For | Against |
|---|---|---|---|
| A | One long script, as `plans/screen-reader-test.md` | Every run is the same | Tiring, soon old, and covers seven examples |
| **B** | **A short sheet for each element: tasks and questions, then free exploring** | Small pieces, the same questions each time, room for judgement | 25 sheets to keep true |
| C | No script: "try it, and tell us" | Best use of an expert | Nobody knows what was not tried |

B is the recommendation.

## The sheet
Each has the same five parts, on one page:
1. **What it is for**, in one sentence, and the version.
2. **Tasks**: three to six things that a student or an instructor does, each with a link to the page that opens.
3. **Questions** for each task, such as "Do you know that your answer was not sent?" They ask what the person understood. What we expect to be spoken is folded away below, so that it does not lead the ear.
4. **Explore**: five minutes with no plan. What annoyed you?
5. **The result**: passed, or the problems. For each problem: what you did, what happened, and how bad it is (it stops a person, it slows a person, or it is small).

Two parts of the sheet are separate results, as on the accessibility page: **keyboard** and **screen reader**.

## The order
First what a student cannot avoid, and what loses work when it fails:
1. `ubc-choice`, `ubc-writing`, `ubc-question`, `ubc-upload`, `ubc-timer`
2. `ubc-app`, `ubc-message`, `ubc-table`, `ubc-chat`, `ubc-record`, `ubc-speak`
3. All others

After that, `npm run accessibility` lists what changed since its last check.

## With what
The expert chooses. We propose NVDA with Firefox or Chrome first, then VoiceOver on an iPhone. The result says which one it was. One pair is enough for "passed" in the table, and the page of the element lists them all.

## The address
The expert needs the examples at an address that opens on any computer and phone. A screen reader must meet the page itself, not a page in a frame. So the kit needs the docs online, or a copy at an address that only the expert knows. **This is the one thing that holds the start.**

## How a result comes in
In any way that suits the expert: a message, a document, a call. Someone of the team or an agent puts it in `accessibility/results.json`, in the words of the expert, and reads it back to the expert before it is public. The file has the role, never the name.

A problem becomes an issue on GitHub, with a test that fails first. The state "known problem" stays until the expert, or a test that the expert agreed to, says that it is gone.

## Where it lives
The source is one file for each element in `accessibility/sheets/`, and `npm run docs` makes the pages. Tests check that each element has a sheet with its five parts, that each link opens an example, and that what we expect to be spoken is what the browser gives today. So a sheet cannot go old in silence.

## Order of work
1. The expert reads the sample sheet, and says what to change.
2. The first five sheets, and one real session with one of them.
3. Mend the kit after that session. Then the other sheets, which can be written at the same time.

It uses the accessibility page and the results file of step 3, so the sheets can be written now, and the pages come after that step.

## To ask the expert
- Which screen readers, browsers and phones do you use?
- Do you like tasks, or do you prefer to explore first?
- What do you need from us to begin?

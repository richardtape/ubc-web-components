# Split `ubc-upload`: the design for step 2

Status: Rich approved it on 2026-12-26, to be done in one phase. Nothing here is built. It starts when step 1 is done.

## Why
`src/elements/upload.ts` has about 1,350 lines of code and six jobs. Nobody can hold it in mind, so each change is a risk. It protects the files of students, so it must be easy to understand and to test. It is also the trial: the other 19 large files follow the way that works here.

Rich, on 2026-12-26: more bytes are fine. "Let's just make it easier to maintain, test, and understand."

**Goals**
- Each file has one job that a sentence can say.
- The sending and the form have tests that call them, with no page and no cutting of source code.
- A new developer finds the right file from its name.
- `ubc-upload` leaves both lists of old faults: sizes and functions.

**Not in this step:** new features, a new look, a change of the HTML, of a setting, an event or a word. `theme.css` and the other large files.

**It fails if** a person or an app notices any difference, or if one hard file becomes eight files that nobody can follow.

## Approaches
| | What | For | Against |
|---|---|---|---|
| **A** | **A small element, and a part for each job** | Each part can be read and tested alone | The most work; the sending is delicate |
| B | Move only words, places and drawing | Quick and safe | The hardest code stays together, in a large file |
| C | A chain of classes that extend each other | The code moves almost as it is | A reader must know all of them at once, and `#` members cannot be shared |

Rich chose A on 2026-12-26, all of it in one phase.

## The files
| File | Its one job |
|---|---|
| `src/elements/upload.ts` | The settings, the events, the life of the element, and the wires between the parts |
| `src/upload/words.ts` | Our words, those of the app, and the sentence for each state |
| `src/upload/rows.ts` | The decisions about files, with no page. It is `src/upload-rows.ts` of today |
| `src/upload/places.ts` | Reads the page: the inputs, the limits and the list of the app |
| `src/upload/list.ts` | Owns the files: adds, replaces and removes them |
| `src/upload/sending.ts` | Owns one run: what goes next, a lost connection, and the one try by itself |
| `src/upload/form.ts` | Owns one press: all uploads of the form, what is missing, and the last step |
| `src/upload/post.ts` | What goes in a post, and what comes out of it. It is `src/upload-form.ts` of today |
| `src/upload/voice.ts` | What a screen reader hears, and when |
| `src/upload/draw.ts` and `src/upload/line.ts` | The place with its button, and the line of one file |
| `src/upload/looks.ts` | The styles. It is `src/upload-looks.ts` of today |

`src/send-file.ts` and `src/clean-photo.ts` stay where they are. They know nothing of the element.

## How the parts work together
- **One owner for each fact.** Only `list.ts` changes the list of files. Only `sending.ts` knows if a run goes on or is held. Only `form.ts` knows if a press waits. The others ask.
- **One direction.** The element makes the parts and gives each one a small typed object with what it needs, as `src/record/look.ts` does. A part never imports the element, and no two parts import each other in a ring.
- **Drawing decides nothing.** It gets the state, and shows it. A press on a button calls one function that it got.
- **The map stays.** The comment "One press, from start to end" is the best explanation of this element. It moves to the top of `sending.ts`, with the name of the file for each step.
- No function has more than 60 lines or 15 paths, and no `? :` is directly inside another.

## Tests
- Every test of today stays, and means the same: about 260 in 12 files.
- `tests/upload-form-rules.spec.ts` cuts the source of the element with patterns, to run it in Node. The format of step 1 already broke that once. It will import `list.ts`, `sending.ts` and `form.ts` instead. Its 25 stories stay.
- For each part that moves, take out one rule at a time in a copy, and see a test fail. Where none fails, write the test before the part moves.
- The words of the app (`words`), the order of the events and what a screen reader hears are compared before and after.

## Order
It is one phase. Each step is a commit that passes all upload tests in Chromium, so a fault is easy to trace. After steps 3 and 5, they run in three browsers.

1. Move the three files that are apart already: `rows.ts`, `post.ts`, `looks.ts`.
2. `words.ts` and `places.ts`.
3. `voice.ts`, `draw.ts` and `line.ts`.
4. The tests for `list.ts`, `sending.ts` and `form.ts`, against the code of today.
5. `list.ts`, then `sending.ts`, then `form.ts`.
6. The whole suite, a fresh reader, and the way of work for the next 19 files in `STANDARDS.md`. At the end, Rich sees a page with all four layouts.

These steps depend on each other, so one builder does them. What can run at the same time: the search for rules that no test guards, and the review of the step before. After the trial, the other files can go at the same time, one builder for each.

## Size
`upload.js` has 17,498 of its 17,500 bytes. Its new limit goes just above its real size at the end, with the reason.

## Risks
- **An answer that comes late.** The order of small steps matters when a file is removed while it is sent. The stories in Node guard this, so they come before the move.
- **Safari and the focus.** Some lines are there for one browser. Each keeps its comment, and moves with its code.
- **Two uploads in one form** know of each other today through private members. They will meet in `form.ts`, through a small public type that apps do not see in the reference.

It is done when `npm run check` and the whole suite pass, the docs and the reference are the same as before, and `limits.js` and the list of known faults have no line about upload.

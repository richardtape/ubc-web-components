# Running a Class Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Status: written 2026-12-22 and approved by Rich the same day. Nothing here is built.** It starts after `0.1.0`. Task 0 checks it against `0.1.0` first.

**Goal:** The five things a class app needs around its questions: booking a time, joining from the back row, handing in files, showing where a person is, and keeping time fairly.

**Architecture:** The server decides everything, and every action is an ordinary form post. Two things become new elements, because a browser alone does them badly: `ubc-upload` and `ubc-timer`. The other three are HTML patterns with styles in `theme.css`: times use `ubc-choice`, steps are an ordered list, and the join code is a picture that the app's server draws with a function from this package.

**Tech Stack:** As `plans/web-components.md`. New **test-only** packages: `jsqr` 1.4.0 (Apache-2.0), `zxing-wasm` 3.1.9 (MIT) and `uqr` 0.1.3 (MIT). Nothing new at run time.

**Spec:** this file, and `plans/web-components.md`: its *Design guidance*, *Global Constraints* and *What Rich added* bind every task here.

## Who this is for

| App | What it uses |
|---|---|
| Office-hour bookings | Time slots, a message, a table for the instructor |
| Sign-up for field trips | Time slots with places, steps |
| An assignment hand-in | Upload, steps, a table for the instructor |
| A live poll that a class joins | Join code, stage, chart, timer |
| A timed group activity | Timer on a stage, join code |

## What is an element, and what is not

| Need | What we make | Why | In the core script |
|---|---|---|---|
| Time slots | A pattern on `ubc-choice`, and one new property on it | Radio buttons already do the work. A second element would copy `ubc-choice` | 0.5 KB |
| Join by QR code | `joinCode()`, a function for the server, and the class `join` | A picture in the page needs no script, and the browser gets no encoder | 0 |
| File upload | **`ubc-upload`** | Progress, retry and removing one file need a script | 3 KB |
| Timer | **`ubc-timer`** | It must tick and must speak at a sensible rate | 2 KB |
| Steps | The class `steps` | An ordered list says it all | 0 |

Sizes are budgets, compressed. The total is **5.5 KB**. On 2026-12-22, base, app, stage and chart were 13.3 KB together, and the unfinished choice and writing about 7 KB. Two other plans want room in the same 40 KB: Task 0 adds them up.

## What we know (checked 2026-12-22)

| Fact | How we know |
|---|---|
| A small QR encoder (byte mode, level M, versions 1 to 10) is about 2.2 KB compressed. Two decoders read all 213 test addresses. Its squares were the same as `uqr`'s in 184 of 184 cases | Written and run in Node 24 |
| Light squares on a dark ground failed in both decoders, unless zxing was told to look for them | Same run |
| The strict policy blocks a picture from `blob:` or `data:`. An SVG inside the page, and one from the same site, both show | Chromium 160, Firefox 162, WebKit 27.2, headless |
| `XMLHttpRequest` reports sending progress under the policy. A script can take one file out of an input with `DataTransfer` | Same browsers |
| `createImageBitmap`, a canvas and `toBlob` make a copy of a JPEG with no hidden details, under the policy | Same browsers, with one made-up detail in the file |
| A clock that ticks in a stage makes the stage measure itself again each second, unless it draws in its own shadow root **and** keeps its width | Same browsers, with the stage of `3bc94b9` |
| British Columbia stopped changing its clocks in 2026 and stays at UTC−7. The time zone data learned this in release 2026b, which starts it on 2026-11-01. **A phone or server with older data shows Vancouver times an hour wrong each winter** | [IANA 2026b](https://www.iana.org/time-zones/releases/2026b), [BC government](https://www2.gov.bc.ca/gov/content/governments/celebrating-british-columbia/daylight-saving-time). Node 24.22.2 here has 2026e and is right |
| Manifest stops a request over **10 MiB**, all files together. An app has a read-only disk and 16 MB of `/tmp`, and we found no file store. The course-materials plan keeps files in the app's own Mongo (GridFS) | `manifest`: `routing/caddy.ts:217`, `runtime/docker/hardening.ts:25`, `2026-12-21-course-materials.md` |

**Not checked:** a real phone, camera, projector or screen reader; a laptop that sleeps; how an iPhone converts its photos; Safari on an iPhone; the time zone data in Manifest's own Node image; the Mongo rules below against a real Mongo.

## Decisions for Rich

> **Approved 2026-12-22.** Rich: *"yes to all the recommendations in the three plans"*. D1 to D6 stand as recommended. Building starts after `0.1.0` is finished, with Task 0.

| | Question | Recommended | What it costs |
|---|---|---|---|
| **D1** | Order: times, join code, upload, timer, steps? | Yes. **If there is time for only one, build time slots**: two of the five apps need it, it is the cheapest, and "two people, one place" is easy to get wrong | Upload, the hardest, comes third |
| **D2** | Two new elements only, and three patterns? | Yes | An agent copies a few more lines of HTML for a booking |
| **D3** | Our own QR encoder, run on the app's server | Yes. It keeps "no dependency", and the page works without a script | About 150 lines to look after. The other way is `uqr`, and one dependency |
| **D4** | `ubc-upload` and `ubc-timer`: one narrow exception to "no network request of any kind" | Yes, for upload alone: it sends to the form's own address, and only when a person presses the button. The timer asks the page for the time by an event | One sentence changes in *Global Constraints* |
| **D5** | Remove hidden details, such as where a photo was taken, on the phone before it is sent (`clean-photos`) | Yes, as a choice for the app, off by default | 0.5 KB, and the photo is saved again, so a little quality |
| **D6** | A quiz with a time limit offers *More time* to everyone by default | Yes. An app that must not offer it says so with `exception="essential"`, and the instructor sets extra time for a person | Some instructors will want the strict form first |

## Global Constraints

All of those in `plans/web-components.md`, and:

- **Every action works as an ordinary form post with no script.** The script adds comfort, never a rule.
- **The server checks again**, whatever the browser checked. Each task lists what.
- **The server writes every date and time in words.** No element formats a date or knows a time zone.
- **Nobody sees who else booked, joined, handed in or has extra time**, except staff. The server never sends it to the page, not even hidden or in a `data-` attribute.
- axe with `wcag2a wcag2aa wcag21a wcag21aa wcag22aa` reports nothing, on every example, in light and dark.
- Examples are complete pages that load `/ui/theme.css` and `/ui/ubc.js`. None names Manifest or needs it. Each fits it: one request under 10 MiB, nothing kept on disk, and a page that works with or without live updates.

### Who sees what

| | The person | Classmates | Staff | The projector |
|---|---|---|---|---|
| A booking | Their own | "Taken" or "2 places left" | Names | Never |
| Joining | That they joined | Nothing | What the app needs | A count, never names |
| Files | Their own | Nothing | Names and files | Never |
| Extra time | Their own end time, with no reason | Nothing | On a page of its own, never the page that is projected | Never |

## Review Focus

1. **Two people take the last place in the same second**, or one person presses twice: one booking each, and the other person hears which times are still free. *(Task 1)*
2. **The sign-in ends while files are being sent**: the page never says a file is stored when it is not. *(Task 3)*
3. **A connection that dies at 90%, then a second try**: one copy of the file, and the other files untouched. *(Task 3)*
4. **A laptop that slept, or a clock an hour wrong**: the timer shows the server's time, and never ends work by itself. *(Task 4)*
5. **An hour that is wrong because of old time zone data**: every page shows the words that the server wrote. *(Task 1)*

## Files

```
src/elements/upload.ts, timer.ts      the two new elements
src/elements/choice.ts                gains the property `unavailable`
src/join.ts                           joinCode(), for a server; exported by src/node.js; never loaded by ubc.js
src/theme.css                         the classes times, join and steps
examples/{times,join,upload,timer,steps}/*.html
examples/class-app/                   one small app: a booking and a hand-in, whole
tests/{times,join,upload,timer,steps}.spec.ts
tests/class-server.ts                 a node:http server with real rules, in memory. Its clock can be set
docs/, SKILL.md                       a page for each; the skill stays under 4,000 characters
```

## Which tasks can run together

Task 0 is first and alone. Then three lanes, each in a worktree: **A** Task 1, then Task 5. **B** Task 2, then Task 4 (both are on the stage). **C** Task 3. The first step of lane A makes `tests/class-server.ts` with no routes, and merges it before B and C begin. Each lane adds its own block to `theme.css` and `index.ts`, so merges are small. Task 6 waits for all of them.

---

### Task 0: Check this plan against `0.1.0`

- [ ] **Step 1:** Read the finished `src/`, `docs/` and `custom-elements.json`. For each name in this plan (`ubc-choice` and its `name`, `kind`, `required`; `ubc-message` and its `kind`; `ubc-table`; the slots `title` and `aside`; `ubc-refit`; `--ubc-stage-size`; `define`, `setText`, `drawEach`, `send`, `warn`; `assetsDir`; `.table-scroll`), write *same* or the new name. Correct this plan.
- [ ] **Step 2:** Check three behaviours of `ubc-choice`: a fieldset inside the fieldset keeps a small heading; a disabled choice is still easy to read; `value` and marks still work with several groups. Add what is missing to Task 1.
- [ ] **Step 3:** Measure the core. Add the budgets of this plan and of the other two. If the sum is over 38 KB, stop and show Rich what could move to a file of its own. Upload goes first, because few pages need it.
- [ ] **Step 4:** Record Rich's answers to D1 to D6 here. **Commit** — `docs: running a class, checked against 0.1.0`

### Task 1: Time slots

> **Changed 2026-12-23.** `plans/design-times.md` holds what Rich chose. Where it differs from this task, it wins: three layouts, `max`, folded taken times, and no instructor pages.

**Files:** Modify `src/elements/choice.ts`, `src/theme.css`; Create `examples/times/{choose,booked,taken,none,offer,who}.html`, `tests/class-server.ts`; Test `tests/times.spec.ts`

**A list of choices, not a calendar grid.** A grid shows mostly empty cells, needs its own arrow keys, and does not fit 320 px. Radio buttons in groups by day already have a keyboard, a name and a form post. A screen reader says the day once, then each time.

**Interfaces — Produces:**
```ts
// ubc-choice gains:
unavailable: { value: string; why: string }[]     // replaces the last list; [] makes all free again
// theme.css: class "times" on a day's fieldset lays its choices in columns of at least --ubc-times-width (8.5rem)
```
```html
<form method="post" action="/bookings">
  <ubc-choice name="slot" required>
    <fieldset>
      <legend><h1>Book a time with Dr. Lee</h1> <small>All times are Vancouver time.</small></legend>
      <fieldset class="times">
        <legend>Thursday 14 January</legend>
        <label><input type="radio" name="slot" value="s71"> 10:00 am <small>15 minutes</small></label>
        <label><input type="radio" name="slot" value="s72" disabled> 10:15 am <small>Taken</small></label>
      </fieldset>
    </fieldset>
  </ubc-choice>
  <button>Book this time</button>
</form>
```
- **One week a page**, with links *Previous week*, *Next week* and *Next free time* (`?week=2027-01-11`). So a page stays short on a phone, and it works without a script. A day with no times is not shown. A week with none uses `ubc-message kind="empty"`.
- **A taken time stays in the list, in words.** A past time is not sent. The person's own booking is first on the page, with *Change* and *Cancel*, and its choice says *Your time*.
- **`unavailable`** is for a page that is open while places fill. It adds the reason to the label and disables the input. **If the person has already chosen that time, the choice stays chosen and enabled**, with its reason. A status message says *"The time you chose, 10:15 am, is now taken. Choose another."* A disabled choice would post nothing, and the person would not know why. Nothing moves, and the focus stays.
- **Times in words.** The server writes the day, the time and the zone: *Vancouver time*, never *PST* or *PDT*. One app uses one clock, 12 or 24 hours, chosen by the instructor. Store the date, the clock time **and the zone name**, because the promise is "10 am in Vancouver". Work out the instant from those three when it is needed. A weekly time repeats by its clock time.
- **A server that is behind:** the documentation gives one line that stops an app whose zone data is old: 18:00 UTC on 2027-01-15 must be 11 am in Vancouver.
- **The instructor** offers times with a plain form: a date, a first and last time, minutes for each, places, and *repeat weekly until*. The next page lists what will be made before it is made. `ubc-table` shows who booked. Taking away a time that somebody booked asks first, and says that the person must be told.

**What the server checks:** the person is signed in; the slot exists, is offered to this class and has not started; a place is free; the person has no other booking on this sheet. All in one write:
```
bookings: { _id: "<sheet>:<person>", place: "<sheet>:<slot>:<n>" }     unique index on place
book or change = update that one document to place n (upsert). A duplicate key on place means n is taken: try the next n.
```
So a change is one write: the old time is kept until the new one is certain. A second press finds its own booking and answers the same page. The sheet can also close at an hour; the server says so.

**When the server says no:** the same page again, with status 409, `ubc-message kind="failed"` at the top (*"Someone else just took 10:15 am. These times are still free."*), the list fresh, and nothing chosen. The person's old booking, if any, is still theirs, and the page says so.

**WCAG 2.2 AA:** 1.3.1 and 4.1.2 (day groups and names, tested in the accessibility tree); 1.4.1 (*Taken* is a word); 1.4.10 (two columns at 320 px, one when the text is large); 2.1.1 (arrows move over free times, Tab leaves); 2.5.8 (each choice at least 44 px high); 3.3.1 and 3.3.3 (the refusal says what is free); 3.3.4 (a booking can be changed or cancelled); 4.1.3 (`unavailable` speaks once, politely, only about the person's own choice). There is no "we hold this for 5 minutes": that is a time limit nobody needs.

- [ ] **Step 0:** Make `tests/class-server.ts`: `startClass({ now?: Date }): Promise<{ url: string; setNow(at: Date): void; close(): Promise<void> }>`. It serves `examples/` and `/ui` under the strict policy, knows a person by a test cookie, and has no routes yet. Commit and merge it, so that the other lanes can begin.
- [ ] **Step 1: Failing tests** in `tests/times.spec.ts`, against that server, whose booking routes this task adds
```ts
test('books, changes and cancels, with the script and without it')
test('30 people post for one place at once: one 303, 29 answers of 409, one booking')
test('the same person posts twice at once: one booking, and both answers show it')
test('a change that fails keeps the old booking')
test('unavailable: a taken time says why, the chosen one stays chosen and is announced once, and the focus stays')
test('a day is a group with a name, and 40 times in 5 days fit 320 px with no sideways scroll')
test('the browser in Asia/Tokyo and in America/Vancouver shows the same words')
test('a past time and a time of another class are refused by the server')
test('no page for a student holds the name of another person')         // searches the whole HTML
```
- [ ] **Step 2: Run** `npx playwright test tests/times.spec.ts` — FAIL. **Step 3: Implement. Step 4: Run** — PASS. **Step 5: Commit** — `feat: booking a time`
- [ ] **Step 6: Show Rich** the booking page on his phone, and the instructor's two pages. His changes come before Task 5.

### Task 2: Joining by QR code

> **The design is in `plans/design-join.md`.** Where it differs from this task, it wins: three layouts for the join page, three for the code during a question, and a picture at the full height of the wall.

**Files:** Create `src/join.ts`, `examples/join/{before,during,dark}.html`; Modify `src/node.js`, `src/theme.css`; Test `tests/join.spec.ts`

**Interfaces — Produces:**
```ts
import { joinCode } from 'ubc-web-components'
joinCode(address: string, label: string): string
// An <svg> as text: black squares on its own white ground, 4 squares of quiet zone, role="img", the label escaped.
// Throws: not an http(s) address; over 213 bytes.
```
```html
<div slot="aside" class="join">
  <!-- the svg from joinCode('https://poll.example.ca/KMPT', 'QR code for poll.example.ca, code KMPT') -->
  <p>Join at <strong>poll.example.ca</strong><br>Code <code>KMPT</code></p>
</div>
```
Named values: `--ubc-join-size` (20vh in the aside, 62vh in the content), `--ubc-join-gap`. A server can also answer the same text as `/join.svg`, for an `<img>`.

- **The words are the main way in. The picture is a help.** The address and the code are always shown in full, in large type. `joinCode` never puts them there itself, so the documentation and SKILL.md show the two together, and a test reads every example for both.
- **Two places.** *Before* the activity, the join page fills the stage (the content slot). *During* it, a small code stays in the `aside` for people who come late.
- **Size.** The usual rule is that a code is at least **one tenth of the distance** to the farthest phone. That is a rule of thumb from makers of QR codes ([Bitly](https://bitly.com/blog/minimum-size-for-qr-code/) gives 10 to 1), not a standard, and we found none for projectors. Our own sum agrees: a phone's 1920 px picture that sees 69° needs about 4 px for each square, so *width = distance × squares ÷ 350*, and a short address has 29 squares. For a picture 4 m wide on the wall, the sum gives:

| Code on a 16:9 stage | Width of its squares | Reads from about |
|---|---|---|
| In the aside, 20vh | 0.35 m | 4 m |
| Filling the stage, 62vh | 1.1 m | 13 m, or farther when the phone zooms |

  So the aside is for the front rows, and the back row uses the join page or the words. **These numbers are worked out, not measured.** Step 6 measures them.
- **A short address makes a larger square.** `poll.example.ca/KMPT` has 29 squares a side; an address of 89 letters has 41. The documentation says: put the code in the path, and nothing else.
- **Always dark on white**, also on a dark stage, because light on dark failed in our decoders. The quiet zone is part of the picture, so no style can take it away.
- **The code.** 4 to 6 letters, without `0 O 1 I L`. Capital or small letters both work. Not a secret: anyone who sees a photo has it. **The server** checks that it exists and is open, limits guesses for each person or browser and not for each address, because a whole room can share one, and ends it with the class. A link for one person never goes on a projector.

**WCAG 2.2 AA:** 1.1.1 (the label says where it goes; the address is also text); 1.4.3 (the words, on light and dark); 1.4.5 (the address is text, not part of the picture); 1.4.10 (picture above words when they do not fit, with an address never cut in a word at 320 px); forced colours (the picture keeps its own black and white with `forced-color-adjust: none`); 1.3.5 and 3.3.2 on the page where a person types the code.

**Without the script:** all of it shows, because the server drew it.

- [ ] **Step 1: Failing tests**
```ts
test('jsqr and zxing both read every length from 10 to 213 bytes, and versions 1 to 10 all occur')
test('the squares equal those of uqr for the same version and mask, 8 masks, 20 addresses')   // boostEcc: false
test('a screenshot of each example at 1024 × 768 and 1920 × 1080, light and dark, is read back as its address')
test('a label with <img onerror> is words, and javascript: is refused')
test('the picture in each example equals what joinCode makes now')
test('each example shows the address and the code as text, at 24 px or more on a stage')
test('the strict policy: no console message, and no request but to the same site')
```
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** the encoder from ISO/IEC 18004: byte mode, level M, versions 1 to 10, the eight masks with their penalty scores. **Step 4: Run** — PASS. **Step 5: Commit** — `feat: joining a class by QR code`
- [ ] **Step 6: Rich, in a real room**, with an iPhone and an Android phone: from the back row and the middle, both pages, light and dark. Write the distances in the table above, and correct the default sizes.

### Task 3: `ubc-upload`

**Files:** Create `src/elements/upload.ts`, `examples/upload/{files,photo,files-added,refused}.html`; Modify `src/index.ts`, `src/theme.css`; Test `tests/upload.spec.ts`

**Files are added first, and handed in after.** The page keeps a list of the files that the server has, each with *Remove*, and a separate button *Hand in*. So a lost connection loses one file at most, and the person checks before the last step.

**Interfaces — Produces:**
```html
<form method="post" action="/hand-in/files" enctype="multipart/form-data">
  <ubc-upload max-mb="9" max-files="5" next="/hand-in">
    <label>Your files <small>PDF or photos, up to 5, each at most 9 MB.</small>
      <input type="file" name="file" accept=".pdf,image/*" multiple required></label>
  </ubc-upload>
  <button>Add files</button>
</form>
```
| | |
|---|---|
| Attributes | `max-mb` (each file), `max-files`, `next` (where to go when all are stored; default: this page again), `clean-photos` (D5) |
| Properties | `files: readonly File[]` (chosen and not yet stored) |
| Events | `ubc-files` `{ files: File[] }` when the list changes; `ubc-uploaded` `{ stored: number }` when all are stored: `preventDefault()` stops the move to `next` |
| Slot | the label and its input |
| Parts and values | `list`, `file`, `bar`; `--ubc-upload-bar`, `--ubc-upload-track`, `--ubc-upload-edge` |

- **How it sends.** On submit, each file goes in **its own post** to the form's `action`: every other field of the form, then `upload-id` (a random name for this file, kept for its retries), then the file. One at a time. So the limit of 10 MiB is for each file, not for all. With no script, the browser posts them all together, and the documentation says that limit.
- **One route serves both.** With the script, the request has `Accept: application/json`. **Only status 201 means stored.** Anything else is a failure, also a 200: a sign-in page answers 200, and a silent loss is the worst thing this element could do. A 4xx answer may hold `{ "error": "words for the person" }`, which is shown with `textContent`. With no script, the route answers 303 to `next`, or the page again with `ubc-message kind="failed"`.
- **The list.** Each chosen file has its name as text (in `<bdi>`), its size, its state in words (*Ready*, *Sending, 40%*, *Stored*, *Not stored: …*) and *Remove report.pdf*. Choosing again adds to the list. After *Remove*, the focus goes to the next *Remove*, or to the input.
- **When it goes wrong.** Too large or the wrong kind: said beside that file at once, and it is not sent. 413: *"This file is too large."* No progress for 30 s, or no network: *"The connection is slow or lost. Your file is still here."* with *Try again*; it also tries once by itself when the browser says it is online. An answer that is not 201 and has no words: *"We could not store this file. You may need to sign in again, in a new tab. Then try again."* Files already stored are not sent twice.
- **Leaving the page** while a file is being sent asks first, with the browser's own question. At no other time.
- **Dragging** files onto the element is an extra. The input is always there (2.5.7).
- **A phone's camera.** `accept="image/*"` lets a phone offer the camera and the library. We never set `capture`, which can hide the library.
- **No small pictures of the photos**: the strict policy blocks them from `blob:`. The name and the size are enough.
- **`clean-photos`** saves each JPEG again on the phone, the right way up, without its hidden details. If the browser cannot read a photo, it is sent as it is, and the row says *"Hidden details were not removed."*

**What the server checks:** signed in and in this class; still open, by the server's clock; the count and the total for the person; the size **while it arrives**, not after; the kind **from the first bytes**, not from the name or the type that was sent; an `upload-id` seen before is the same file, so answer 201 again and store nothing. It makes its own name for the file. It gives files back only to the person and staff, with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

**What the documentation must tell an app's author:**
1. A photo can hold where and when it was taken, and the phone's model. A document can hold its author's name. Say on the page what you keep, who sees it and until when.
2. `clean-photos` is a kindness, not a rule: a post without the script goes past it. If hidden details must never be stored, the server removes them.
3. File names hold names of people. Do not show them to classmates, and do not write them in logs.
4. Do not ask for a photo of a person or an identity card when words would do.
5. On Manifest: keep files in the app's database, stream them in, use `max-mb="9"` (the limit is for the whole request), and do not use the disk.

**WCAG 2.2 AA:** 1.3.1 and 4.1.2 (each `<progress>` is named by its file); 1.4.1 and 1.4.11 (state in words; the bar 3 to 1); 2.1.1 and 2.5.8 (*Remove* is a button of 44 px); 2.4.3 (focus after *Remove*); 2.5.7; 3.3.1 and 3.3.3 (which file, why, and what to do); 3.3.7 (stored files are never asked for again); 3.3.4 (*Remove* until *Hand in*, and a page to check); reduced motion (the bar jumps). **A screen reader hears** *"Sending 3 files."*, then at most one line every 10 s (*"1 of 3 stored. Slides.pdf, 60%."*), then *"3 files stored."* A failure is said at once. The sign-in's own time limit is the app's: a retry after signing in again must work (2.2.1).

**Without the script:** the browser's own file input, the limits in words, and the button.

- [ ] **Step 1: Failing tests**
```ts
test('one file and three files arrive whole, with the script and without it')
test('each file is a post of its own, with every other field before it')
test('removing the second of three sends two, and the focus is on the next Remove')
test('choosing twice adds, and a sixth file is refused in words')
test('too large, empty, or the wrong kind is said beside the file, and is not sent')
test('the server cuts the line after 90%: Try again stores one copy, and the others are not sent again')
test('the server stored the file but its answer was lost: the same upload-id, still one copy')
test('an answer of 200 with a sign-in page, and a redirect to another site, are failures, and nothing says Stored')
test('413, and a 422 with <img onerror> in its words, are shown as words')
test('spoken lines: at most one in 10 s while sending, and a failure at once')      // stopped clock, slow server
test('clean-photos: the stored JPEG holds no EXIF, and a photo turned on its side is upright')
test('dropped files join the list, and a dropped folder says why not')
test('a name of 2,000 letters, right to left, or with HTML is words, and fits 320 px')
```
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** with `XMLHttpRequest`, because `fetch` gives no sending progress in every browser. Make `upload-id` with `crypto.getRandomValues`: `randomUUID` is missing on a plain `http:` address. **Step 4: Run** — PASS. **Step 5: Commit** — `feat: handing in files`
- [ ] **Step 6: Show Rich**: photos from his phone, with the Wi-Fi turned off half way. Look at one stored iPhone photo with `clean-photos` and without it, and record what it held.

### Task 4: `ubc-timer`

> **Changed 2026-12-23: read `design-timer.md` first. It wins where the two differ.** The timer has three looks (`look`), a slot of its own in `ubc-stage` and not the `aside`, `total`, `finish` and `slot="up"`. There is no `accommodation.html`. The rules of fairness below still stand.

**Files:** Create `src/elements/timer.ts`, `examples/timer/{stage,presenter,quiz,strict-quiz,accommodation}.html`, `examples/timer/ask.js`; Modify `src/index.ts`, `src/theme.css`; Test `tests/timer.spec.ts`

**First ask whether anything closes.** A clock on the projector that ends in *"Time is up"*, while the page still takes answers, sets no time limit, so 2.2.1 asks nothing of it. **This is the default that we teach.** When something does close, one of these must be true. They are the words of [2.2.1](https://www.w3.org/TR/WCAG22/#timing-adjustable), and an app picks one:

| Case | In the criterion | What the app does |
|---|---|---|
| Turn off | The person can turn it off **before meeting it** | A form on the page before: *No time limit* |
| Adjust | Before meeting it, to **at least ten times** the default | The same form, with a number |
| **Extend** (our default) | A warning, **at least 20 seconds** to answer with one simple action, and **at least ten times** | The *More time* form inside the timer |
| Real-time exception | A **required part of a real-time event**, such as an auction, **and no alternative is possible** | `exception="live"` |
| Essential exception | The limit is **essential, and extending it would invalidate the activity** | `exception="essential"` |
| 20 hours | The limit is **longer than 20 hours** | Nothing. A closing date next week is this |

**Do not stretch the exceptions.** A poll that the instructor closes for the whole room can be real-time. A weekly quiz at home is not, even if it is the same for everyone. "Essential" is for a test of speed, or one whose rules fix the time. "It is simpler" and "it is fairer" are not reasons. For a test where a person must not control the time, W3C's explanation says that a third party can, *"for example, granting double time on a test"*. So with `essential`, the instructor's page for extra time is not optional.

**Interfaces — Produces:**
```html
<ubc-timer ends="2027-01-14T18:05:00Z" now="2027-01-14T17:35:00Z">
  <p>Your time ends at 11:05 am.</p>
  <form method="post" action="/quiz/3/more-time"><button class="quiet">More time</button></form>
</ubc-timer>
```
| | |
|---|---|
| Attributes | `ends`, `now` (**the server's clock when it made the page**), `left` (seconds, for a timer that is paused; then no `ends`), `exception` (`live` or `essential`) |
| Properties | `time: { now: string; ends: string } \| { now: string; left: number }`, to set all at once after a change |
| Events | `ubc-time-ask` `{}`: it wants the server's time; `ubc-time-up` `{}`, once |
| Slot | the end in words, and the form |
| Parts and values | `time`, `hide`; `--ubc-timer-size`, `--ubc-timer-weight` |

- **It warns the developer** when `now` is missing; when a limit under 20 hours has no form inside and no `exception`; and when `exception` has another word.
- **At the end it only says so.** It never sends a form, locks a field or hides a question. The app may listen for `ubc-time-up` and save. The server accepts what arrives up to 15 seconds late, and what a person wrote is never thrown away: it is kept and marked late.
- **The server's clock decides.** Time left is `ends` − `now`, minus what has passed since on the browser's steady clock (`performance.now()`). So a wrong clock or a wrong zone on the laptop changes nothing. A laptop that sleeps can stop the steady clock: if the ordinary clock has gone more than 2 s farther ahead, the timer uses the ordinary clock. It ignores one that goes back.
- **`ubc-time-ask`** is sent when the page shows again, comes back from the browser's memory, or wakes. `ask.js` is eight lines: it fetches the app's own `/time` and sets `time`. With no listener, the timer goes on alone. An app with live updates sets `time` when the presenter pauses or adds a minute. The page is sent with `Cache-Control: no-store`, or `now` can be old.
- **A hidden tab** ticks slowly or not at all. Each drawing works out the time again, so nothing adds up. If the time ended while it was hidden, *"Time is up"* is shown and said when it shows again.
- **How it looks.** `4:59`, in figures of one width, so the stage does not measure itself each second. It draws in its shadow root for the same reason. It goes in the stage's `aside`, beside the join code, so the question stays the main thing. A timer alone fills the content. No ring, no red, **no flashing, ever** (2.3.1): at one minute the weight changes and the words *"1 minute left"* appear.
- ***Hide the time*** is on every timer (2.2.2: it changes by itself beside other content). It hides the figures and keeps the warnings. The page remembers it for this visit.

**Extra time for one student.** The instructor sets it on a page that is never projected: a person, and *1.5 times*, *twice* or *no limit*. It is used for every timer in the class. The server works out that person's own `ends`, and their page shows only their own end time: no badge, no reason, no word about others. The projector and the presenter's page show the class's time alone, and never *"2 people are still writing"*. The answers open at an hour that the instructor sets for all, after the last person's end. The page that sets it does not name that person as the cause. Taking part in a live activity is made fair in another way: the page stays open after the room's clock ends.

**WCAG 2.2 AA:** 2.2.1, 2.2.2 and 2.3.1 as above; 1.3.1 and 4.1.2 (`role="timer"`, which is silent, and holds *"4 minutes 59 seconds left"* for a person who goes to it); 1.4.1; 1.4.3, also when time is short; 1.4.12; 2.1.1 (*More time* and *Hide the time* are buttons); 2.4.11 (nothing floats over the page); 4.1.3. **A screen reader hears** the time left at 5 minutes and at 1 minute, politely; the last warning says what to press (*"1 minute left. Press More time to get 10 more minutes."*); then *"Time is up."* A short limit gives its one warning at half time, never under 20 s. *More time* is there from the start, not only at the warning, and works at least ten times. After it, the page comes back where the person was, with their words (3.3.7).

**What the server checks:** the end for this person, at each post; that *More time* is allowed for this app, and how often; that only staff pause, add or set extra time. Two presses of *More time* in one second count once.

**Without the script:** *"Your time ends at 11:05 am."* and the form.

- [ ] **Step 1: Failing tests**, with a stopped clock
```ts
test('30 minutes left is 30 minutes when the computer is an hour fast, an hour slow, or in Tokyo')
test('the ordinary clock jumps 10 minutes ahead: 10 minutes fewer, and it asks once; back: nothing changes')
test('hidden for 5 minutes past the end: Time is up, once, when it shows')
test('it speaks at 5 minutes, 1 minute and the end, and at no other time; a 60 s limit speaks at 30 s and the end')
test('ten times More time, with the script and without it, keep the words that the person wrote')
test('a limit with no form and no exception warns; one of 21 hours does not')
test('at the end no request is made, and the form and its fields are as they were')
test('60 ticks in a stage: the stage fits itself no more than once')
test('time set 20 times in a task draws once, and pause keeps what is left')
test("the page of a classmate and of the projector never hold another person's end, or the word extra")
test('no colour or shape changes more than once a second, and the pair at one minute passes 4.5 to 1')
```
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement. Step 4: Run** — PASS. **Step 5: Commit** — `feat: a timer that is fair`
- [ ] **Step 6: Show Rich**: the stage with a question, the join code and the timer; then his laptop closed for two minutes and opened. Record what the timer showed.

### Task 5: Steps

> **Changed 2026-12-23.** Rich chose four layouts and a class for the list of answers: see `design-steps.md`. Where the two differ, that page wins.

**Files:** Modify `src/theme.css`; Create `examples/steps/{second,problems,check}.html`; Test `tests/steps.spec.ts`

```html
<nav aria-label="Steps">
  <ol class="steps">
    <li><a href="/hand-in/1">About you</a> <small>Done</small></li>
    <li aria-current="step">Your files</li>
    <li>Check and hand in</li>
  </ol>
</nav>
<h1>Step 2 of 3: Your files</h1>
```
- **When to use it:** something with three or more pages that a person fills in, in an order. **When not:** one page, the sections of a site (use `nav` in `ubc-app`), or a quiz that shows its questions together. It is never decoration.
- **The words carry the meaning.** *Done*, *2 problems* or nothing is text. The current step has `aria-current="step"`, is bold, and has a thick line. The heading and the page's title both say *Step 2 of 3*. Numbers come from the list. Named values: `--ubc-steps-line`, `--ubc-steps-current-line`.
- **At 320 px** it is a short column. With more than five steps, the documentation says to join some.
- **Going back loses nothing.** Each step is one form. *Next* and *Back* are both submit buttons (`name="go"`), and *Back* has `formnovalidate`. The server keeps what was written, then moves, also when it is not complete. The browser's own back button shows the kept words.
- **The last step shows every answer**, each with a *Change* link, before *Hand in* (3.3.4). A step with problems says how many, and its page has a `ubc-message kind="failed"` with a link to each field.
- **The server checks** every step again at *Hand in*, and that a step belongs to this person. A person who opens step 3 first is sent to the first step that is not complete, with the reason.

**WCAG 2.2 AA:** 1.3.1, 1.4.1, 1.4.10, 2.4.2, 2.4.6, 2.5.8 (links 44 px), 3.2.3 (the same steps in the same order), 3.3.1, 3.3.4, 3.3.7. Forced colours: the line is a border, not a background. A screen reader hears *"list, 3 items … Your files, current step"*.

- [ ] **Step 1: Failing tests:** the accessibility tree has the names, *Done* and the current step; *Back* with an empty required field keeps the other words; three steps, back twice and forward again lose nothing, with the script off; the current step shows without colour and in forced colours; seven long names fit 320 px, also with the text spacing of 1.4.12; the example with two problems links to both fields.
- [ ] **Step 2–4: Fail, implement, pass. Step 5: Commit** — `feat: where a person is, in several steps`

### Task 6: Documentation, and the parts together

**Files:** `docs/`, `SKILL.md`, `examples/class-app/`, `custom-elements.json`; Test `tests/docs.spec.ts`

- [ ] **Step 1:** A page for each, in the manner of ASD-STE100: when to use it and **when not**, the smallest example, what the server checks, what to show when it says no, who sees what, and how to change its look. Each server rule is given as an Express route in plain JavaScript that an agent can copy.
- [ ] **Step 2:** `SKILL.md` gains five rows in its table and these mistakes, and stays under 4,000 characters. If there is no room, the details go in `docs/`, one link each.
  1. Writing a date in the browser. The server writes it.
  2. Counting the free places, then booking, in two steps.
  3. A QR code with no address in words.
  4. Answering 200 to a failed upload.
  5. A time limit with no way to get more time.
- [ ] **Step 3: `examples/class-app/`**: one Express app with Mongo, about 200 lines: book a time, and hand in a file. It is the proof of the rules above against a real Mongo, which no test here has. Run it by hand and record it. It is not in the package.
- [ ] **Step 4: Try it on an agent that has not seen the set.** Give it `SKILL.md` alone. Ask first for *"office hours that my students can book, 15 minutes each, Tuesdays and Thursdays"*, then for *"a page to hand in a lab report with photos"*. Expected: nothing invented; one write for a booking; 201 only when stored; the limits in words. Fix the words, not the agent, and try a new one. Record each try here.
- [ ] **Step 5: By a person, with VoiceOver on a Mac and on an iPhone**, and NVDA if Rich can find a Windows machine: book a time, send a file, hear the timer. axe cannot do this. Record what was heard.
- [ ] **Step 6: Measure** the core script: under 40 KB, and this plan's part under 5.5 KB. **Commit** — `docs: running a class`
- [ ] **Step 7: Rich** uses the class app on a phone, a laptop and a projector. His changes come first. Then he publishes.

## Not in this version

- A calendar grid; a waiting list; calendar files (`.ics`) and email reminders; times shown in the reader's own zone.
- Reading a QR code in the page: a phone's camera does that.
- Uploads that go on from the middle of a file; files over the server's limit; small pictures; looking for viruses (the documentation says that we do not).
- Sounds at the end of a timer; a stopwatch; group timers with different ends on one stage.
- Steps that open and close on one page, and steps that depend on an answer.

## What executing this plan found

*(filled in as it runs)*

### Task 0, the part for time slots (2026-12-23, against `0.1.0`)

- `ubc-choice` and its `name`, `kind` and `required`: *same*. It has no `unavailable` yet. It lives in `src/elements/choice.ts`.
- **A fieldset inside the fieldset: works.** The day has a small heading and a name of its own, and the whole posts one value. `examples/choice/times.html` shows it, and `tests/answers.spec.ts` tests it.
- **A disabled choice: easy to read.** Its words keep full contrast. It has a dashed edge and a line through its circle.
- **Marks with several groups: work.** Seen in Chromium at 390 px and 1280 px, with a result and marks in two groups. There is no test of it.
- **What is missing: density.** Forty times in five days make a page 3,626 px high at 390 px wide, more than four phone screens. The choices do not make columns.
- `tests/class-server.ts` takes `routes` too, so that each spec brings its own. Its clock goes on after `setNow`.

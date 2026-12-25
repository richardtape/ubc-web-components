# ubc-upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An extra, `ubc-upload`, that takes files from people, sends them safely over a bad connection, and has four layouts.

**Architecture:** The app's light DOM holds the label, the real file input and the list of stored files. The element draws one list for stored and new files in its shadow root, and hides the app's `<ul>`. Sending, cleaning photos and drawing are files of their own, so tasks can run side by side.

**Tech Stack:** TypeScript, no dependency. Playwright. `XMLHttpRequest` for sending progress.

**Spec:** `plans/design-upload.md` wins. Then Task 3 of `plans/2026-12-22-running-a-class.md` (its rules for safety, retry, access, and *Who sees what*). The look: `plans/upload-drawings/` (copy `dist/theme.css` and `dist/ubc.js` beside them in a scratch folder, and serve that). `CREATING.md` steps 4 to 6 say which files an extra has and how to test it.

## Global Constraints
- No runtime dependency. The strict policy: `default-src 'self'; style-src 'self'; script-src 'self'`. No inline style or script.
- **Only status 201 from the address itself means stored. Only 204 means removed.** Never show *Stored* for anything else, a 200 or a followed redirect included.
- It makes no request until a person presses a button, or, with `at-once`, chooses or drops a file. It sends only to the page's own origin.
- People's words go in with `textContent`, file names in `<bdi>`. Our words go through `setWords`.
- WCAG 2.2 AA: keyboard, visible focus, 44 px targets, words 4.5 to 1, edges 3 to 1, 320 px with no sideways scroll, 200% text, spacing of 1.4.12, forced colours, reduced motion. axe reports nothing. Colour is never the only sign.
- It works with no script: the ordinary input, the app's list and the form's button. The page does not jump when the script comes.
- Named values are read with a fallback, never set, and are listed in the first comment of `src/theme.css`.
- Words in docs and comments: short, active, present tense, under 20 words a sentence.
- `upload.js` aims at 8,000 bytes (`gzip -9`). Rich allows more: report the number, and do not cut a safety rule to save bytes.
- Browser tests: `/Users/rich/Developer/ubc-web-components/.superpowers/tools/turn.sh npx playwright test <spec> --project=chromium --workers=2 --output=<own scratch folder>`. One browser in one turn. Read the counts, not the exit code.
- Stage by file name. Never push, never merge to `main` or `next`, never install. Do not edit `SKILL.md` or `GUIDE.md`.

## Review Focus
1. The person presses *Send* twice, or presses it while files are being sent: one copy of each file, and one post of the form. *(Task 5)*
2. Two files with one name, such as `image.jpg` from an iPhone: both are kept, and *Remove* takes the right one. *(Task 4)*
3. The app draws its stored list again, or takes the element out of the page, while a file is sent: nothing is lost twice, and no error. *(Task 4)*
4. *Back* after *Send*, or a page that the browser restores: the list shows no file as chosen or stored that is not. *(Task 5)*
5. Two uploads on one page, or in one form: each sends its own files and shows its own problems. *(Task 5)*

## Files
```
src/send-file.ts          one file to the server; removing one; ids                (Task 1)
tests/upload-server.ts    a class server that can behave badly                     (Task 1)
src/clean-photo.ts        a JPEG without its hidden details                        (Task 2)
examples/upload/*.html    whole pages; src/theme.css: the look without the script  (Task 3)
src/elements/upload.ts    the element: files, places, form, words                  (Task 4, 5)
src/upload-looks.ts       the styles of the layouts, one constant for each         (Task 4, 6, 7)
src/upload.ts, extras.ts, types.ts   the script of the extra                       (Task 4)
pages/ubc-upload.html, pages/EXTRAS.md                                             (Task 8)
tests/upload-{send,photo,plain,list,form,looks,places,access}.spec.ts
```
**Order:** 1, 2 and 3 together. Then 4. Then 5, 6 and 7 together. Then 8 and 9 together. Then the final review.

---

### Task 1: Sending one file, and a server that behaves badly

**Files:** Create `src/send-file.ts`, `tests/upload-server.ts`; Test `tests/upload-send.spec.ts`

**Interfaces — Produces:**
```ts
export type Sent = { ok: true } | { ok: false; why: 'lost' | 'large' | 'server'; words?: string } // words: from { "error": "…" } of a 4xx answer
export function makeId(): string // 32 hex letters, from crypto.getRandomValues
export function sendFile(o: { to: string; fields: [string, FormDataEntryValue][]; name: string; file: File; id: string; onProgress: (percent: number) => void; signal: AbortSignal }): Promise<Sent>
export function removeFile(o: { to: string; fields: [string, FormDataEntryValue][]; id: string; signal: AbortSignal }): Promise<boolean>
export function isOurs(to: string): boolean // the page's own origin, http or https
```
```ts
// tests/upload-server.ts, on startClass
export async function startUploads(): Promise<{ url: string; close(): Promise<void>; stored: Stored[]; posts: Post[]; next(...faults: Fault[]): void; slow(bytesPerSecond?: number): void }>
export type Stored = { id: string; name: string; bytes: Buffer; person: string }
export type Post = { path: string; fields: [string, string][]; files: string[]; accept: string }
export type Fault = 'cut' | 'lose-answer' | 'sign-in' | 'redirect-out' | 'redirect-in' | 'large' | 'words' | 'html-words' | 'error' | 'silent' // one for each coming file post, in order
```
Routes: `POST /files` and `POST /hand-in/files` store (201 with JSON accept, else 303 to `/hand-in`); the field `remove` removes (204, else 303); `POST /answer` keeps an ordinary form; `GET /hand-in` lists. An `upload-id` seen before answers 201 and stores nothing. A person sees and removes only their own.

- [ ] **Step 1: Failing tests.** The page of the test loads `src/send-file.ts` as a module from the server.
```ts
test('a file arrives whole, after every field, then upload-id, then the file')          // bytes equal; order of post.fields
test('progress goes up, ends at 100, and never goes back')
test('cut at 90%, then a second try with the same id: one copy')
test('the answer is lost after storing: why is lost, and a second try gives ok and one copy')
test('200 with a sign-in page, a redirect to another site and a redirect in ours are not ok')
test('413 is large; 422 gives its words; words with HTML stay text; 500 is server with no words')
test('no progress for 30 s is lost')                                                    // stopped clock, fault 'silent'
test('abort stops the request, and the promise ends with lost')
test('removeFile is true only for 204')
test('isOurs refuses another origin, data: and javascript:')
test('makeId works on a plain http: page')
```
- [ ] **Step 2:** Run `tests/upload-send.spec.ts`. Expected: FAIL, no module. **Step 3:** Implement with `XMLHttpRequest`, `Accept: application/json`. `responseURL` must be the address that was asked. **Step 4:** Run: PASS. **Step 5: Commit** — `feat: sending one file, and only 201 is stored`

### Task 2: A photo without its hidden details

**Files:** Create `src/clean-photo.ts`; Test `tests/upload-photo.spec.ts`

**Interfaces — Produces:** `export async function cleanPhoto(file: File): Promise<{ file: File; cleaned: boolean }>`. Only a JPEG is saved again, at quality 0.92, with the same name, the right way up. A file that is not a photo is returned as it is with `cleaned: true`. A photo that the browser cannot read, or a photo of another kind (HEIC, PNG, WebP, TIFF), is returned as it is with `cleaned: false`.

- [ ] **Step 1: Failing tests.** Make the JPEGs in the test, with an EXIF block written by the test (a place, a model, and orientation 6).
```ts
test('the saved JPEG holds no EXIF, no XMP and no IPTC')     // search the bytes for the markers and the model's name
test('a photo turned on its side is upright: 40 × 20 with orientation 6 gives 20 × 40, and the red corner is where it must be')
test('a PDF is the same File, and cleaned is true')
test('a broken JPEG and a HEIC are the same File, and cleaned is false')
test('it works under the strict policy, and a photo of 4000 × 3000 needs under 5 s')
```
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement with `createImageBitmap` and a canvas; close the bitmap. **Step 4:** Run: PASS, then once in firefox and webkit. **Step 5: Commit** — `feat: a photo without its hidden details`

### Task 3: The page without the script

**Files:** Create `examples/upload/{smallest,sheets,line,places,stored,handed-in,in-a-form}.html`; Modify `src/theme.css` (one block at the end, and its first comment); Test `tests/upload-plain.spec.ts`

**Interfaces — Produces:** the HTML that Task 4 improves. One input: a `<label>` with its input, then an optional `<ul>`. More inputs: one `<div>` for each place, each with a label, an input and an optional `<ul>`. A stored file:
```html
<li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small> <button name="remove" value="a81f" formnovalidate>Remove</button></li>
```
In a larger form *Remove* has `formaction="/files"`. `in-a-form.html` has `to="/files" at-once layout="line"`, a `ubc-writing` and one *Send answer*. `handed-in.html` has no input and no *Remove*. Content is that of the drawings: *Lab 3: sea ice*. Each page is whole, with `ubc-app`.

- [ ] **Step 1: Failing tests**
```ts
checkExamples(all seven, …)   // from tests/pages.ts, with the script blocked too
test('without the script: one post has all files and fields, and Remove posts remove=a81f')   // through a small server
test('a stored file has its name, its size and Remove in one line, and at 320 px nothing is cut')
test('the room before the script is the room of the button, within 2 px')                     // skipped until Task 4, which removes the skip
```
- [ ] **Step 2:** Run: FAIL. **Step 3:** Write the pages and the block: the list as in the drawing `list`, the input as in the theme. **Step 4:** Run: PASS. **Step 5: Commit** — `feat: files to hand in, before the script`

### Task 4: The element, with the layout `list`

**Files:** Create `src/elements/upload.ts`, `src/upload-looks.ts`, `src/upload.ts`; Modify `src/extras.ts` (`'ubc-upload': 'upload'`), `src/types.ts`; Test `tests/upload-list.spec.ts`

**Interfaces**
- Consumes: Task 1 (`sendFile`, `removeFile`, `makeId`, `isOurs`, `startUploads`), Task 2 (`cleanPhoto`), Task 3 (the HTML).
- Produces:
```ts
export class UbcUpload extends UbcElement // tag ubc-upload; observedAttributes = ['layout','max-files','max-mb','next','to','at-once','clean-photos']; switches = ['at-once','clean-photos']
get files(): readonly File[]              // chosen and not stored
words: Partial<Record<WordName, string>>  // a setter that warns for an unknown name
// ubc-files { files: File[] }, when the list changes; ubc-uploaded { stored: number }, when all are stored: preventDefault() stops the move to `next`
```
```ts
// inside, so that Tasks 5 to 7 can build on it
type Row = { key: string; place: Place; name: string; size: string; file?: File; id: string; state: 'ready' | 'sending' | 'stored' | 'refused' | 'failed'; percent: number; why: string; note: string; canRemove: boolean }
type Place = { input: HTMLInputElement; label: HTMLElement; list: HTMLUListElement | null; max: number }
#sendAll(): Promise<boolean>              // true when every row is stored. Task 5 calls it before the form goes
// src/upload-looks.ts: export const everyLook: string, list: string   (Task 6 adds sheets and line, Task 7 adds places)
// the shadow root, for the looks: [part=place] > slot, [part=choose] button, ul[part=list] > li[part=file][data-state] > .paper, .name, .state, .size, .acts, [part=bar]; p.summary
// the host has the state :state(<layout>), and :state(phone) is not used: looks use container queries
```
How it behaves:
- The button *Choose files* in the shadow root opens the app's input. The input stays in the page, out of sight and out of the tab order. The name of the button starts with its words and ends with the label's words. The input keeps the chosen files that are not stored (`DataTransfer`), and is empty when all are stored. The element takes over `required`: chosen or stored files count. A press of the form's button with nothing chosen says so beside *Choose files*, and the focus goes there.
- Choosing adds. With a limit of one, choosing replaces: the stored one is removed only after the new one is stored. The input's `multiple` and `max-files` agree, or it warns.
- Checks beside the file at once: too large, empty, the wrong kind by `accept` (an empty type is left to the server), too many, a folder. These rows are `refused`, and are never sent.
- Own form: it holds the submit event, in the capture phase. It sends one file at a time, with the form's fields without files. A `formnovalidate` button goes through untouched. When all are stored it goes to `next`, or to this page again.
- A file that is not stored stops the last step. The focus goes to that file.
- *Try again*, and one try by itself when the browser says `online`. The question of the browser before leaving, only while a file is sent.
- *Remove* of a stored file uses `removeFile` with the address of its button's `formaction`, else `to`, else the form's action. After *Remove* the focus goes to the next *Remove*, else to *Choose files*.
- The app's list can change at any time: a file that is in it is stored, and appears once.
- Spoken: *"Sending 3 files."*, then at most one line in 10 s (*"1 of 3 stored. Slides.pdf, 60%."*), then *"3 files stored."* A failure is said at once.

Default words (a name in `{}` is filled in):

| Name | Words | Name | Words |
|---|---|---|---|
| `choose` | Choose files (*Choose a file* for one) | `more` | Choose more files |
| `remove` | Remove | `again` | Try again |
| `ready` | Ready | `sending` | Sending, {percent}% |
| `stored` | Stored | `notStored` | Not stored. |
| `tooLarge` | This file is too large. It can have at most {max} MB. | `wrongKind` | This page does not take this kind of file. |
| `empty` | This file is empty. | `folder` | This is a folder. Choose the files in it. |
| `tooMany` | You can add at most {max} files. Remove one first. | `lost` | The connection is slow or lost. Your file is still here. |
| `server` | We could not store this file. You may need to sign in again, in a new tab. Then try again. | `large` | This file is too large. |
| `notRemoved` | Not removed. Try again. | `detailsKept` | Hidden details were not removed. |
| `keepOpen` | Keep this page open until your files are stored. | `none` | No file chosen yet. |
| `full` | {count} of {max} files stored. To add another, remove one first. | `missing` | Choose a file first. |

- [ ] **Step 1: Failing tests**, with `startUploads`:
```ts
test('one file and three files arrive whole, each in a post of its own, and the page goes to next')
test('choosing twice adds; a sixth of five is refused in words; with a limit of one, the new file replaces the old')
test('removing the second of three sends two, and the focus is on the next Remove')
test('two files with one name are both sent, and Remove takes the right one')
test('too large, empty, the wrong kind and a dropped folder are said beside the file, and are not sent')
test('cut at 90%, then Try again: one copy, and the others are not sent again')
test('the answer was lost: Try again stores no second copy')
test('sign-in page, redirect, 500 and 413: the words are there, and nothing says Stored')
test('online again: one try by itself, and not a second')
test('a file that is not stored keeps the page, and has the focus')
test('stored files of the app are in the one list; Remove asks the server; any answer but 204 keeps the file and says so')
test('a stored file with no Remove button has none here')
test('the app draws its list again while a file is sent: each file is there once')
test('the element leaves the page while a file is sent: the request stops, with no error')
test('leaving asks only while a file is sent')
test('required: nothing chosen says so and has the focus; a stored file is enough')
test('ubc-files and ubc-uploaded, and preventDefault stops the move')
test('words: the app’s words show, {percent} is filled in, and an unknown name warns')
test('spoken lines: at most one in 10 s, and a failure at once')
test('clean-photos: the stored JPEG has no EXIF; a photo that was not cleaned says so')
test('a name of 2,000 letters, in Arabic, or with HTML is words, and fits 320 px')
test('no request before a press; an action on another origin warns and sends nothing')
```
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run: PASS; remove the skip of Task 3 and run it; `npx tsc` prints nothing; `npm run docs`. **Step 5:** Write the size of `dist/upload.js` (`gzip -9`) in the report. **Step 6:** Take a picture of each moment beside the drawing `list`, laptop and phone, and mend what differs. **Step 7: Commit** — `feat: ubc-upload, with a list`

### Task 5: A field in a larger form, and sending at once

**Files:** Modify `src/elements/upload.ts`; Test `tests/upload-form.spec.ts`

**Interfaces — Consumes:** `#sendAll()`, `Row`. **Produces:** `to`, `at-once`. No change to parts or looks.
- With `to`: a submit is held until every file is stored. Then the element asks the form to submit again with the same button. The `formdata` event takes the files out and adds `upload-id` for each stored file, in the order of the list. Only `<input type="hidden">` fields go with a file.
- Two elements in one form each hold it, and it goes once, when both are done.
- `at-once`: a file is sent when it is chosen, in both kinds of form.

- [ ] **Step 1: Failing tests**
```ts
test('one press sends three files to `to`, then the form once, with three upload-id and no file')
test('a file post has the hidden fields and not the written answer')
test('the name and value of the pressed button arrive')
test('two presses, or a press while files are sent: one copy each, and one post of the form')
test('a file that fails holds the form; the words stay in the box; after Try again and Send the form goes')
test('a refused file holds the form until it is removed')
test('a formnovalidate button goes at once, with no file in it')
test('another required field that is empty: no file is sent')
test('a submit listener of the app hears one submit, when the files are stored')
test('at-once: chosen files are sent with no press, and the page stays')
test('at-once: a press while a file is sent waits for it')
test('two uploads in one form: each has its files and problems, and the form goes once')
test('Back after Send, and a restored page: no file is shown that is not there')
test('reset takes away what is chosen, and keeps what is stored')
```
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run this spec and `upload-list`: PASS. **Step 5: Commit** — `feat: ubc-upload as a field in a larger form, and at-once`

### Task 6: The layouts `sheets` and `line`

**Files:** Modify `src/upload-looks.ts`, `src/elements/upload.ts` (only `render` and the parts it makes); Test `tests/upload-looks.spec.ts`

**Interfaces — Consumes:** the parts of the shadow root. **Produces:** `sheets`, `line` in `src/upload-looks.ts`; the parts `summary`, `drop`; the words `drop` (*Drop your files here*), `orChoose` (*Or choose files*), `add` (*Add*), `files` (*{count} files*, *1 file*), `progress` (*{stored} of {count} stored.*), `allStored` (*{count} files stored*, *1 file stored*), `stopped` (*Sending has stopped.*); an unknown layout warns and shows `list`.
- As the drawings `sheets` and `line`, on a laptop and a phone. The size is that of the element, by container query. `sheets` on a narrow element puts the words beside a small sheet. *Drop your files here* shows only with `(hover: hover) and (pointer: fine)`.
- `line`: one summary, one bar with a part for each file, each file with a problem always in sight, and the rest in `<details>`. The state open or closed stays when files change.
- Files can be dropped in every layout, and the place shows that it takes them.

- [ ] **Step 1: Failing tests**
```ts
for (layout of ['sheets', 'line']) test('sending, lost, five of five, stored: the words of each state are in sight, laptop and phone')
test('changing layout while a file is sent keeps the request, the files and the focus')
test('line: a file with a problem is in sight while the list is closed, and there is one Remove for it to a keyboard')
test('line: the open list stays open when a file is stored')
test('sheets: at 390 px the words are beside the sheet; at 900 px below it')
test('drop works in list, sheets and line; the look while dragging goes when the pointer leaves')
test('an unknown layout warns and shows list')
```
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run: PASS. **Step 5:** Pictures beside the drawings, each moment, laptop, phone and dark; mend what differs. **Step 6: Commit** — `feat: ubc-upload as sheets and as one line`

### Task 7: The layout `places`

**Files:** Modify `src/upload-looks.ts`, `src/elements/upload.ts` (places and their limits); Test `tests/upload-places.spec.ts`

**Interfaces — Consumes:** `Place`, `Row`. **Produces:** `places` in `src/upload-looks.ts`; `data-max-files` on an input.
- More than one input gives a place for each `<div>`, and the look `places` whatever `layout` says; another `layout` then warns. Each file goes with the name of its own input. `accept`, `required`, `multiple` and `data-max-files` are for each place. `max-files` is for all together.

- [ ] **Step 1: Failing tests**
```ts
test('three places: each file has the name of its input, and each list is in its place')
test('a CSV in the place for a PDF is refused there, and the others are untouched')
test('data-max-files: the fourth photo of three is refused, and the button goes when the place is full')
test('two required places are empty: both say so, and the focus is on the first')
test('stored files are in their places, and Remove opens the button again')
test('a file dropped on a place goes to that place; dropped between places, nothing opens')
test('places in a larger form with `to`')      // skipped until Task 5 is merged
test('an input that a script adds or takes away gets or loses its place')
```
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** Run: PASS. **Step 5:** Pictures beside the drawing; mend. **Step 6: Commit** — `feat: ubc-upload with a place for each file`

### Task 8: The documentation

**Files:** Create `pages/ubc-upload.html`; Modify `pages/EXTRAS.md`, `pages/index.html`, `src/theme.css` (first comment only), `tests/docs.spec.ts` (`limits`, one line), examples as needed; made by `npm run docs`: `docs/`, `EXTRAS.md`, `custom-elements.json`

- [ ] **Step 1:** Run `tests/docs.spec.ts`, `guides`, `extras`, `creating`. Note what fails for the new element.
- [ ] **Step 2: The page**, in this order: what it is for, and when not; which layout for which need, live; the smallest example; stored files; in a larger form; at once; places; words; **what the server must do** (one Node route in `examples/upload/server.js`, tested, with each check of *What the server checks* in Task 3 of the class plan); the five privacy notes of that task; what happens when things go wrong; how to change the look.
- [ ] **Step 3: `pages/EXTRAS.md`**, one section, at most 1,000 characters: the smallest example, each setting, `words`, both events, *Do not use it for*. It says 201, 204 and `upload-id`.
- [ ] **Step 4:** A section of at most 900 characters for the guide, and the words for `SKILL.md`, in the report only.
- [ ] **Step 5:** Run the four specs and `tests/upload-server-example.spec.ts`: PASS, but for tests that ask for a line in `SKILL.md` or `GUIDE.md`: list them. **Commit** — `docs: handing in files`

### Task 9: For everyone

**Files:** Test `tests/upload-access.spec.ts`; Modify `src/upload-looks.ts`, `src/elements/upload.ts`, the block in `src/theme.css`

- [ ] **Step 1: Tests, for each layout and in the states empty, sending, failed, stored**
```ts
test('axe reports nothing, in light and dark')
test('a keyboard alone: choose, remove, try again, open the list, hand in; the focus is always in sight')
test('each target is 44 px high; at 320 px and with text of 200% nothing is cut or scrolls sideways')
test('the text spacing of 1.4.12 cuts nothing')
test('words are 4.5 to 1; edges, sheets and bars 3 to 1, in the four themes too')
test('forced colours: each state has words, and the bar and the sheet have an edge')
test('less motion: the bar jumps')
test('each bar has the name of its file; each Remove and Try again names its file')
test('the page does not jump when the script comes, within 2 px, for each example')
test('a page in Arabic, right to left: our words are English, and the names keep their direction')
```
- [ ] **Step 2:** Run. For each that fails, mend the element, not the test. **Step 3:** Break ten parts of the element, one at a time; when no test fails, write one. **Step 4:** Run all `tests/upload-*.spec.ts` in chromium, firefox and webkit, one turn each: 0 failed. **Step 5: Commit** — `test: ubc-upload for everyone`

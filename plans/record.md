# ubc-record: design and plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A spoken answer: record, listen, record again, and send it with an ordinary form.
**Architecture:** The answer is an `<input type="file">` in the app's form. The element records, and puts the recording in that field. A module of its own holds the microphone, and `ubc-speak` uses it too.
**Tech Stack:** TypeScript, MediaRecorder, Web Audio, Playwright.
**Spec:** the first half of this file, and `COMMON.md` (its Global Constraints hold here).

## Design
```html
<form method="post" action="/answers" enctype="multipart/form-data">
  <ubc-record name="morning" max-seconds="60" layout="line" required>
    <label for="morning">Describe your morning in French</label>
    <input id="morning" type="file" name="morning" accept="audio/*">
  </ubc-record>
  <button>Send answer</button>
</form>
```
| Setting | Meaning |
|---|---|
| `layout` | `line` (default): one line of a form. `button`: one large button, for a page with one task. `takes`: several recordings, and a choice of which to send |
| `max-seconds` | It stops there, keeps what is recorded, and says so. The default is 300 |
| `max-takes` | For `takes`. The default is 5 |
| `required` | On the element only |
| `ubc-recorded` | `{ file, seconds }`. An app that sends by script uses it |

The form also posts `morning-seconds`, because some browsers write no length in the file.

**After it is sent**, the server writes the page again, and the element shows a player:
```html
<ubc-record>
  <p>Describe your morning in French</p>
  <audio controls src="/answers/7/audio"></audio>
  <div data-heard lang="fr">Le matin, je me lève … je <mark data-unsure>prends</mark> le bus …</div>
</ubc-record>
```
`data-heard` is optional. The app's server makes the words, now or later. The element adds the heading "What we heard", and says that a computer wrote it and can be wrong.

**What a person must always know:** that it is recording (words and a shape, not only red), how long, and that nothing is sent yet. The level is real. When nothing comes for 4 seconds, it says "We hear nothing. Is the microphone on?".

**When it cannot record**, it says which one it is, and what to do. Refused; no microphone; another app has it; the browser cannot; the page has no HTTPS; a frame, such as in Canvas, has no `allow="microphone"`. **The file field then shows**, so a person can always send a recording from elsewhere.

**Nothing is lost.** A call, a lost microphone or a locked phone stops the recording and keeps what there is. A page that closes with a recording that is not sent asks first. A recording is not kept over a reload in this version, and the docs say so: a voice on a shared computer is private.

**Playing.** `<audio src="blob:…">` needs `media-src blob:`, and our policy does not have it. So the element plays a fresh recording with Web Audio (`decodeAudioData`). Task 1 proves this in three browsers.

**What the app does:** serves HTTPS and does not refuse `microphone` in `Permissions-Policy`; takes `audio/mp4`, `audio/webm` and `audio/ogg`, and checks the real kind and size; gives the file only to its person and staff; says how long it is kept, and asks for consent when the course needs that. A voice names a person.

**Left out:** video, cutting a recording, a download button, sending in pieces over a bad connection, waves drawn from the whole recording.

## Review Focus
1. The person leaves the page while the browser still asks for the microphone: it does not stay on. (Task 1)
2. Bluetooth headphones go away in the middle. (Task 1)
3. Two `ubc-record` on a page: only one records or plays. (Task 2)
4. The server refuses the form, with a script or without: the recording is still there when the page is. (Task 2)
5. A press by accident: a recording of less than a second. (Task 1)

## Files
`src/microphone.ts` (**shared, built first**), `src/play.ts`, `src/record/{line,button,takes}.ts`, `src/elements/record.ts` (extends `UbcAnswer`), `src/record.ts`, `examples/record/`, `tests/microphone.spec.ts`, `tests/record-*.spec.ts`; the usual lines in `src/extras.ts` and `src/types.ts`. **Aim: 7,500 bytes, with at most 1,500 for the microphone.**

### Task 1: The microphone and the player
**Produces.** `ubc-speak` waits for exactly this. Do not change it later without telling that session.
```ts
export type MicProblem = 'refused' | 'none' | 'busy' | 'cannot' | 'insecure' | 'frame'
export type Recording = { file: File; seconds: number }
export type Microphone = {
  readonly stream: MediaStream            // for ubc-speak, which only listens to it. This module alone stops its tracks
  level(): number                         // 0 to 1, the real level now
  seconds(): number
  stop(): Promise<Recording>              // always gives what there is, and lets the microphone go
  drop(): void                            // lets the microphone go, and keeps nothing
  ended: Promise<'stopped' | 'dropped' | 'limit' | 'lost'>
}
export function openMicrophone(options: { maxSeconds: number; name: string; signal?: AbortSignal }): Promise<Microphone | MicProblem>
// src/play.ts
export type Player = { play(from?: number): Promise<void>; pause(): void; at(): number; seconds: number }
export function makePlayer(file: Blob): Promise<Player>
```
The kind is the first that `MediaRecorder.isTypeSupported` allows of `audio/mp4`, `audio/webm;codecs=opus`, `audio/ogg;codecs=opus`.
- [ ] Failing tests. Chromium has a pretend microphone (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`); Firefox has `media.navigator.streams.fake`; for WebKit, a stand-in for `getUserMedia` that gives a stream from an oscillator. Test: each `MicProblem`; the light of the microphone is off after `stop` and `drop` (each track is `ended`); the limit; a fresh recording plays under the strict policy; Review Focus 1, 2 and 5.
- [ ] Build, run in three browsers, commit `feat: a microphone and a player for the extras`. **Tell the session `ubc-speak` the commit.**

### Task 2: The element, with `line`
- [ ] Failing tests: the form posts the file and its seconds, the same field as with no script; `required` stops an empty form, in words; each state of the drawing (ready, recording, recorded, sent with words, microphone off); the time is spoken only at the start, the end and the last 10 seconds; the page asks before it closes; Review Focus 3 and 4.
- [ ] Build, run, commit `feat: ubc-record`.

### Task 3: `button` and `takes` (two builders)
- [ ] `button`: one thing to press at each moment, and the focus stays on it; it fits on a phone on its side. Commit.
- [ ] `takes`: the newest is chosen; the form posts only the chosen one; at the most, words say to remove one; "Listen to take 2" is a name. Commit.

### Task 4: The server example, and a real phone
- [ ] `examples/record/server.js`: checks the first bytes and the size, keeps files by person, gives them with `nosniff`, and answers a stranger with 404. A test with two people. Transcription is a function that the app fills in, with a sample answer.
- [ ] Ask Rich to try it on a real iPhone and a real Android phone: record, lock the phone, take a call. No browser test can show that. Then the last task in COMMON.md.

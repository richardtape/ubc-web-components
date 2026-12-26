# A toolbar for ubc-writing, and ubc-speak: design and plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A row of tools in the box where people write, that the app fills, and one tool of ours: speak, and the words come into the box.
**Architecture:** Two pieces. The toolbar is two slots and a frame in `ubc-writing`, in the core. `ubc-speak` is an extra: a button that finds its `ubc-writing`, records, gives the sound to the app, and puts the app's words in the box.
**Tech Stack:** TypeScript, `src/microphone.ts` of `ubc-record`, Playwright.
**Spec:** the first half of this file, and `COMMON.md` (its Global Constraints hold here).

## Design
```html
<ubc-writing name="message" keep="chat" layout="toolbar">
  <label for="message">Your question</label>
  <textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
  <button slot="tools" type="button">Add a file</button>
  <ubc-speak slot="tools-end"></ubc-speak>
  <button slot="tools-end">Send</button>
</ubc-writing>
```
| `layout` of `ubc-writing` | What a person sees |
|---|---|
| none | As today, when there are no tools |
| `toolbar` (the default when there are tools) | The words on top, and the tools below them, in one frame |
| `line` | All on one line. With long text, the tools go below. While a person speaks, the level or the newest words take the place of the box |

- **Named tools are not a third layout.** The app writes words in its buttons, or an icon with an `aria-label`. `ubc-speak look="word"` says "Speak"; the default `look="icon"` is the microphone, with the same name. That gives all three drawings.
- `slot="tools"` is at the start, `slot="tools-end"` at the end. The count of `max` stands in the toolbar. An error and the offer of a draft stand below the frame, never between the words and the tools.
- The tools of the app are its own: files, a choice of sources, a button for a live spoken conversation. We make none of them.
- With no script: the tools are ordinary buttons below the box. `ubc-speak` shows nothing, because it can do nothing.
- A page with no tools looks as it did before, to the pixel.

**How `ubc-speak` gets words.** The element sends nothing. When a person starts, it sends `ubc-speak`:
```js
box.addEventListener('ubc-speak', ({ detail }) => {
  detail.answer(detail.recording.then(({ file }) => {           // words after the person stops
    const body = new FormData()
    body.append('sound', file)
    return fetch('/words', { method: 'POST', body, signal: detail.signal }).then((r) => r.ok ? r.json() : Promise.reject(r))
  }))
})
```
```ts
type Heard = { text: string; unsure?: string[] }                // the whole text until now, each time
type Speak = {
  recording: Promise<{ file: File; seconds: number }>
  pieces: ReadableStream<ArrayBuffer>                           // sound while the person speaks: 16-bit, one channel, 24,000 a second
  signal: AbortSignal                                           // aborts at "drop"
  answer(words: Promise<Heard> | AsyncIterable<Heard>): void    // a list that goes on: the words come while the person speaks
}
```
So the app chooses "after" or "while" by what it answers. With no `answer`, the element warns and gives the microphone back.

**What a person sees:** Speak, then Stop, and "Listening". Two ways to stop: use the words, or drop them. The words go where the caret was. After it: "Check the words. We are not sure of …", and "Take out what I said", until the person changes those words. **Nothing is sent before the person presses Send**, and Send waits while words are on their way.

**When it fails,** what was typed stays, the sound is kept, and there is Try again. Typing always works. The reasons for no microphone are those of `ubc-record`.

**Not the browser's own speech recognition.** It does not work everywhere, and it can send the voice to a company that UBC did not choose. The docs say so, and say: ask which service your data level allows.

**Left out:** a live spoken conversation, reading answers aloud, commands by voice, choosing the language of the speech (the app knows it).

## Review Focus
1. A person types, selects some words and then speaks: nothing that was typed goes, and the words go in one place. (Task 3)
2. The words make the text longer than `max`: all of them stay, and the element says how many are too many. (Task 3)
3. The person leaves the chat, or the app takes the box away, while it records: the microphone goes off. (Task 2)
4. A transcription that comes after "drop", or after the message is sent: it is not put in. (Task 3)
5. In `ubc-chat`: Enter, Stop, the hint and Try again work as before with Send in the toolbar. (Task 1)

## Files
`src/elements/writing.ts`, a block in `src/theme.css` (toolbar); `src/elements/speak.ts`, `src/speak.ts`, `src/sound-pieces.ts` and its worklet as a file of its own; `examples/writing/`, `examples/speak/`, `tests/writing-tools.spec.ts`, `tests/speak.spec.ts`; the usual lines in `src/extras.ts` and `src/types.ts`. **Aim: 700 more bytes in `ubc.js`, and 6,000 for `speak.js`.** The core is shared: tell the coordinator before you start Task 1.

### Task 1: The toolbar (does not wait for the microphone)
- [ ] Failing tests: the frame holds the words and the tools, and the ring of the focus is around both; two slots, at the start and the end; the count, an error, a draft on offer; three tools at 320 px with 200% text; the box grows; `line` goes to two rows with long text and comes back; the caret does not move then; the app adds or removes a tool; Review Focus 5 in `examples/chat/`; **each existing picture and test of `ubc-writing` and `ubc-chat` is the same**.
- [ ] Build, run with the specs of writing and chat, commit `feat: a toolbar in ubc-writing`. This part can be handed over alone.

### Task 2: `ubc-speak` starts and stops
**Consumes:** `openMicrophone` of `src/microphone.ts` (branch `record`, Task 1). Take that commit with `git cherry-pick`. Never write a second one.
- [ ] Failing tests: the button's name changes, and the focus stays; `aria-pressed` is not used, because the name changes; outside a `ubc-writing` it warns and shows nothing; each `MicProblem` in words; Escape drops nothing by accident; Review Focus 3.
- [ ] Build, run, commit `feat: ubc-speak`.

### Task 3: Words after the person stops
- [ ] Failing tests: the words are at the caret, with one space where it is needed; the draft of `keep` has them; "Take out what I said" gives back the exact text; words that are not sure are said below; a failed answer and Try again; hostile words are only text; Review Focus 1, 2 and 4.
- [ ] Build, run, commit `feat: spoken words come into the box`.

### Task 4: Words while the person speaks
- [ ] Prove first, under the strict policy, that a worklet from our own folder gives `pieces` in three browsers.
- [ ] Failing tests: text that changes its last words does not flicker; a screen reader hears that it listens, and the words once, at the end; a lost connection keeps the words that came and the sound. Commit `feat: spoken words come while a person speaks`.

### Task 5: Servers and a real try
- [ ] `examples/speak/server.js` for both ways, with a pretend transcriber, a sign-in, a limit of size and of requests, and no sound kept. The docs show where a real service goes. Look at `~/Developer/MootCourt/server` for a working one, and change nothing there.
- [ ] Ask Rich to try both on a real phone, with a real service that Rich names. Then the last task in COMMON.md.

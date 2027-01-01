# ubc-speak
Dictation in `ubc-writing`. Do not use it for a recording to hand in.

```js
const writeDown = async ({ recording, signal }) => {
const { file } = await recording // after Stop
const body = new FormData()
body.append('sound', file)
const response = await fetch('/words', { method: 'POST', body, signal })
if (!response.ok) throw new Error('no words')
return response.json()
}
document.addEventListener('ubc-speak', ({ detail }) => detail.answer(writeDown(detail)))
```

- Put it after the textarea, in the slot “tools-end”. `look="word"` shows “Speak”.
- `ubc-speak`: listen on the document, and `event.target` is the element. Call `answer` at once, with a promise of `{ text, unsure }`. `unsure` lists doubtful words.
- Live: give `answer` an async list. End it after Stop. `text` has all words until now. Read `pieces` before any `await`: 16-bit, mono, 24,000 Hz.
- Tell the person who gets the voice, in one sentence in the slot “below”. Live sound goes out while the person speaks.
- A `type="button"` that sends with your script must wait: send nothing while the textarea is read-only.
- Your server checks the sender and the size, and asks the service. Never put its key in a page.
- Ask which service your data level allows. Serve HTTPS.

## More
- Its script is `/ui/speak.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-speak.md`.
- Long examples and details: `docs/ubc-speak-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

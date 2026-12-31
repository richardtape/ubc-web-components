# Dictation: reference `ubc-speak`

## How it works {#how}

A tool for the box of `ubc-writing`: a person speaks, and your app writes the words down. The person starts it and stops it.

The element sends the sound nowhere. When a person starts, your app gets the event `ubc-speak`. Call `detail.answer(…)` in its listener at once, with a promise of `{ text }`, or with a list that goes on. With no answer, the element warns, and the microphone goes off.

| What the person does | The sound | The microphone |
|---|---|---|
| presses Stop | goes to your app | goes off |
| presses the button that drops it | is gone, and `signal` aborts | goes off |
| speaks for 5 minutes | goes to your app | goes off, and a sentence says so |
| locks the phone, or the microphone goes away | goes to your app | goes off, and a sentence says so |
| leaves the page, or your app takes the box away | is gone, and `signal` aborts | goes off |
| speaks, and your app hides the box | is gone, and `signal` aborts | goes off |
| resets the form, or your app calls `clearAll` of `ubc-writing` at sign-out | is gone, and `signal` aborts | goes off |
| presses Escape | stays | stays on |
| sends the form, speaks again or presses "Drop it" after a failure | is gone | is off already |

While it listens and while the words are on their way, nobody can type in the box, and Send waits. Nothing is ever sent by itself.

**The words** go in where the caret was, after selected words, with a space where it is needed. The textarea sends `input`. More words than `max` all stay. Then the focus is in the box, and a line below asks the person to check the words. It names the ones in `unsure`. "Take out what I said" gives back the text from before. It goes when the person changes the text, sends the form or speaks again.

**While the person speaks:** give `answer` an async list, such as an async generator. Each `{ text }` has the whole text until now, and your service can change its last words. The words show at their place in the box as they come. The textarea sends one `input`, when the list ends. So end the list after the last words. After Stop, the box waits for that. A drop takes away all the words of the recording.

`detail.pieces` is the sound for such a service: a `ReadableStream` of `ArrayBuffer`. A piece has 100 ms: 16-bit little endian, one channel, 24,000 samples a second. Read it at once, before any `await`, or the first words are not in it. It closes at Stop, and fails at a drop.

**When it fails,** because your promise rejects or your list throws, the typed words stay, and so do the words that came. A list that ends before the person stops counts as a lost connection. The sound stays too, only in the memory of the page. "Try again" sends `ubc-speak` again, with the same sound and a new `signal`, so your listener needs nothing more.

When your app makes the box `readonly` or `disabled` while a person speaks, the box stays closed, and no words go in. The sound stays, and "Try again" works when the box is open again.

It does not use the speech recognition of the browser. That can send the voice to a company that UBC did not choose.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.look = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `look` | `"icon" \| "word"` | What the button shows: a microphone, or a microphone and the word "Speak". The default is "icon". |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-speak` | `CustomEvent<{ recording: Promise<{ file: File, seconds: number }>, pieces: ReadableStream<ArrayBuffer>, signal: AbortSignal, answer: (words: Promise<{ text: string, unsure?: string[] }> \| AsyncIterable<{ text: string, unsure?: string[] }>) => void }>` | A person started to speak. `recording` is a promise of the sound, `{ file, seconds }`. `pieces` is the sound while the person speaks. Give a promise of the words to `answer`, or a list that goes on. Give `signal` to `fetch`. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

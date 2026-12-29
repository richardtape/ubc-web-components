# Spoken answer: reference `ubc-record`

## How it works {#how}

A spoken answer. A student records, listens, records again, and sends it with your form.

Put a label and an `<input type="file" accept="audio/*">` inside. The recording goes into that input, so the form posts it as a chosen file. It also posts its length in seconds, in `<name>-seconds`. When the browser cannot record, a button to choose a file shows in its place.

The page needs HTTPS, and must not refuse `microphone` in `Permissions-Policy`. A frame needs `allow="microphone"`.

A script that sends the form itself calls `form.reset()` when its server has the answer. Until then, the page asks before it closes.

**After it is sent**, write `<audio controls>` in place of the input. For the words of the recording, add `<div data-heard lang="fr">` as a child of the element. Put a word that the computer was not sure of in `<mark data-unsure>`.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `layout` | `"line" \| "button" \| "takes"` | `line` is one line of a form. It is the default. `button` is one large button, for a page with one task. `takes` keeps several recordings, and the student chooses which one to send. |
| `max-seconds`, in a script `maxSeconds` | `number` | It stops there, and keeps what it has. The default is 300. |
| `max-takes`, in a script `maxTakes` | `number` | The most recordings that `takes` keeps at one time. The default is 5. |
| `required` | `boolean` | The form needs a recording. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `words` | `RecordWords` | The app's own words, by name. Without a name, the English words stay. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-recorded` | `CustomEvent<{ file: File, seconds: number }>` | There is a new recording. With `takes`, the form can have another one: read the file from the form. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The label and its input. After it is sent, the audio and the words. |
| `error` | Do not use it. The element puts the error of the form here itself. |
| `file` | Do not use it. The element puts the error of the form here itself, when a person chooses a file. |
| `wrong` | Do not use it. The element puts the error of the form here itself, when there is a recording. |
| `heard` | Do not use it. The element puts your `data-heard` here itself. |

### Words {#word-names}

Set `words` in a script, with only the names that you change. These are the names, and what we say.

Our words. `{time}` is a length, such as "1 minute", `{number}` is a number, and `{button}` is what the button there says. A name with `Help` says what to do.

| Name | Our words |
|---|---|
| `record` | Record |
| `stop` | Stop |
| `again` | Record again |
| `listen` | Listen |
| `pause` | Pause |
| `retry` | Try again |
| `limit` | Up to {time} |
| `none` | Nothing recorded yet |
| `recording` | Recording |
| `start` | Speak now, for up to {time}. Nothing is sent yet. |
| `left` | {time} left. |
| `silent` | We hear nothing. Is the microphone on? |
| `back` | We hear you now. |
| `stopped` | Recorded: {time}. Nothing is sent yet. |
| `full` | It stopped at {time}, the longest that you can record. Nothing is sent yet. |
| `lost` | The recording stopped, because the microphone went away or the page was hidden. We kept {time}. Nothing is sent yet. |
| `short` | That was too short. Speak for at least 1 second. |
| `kept` | Your last recording is still here. |
| `noSound` | This browser cannot play your recording. You can still send it. |
| `missing` | Record your answer first. |
| `missingFile` | Choose a recording first. |
| `noTakes` | No takes yet. Record up to {number}, and send the best one. |
| `takes` | Your takes. Choose the one to send. |
| `take` | Take {number} |
| `listenTake` | Listen to take {number} |
| `pauseTake` | Pause take {number} |
| `another` | Record another |
| `most` | You can keep {number} at most. Remove one to record another. |
| `removeTake` | Remove take {number} |
| `removed` | Take {number} is removed. |
| `chosen` | Take {number} is chosen now. |
| `putBack` | Put it back |
| `isBack` | Take {number} is back. |
| `of` | of {time} |
| `recordHelp` | Press to record. Nothing is sent until you say so. |
| `stopHelp` | Press to stop |
| `chooseFile` | Choose a file |
| `anotherFile` | Choose another file |
| `noFile` | No file chosen yet. |
| `notSent` | Not sent yet |
| `remove` | Remove |
| `heardTitle` | What we heard |
| `computer` | A computer wrote this, and it can be wrong. |
| `unsure` | It is not sure of the underlined words. |
| `refused` | The microphone is off for this page. |
| `refusedHelp` | Allow it in the settings of your browser, then press {button}. |
| `noMicrophone` | We found no microphone. |
| `noMicrophoneHelp` | Connect one, then press {button}. |
| `busy` | Another app uses the microphone. |
| `busyHelp` | Close that app, then press {button}. |
| `cannot` | This browser cannot record. |
| `cannotHelp` | Try another browser. |
| `insecure` | This page cannot use the microphone, because its address does not begin with https. |
| `insecureHelp` | Tell the person who runs this page. |
| `frame` | The microphone is off for this part of the page. |
| `frameHelp` | Allow it in the settings of your browser, then press {button}. If it stays off, open this page in its own tab. |
| `file` | Or record with another app or your phone, and choose the file below. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-warn`, `--ubc-color-bad`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-2`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

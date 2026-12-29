# Notes on a text: reference `ubc-notes`

## How it works {#how}

Notes that belong to exact words of a text, such as the comments of a reader.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.layout = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `layout` | `'margin' \| 'between' \| 'one'` | Where the notes show. "margin": beside the words. "between": below the paragraph. "one": one at a time. The default is "margin". |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `notes` | `{ id: string \| number; quote: string; text: string; before?: string \| null; after?: string \| null; at?: number \| null; by?: string \| null; kind?: string \| null; lang?: string \| null }[]` | All the notes, for an app that draws with a script. They take the place of the list in the HTML. Each one is `{ id, quote, text }`. It can have `before` and `after` (the words around the quotation), `at` (its place in the text), `by`, `kind` and `lang`. An item that is in the HTML too keeps its `<li>`. Only the `<blockquote>` and the `<p>` that are its children change. Its other parts, such as a form or a menu, stay. When the list or a note in it is not right, it warns, and the last notes stay. |
| `words` | `NoteWords` | The app's own words, by name. Without a name, the English words stay. A name in `{}`, such as `{count}`, is filled in. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-note-open` | `CustomEvent<{ id: string }>` | A person opened a note. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The text in an `<article>`, then an `<ol>` with an `<li data-note="…">` for each note. |
| `write` | A `<form>` with a field `quote`, so people can add a note. The element fills `quote`, `before`, `after` and `at`. After a script sent the words, call `form.reset()`. |

### Words {#word-names}

Set `words` in a script, with only the names that you change. These are the names, and what we say.

A second one is for one note, or for a note with no `kind`. A name in `{}` is filled in.

| Name | Our words |
|---|---|
| `add` | Add a note |
| `goOn` | Go on with your note |
| `openAll` | Open all notes |
| `closeAll` | Close all notes |
| `count` | {count} notes<br>1 note |
| `none` | No notes yet |
| `number` | Note {number}, on: {quote} |
| `from` | from {by}<br>From {by} |
| `close` | Close |
| `gone` | Words that are gone |
| `whyGone` | The text changed. These notes stay, but they have no place now. |
| `step` | Note {number} of {count} |
| `before` | Before |
| `next` | Next note |
| `finish` | Finish |
| `addHere` | Add a note to these words |
| `choose` | Choose the sentence that your note is about. You can make it shorter next. |
| `sentenceBefore` | Sentence before |
| `nextSentence` | Next sentence |
| `chooseThis` | Choose this sentence |
| `stop` | Stop |
| `about` | Your note on |
| `unfinished` | This note is not finished. |
| `startLater` | Start one word later |
| `endEarlier` | End one word earlier |
| `cancel` | Do not add it |
| `notThere` | These words are not in the text now. Choose them again. |
| `chooseAgain` | Choose the words again |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`

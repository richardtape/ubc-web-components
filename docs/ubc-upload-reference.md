# File upload: reference `ubc-upload`

## How it works {#how}

Takes files from people, and sends them over a bad connection. A person always knows which files the server has.

Put a label with its `<input type="file">` in it, and a `<ul>` of the files that the server has. Both work without the script. The element shows one list, of the stored files and the new ones.

**How it sends.** A press of the form's button sends the files one after another, each in a post of its own. A post has the other fields of the form, then `upload-id`, then the file. Only status 201 means stored. When all files are stored, the page goes to `next`. The form itself is not posted, and a `submit` listener of the app hears nothing. A `formnovalidate` button posts the form as usual.

**In a larger form**, with `to`, only the hidden fields go with each file. When all files are stored, the form is submitted once, with the same button. It has no file, and an `upload-id` for each stored file. A `submit` listener of the app hears only that. If a file is not stored, the form waits for a new press. A `formnovalidate` button posts the form at once, with no new file.

**The app's list.** Each `<li>` has the id of its file in `data-file`: that is the `upload-id` it came with. The list can change at any time. A file in it is stored. *Remove* posts `remove` with the id, and only status 204 means removed.

**Places.** For a report, photos and data, write one `<div>` for each, with its own label, input and list. Each file goes with the name of its input. `data-max-files` on an input is its limit, and `max-files` is the limit of all together. `data-choose` and `data-more` on an input are the words of its button, before and after the first file.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.atOnce = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `layout` | `string` | The look: "list", "sheets", "line" or "places". The default is "list". |
| `max-files`, in a script `maxFiles` | `number` | The most files, with the stored ones. With a limit of one, a new file replaces the old one. |
| `max-mb`, in a script `maxMb` | `number` | The largest size of one file. 1 MB is 1,024 × 1,024 bytes. |
| `next` | `string` | Where the page goes when all files are stored. The default is this page again. |
| `to` | `string` | The files go to this address, and not to that of the form. It is on this site. |
| `at-once`, in a script `atOnce` | `boolean` | Sends each file when a person chooses it. |
| `clean-photos`, in a script `cleanPhotos` | `boolean` | Takes the hidden details out of each JPEG, such as the place, before it is sent. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `files` | `readonly File[]` | The files that are chosen and not stored. A refused file is not in it. |
| `words` | `UploadWords` | The app's own words, by name. Without a name, the English words stay. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-files` | `CustomEvent<{ files: File[] }>` | A person changed the list, or a file is stored. `files` are those that are chosen, not refused, and not stored. |
| `ubc-uploaded` | `CustomEvent<{ stored: number }>` | All files are stored. `preventDefault()` stops the last step: the move to `next`, or the larger form. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The label with its input, and the list of stored files. |

### Words {#word-names}

Set `words` in a script, with only the names that you change. These are the names, and what we say.

Our words. A second one is for one file, for a limit of one, or for a place. A name in `{}` is filled in.

| Name | Our words |
|---|---|
| `choose` | Choose files<br>Choose a file |
| `more` | Choose more files<br>Choose another file |
| `remove` | Remove |
| `again` | Try again |
| `ready` | Not sent yet |
| `sending` | Sending, {percent}% |
| `stored` | Stored |
| `notStored` | Not stored. |
| `tooLarge` | This file is too large. It can have at most {max} MB. |
| `wrongKind` | This page does not take this kind of file.<br>This place does not take this kind of file. |
| `empty` | This file is empty. |
| `changed` | This file changed, or cannot be read. Remove it, and choose it again. |
| `folder` | This is a folder. Choose the files in it. |
| `tooMany` | You can add at most {max} files. Remove one first.<br>You can add only one file here. |
| `lost` | The connection is slow or lost, you are signed out, or this file changed. Your file is still here. |
| `server` | We could not store this file. You may need to sign in again, in a new tab. Then try again. If this file changed, remove it, and choose it again. |
| `large` | This file is too large. |
| `notRemoved` | Not removed. Try again. |
| `mayStay` | The server did not confirm this. It may have this file. To take it off this list, choose Remove again. |
| `detailsKept` | Hidden details were not removed. |
| `keepOpen` | Keep this page open until your files are stored. |
| `none` | No file chosen yet. |
| `nothing` | Nothing yet. |
| `missed` | Nothing was added. Drop each file on its own place. |
| `full` | {count} of {max} files stored. To add another, remove one first. |
| `missing` | Choose a file first. |
| `start` | Sending {count} files.<br>Sending 1 file. |
| `progress` | {stored} of {count} stored. |
| `allStored` | {count} files stored<br>1 file stored |
| `drop` | Drop your files here<br>Drop your file here |
| `photos` | Photos or files<br>A photo or a file |
| `orChoose` | Or choose files<br>Or choose a file |
| `add` | Add |
| `files` | {count} files<br>1 file |
| `sendingFile` | Sending {name}, {percent}% |
| `stopped` | Sending has stopped. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-upload {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-upload-width` | The widest that ubc-upload becomes. layout="sheets" takes all the width. | `46rem` |
| `--ubc-upload-line` | The thin lines above and below each file. | `var(--ubc-color-line)` |
| `--ubc-upload-name-weight` | The weight of the name of a file. | `650` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-bad`, `--ubc-text-s`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-focus`

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-upload::part(place)` in your stylesheet.

| Part | What it is |
|---|---|
| `place` | An input with its files. |
| `drop` | The box with the button and the files. It has an edge in the layouts "sheets" and "line". |
| `summary` | How many files are stored, in the layout "line". |
| `choose` | The button that opens the input. |
| `list` | The files. |
| `file` | One file. |
| `bar` | How much of a file is sent. |

# Writing: reference `ubc-writing`

## How it works {#how}

An answer in a person's own words. It adds a count and a draft to the textarea inside it. That stays an ordinary textarea: the form posts it, with the script and without it.

**The count.** A character is what `maxlength` and `text.length` count, so an emoji is two or more. A form posts a new line as two characters, so a server changes `\r\n` to `\n` before it counts. The element removes `maxlength`: it cuts a long paste, and the person does not see that. All the words stay, and the form waits until they fit.

**The draft.** `keep` keeps two things, for this address with its query, this `keep` and this `name`:

- the *draft*, in this browser: words that were not sent;
- one *copy*, in this tab, for one hour: the words that were sent, or an earlier draft. A newer copy replaces it. While the box has other words, two buttons offer to put the copy back or to remove it. The offer does not show the words.

| When | The box | The draft | The copy |
|---|---|---|---|
| a person writes |  | is saved | stays, or is the earlier draft that was on offer |
| a person puts words back | gets them | is these words | is the words that were in the box |
| the form is sent, and the page closes |  | is removed, if only white space changed after that | is the sent words |
| the box was empty or not changed when the form was sent |  | an earlier draft on offer is removed | stays, or is that draft |
| a script or the browser stops the form |  | stays | stays |
| the page opens again | gets the draft | stays | is offered |
| the server sends other words | stays | stays, and is offered | stays |
| a person writes before the script loads | stays | is these words | is the old draft |
| `clear()` | stays | is removed | is removed |
| the form is reset | gets the server's words | is removed | is removed |
| `keep`, `name` or the address changes | gets the other draft, if it is empty | stays with its own key | stays with its own key |
| the back button shows the page after sign-out | opens again, with nothing of the first person |  |  |

- The copy and its offer end after one hour, because other people can use the same computer. The words on offer are private. When the offer ends while one of its buttons has the focus, the focus goes to the box.
- A browser does not tell if sent words arrived. So the copy is offered after a good send too, if the box is empty. Show the words that the server has, and there is no offer.
- The sent words are worth more than an earlier draft, because the person chose to send them.
- A script that sends the words itself calls `clear()` after its server has them. `form.submit()` sends no event, so use `requestSubmit()`.

**Sign-out on a computer that people share.** Write `autocomplete="off"` on the textarea, or the browser puts the words back by itself when a person goes back. Load ubc.js on the page that the person sees after sign-out, and add the script below. It removes every draft and copy of this site, and the page needs no box.

`customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`

As a second protection, put the person in `keep`, such as `keep="week-3-4711"`. Then the next person has other drafts.

**The tools.** Put a button of your app in `slot="tools"` or `slot="tools-end"`. Then one frame holds the words and the tools. Write `type="button"` on each tool that does not send the form. A tool has words, or an icon with an `aria-label`.

**What a person adds,** such as files, stands above the words in `<ul slot="added">`. Each line is `<li><span>ice-core.csv</span><button type="button" aria-label="Remove ice-core.csv"></button></li>`. An empty button shows a cross. When a line comes, a screen reader hears its first part, such as "ice-core.csv added". Your script removes a line, and then puts the focus on another part.

| `layout` | What a person sees |
|---|---|
| `toolbar` | The words, and the tools below them |
| `line` | One row: tools, words, tools. Long words take the whole first row, and the tools go below |

The count of `max` stands beside the tools. In `line`, it shows only near the limit, or when the words are long. An error, the offer and the slot `below` stand below the frame.

A script that changes the words must send an `input` event from the textarea, or the count and the draft are old.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.name = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name that the form posts. Give the textarea the same name. If it is different, the element changes it and warns. |
| `max` | `number` | The most characters. The person sees how many are left. |
| `keep` | `string` | Keeps a draft in this browser until the form is sent. Give each question its own `keep`. |
| `layout` | `"toolbar" \| "line"` | Where the tools stand. The default is "toolbar". With no tools, it does nothing. |

### Methods {#methods}

| Name | What it does |
|---|---|
| `clear()` | Removes the draft and the copy of this box, for the present address and in this tab. The words stay in the box, and the next key press saves them again. It never puts words in the box. For sign-out, use `clearAll`. |
| `take()` | Takes the words out of the box, for a script that sends them, such as `ubc-chat`. The person can write the next words at once. It returns a function. Call that when your server has the words. Until then, `keep` keeps them in this tab for one hour, so a person who loads the page again can put them back. This page does not offer them, because your script has them. |
| `customElements.get('ubc-writing').clearAll()` | Removes every draft and every copy of this site from this browser. Call it when a person signs out, on any page. What a person said to a `ubc-speak` on this page goes too, and its microphone goes off. Words stay in a box that is open. An app that signs a person out without loading a page must empty its boxes too. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | A label and its textarea. The textarea stands directly in the element when there are tools. |
| `box` | The element puts the textarea here when there are tools. You do not write it. |
| `added` | What a person added, such as files: a `<ul>` with a line for each. It stands in the frame, above the words. |
| `tools` | Tools of your app, at the start of the toolbar. |
| `tools-end` | Tools at the end of the toolbar, such as Send. |
| `below` | Words below the frame. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-text-s`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-focus`

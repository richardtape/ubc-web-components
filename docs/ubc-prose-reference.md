# AI text: reference `ubc-prose`

## How it works {#how}

Shows long text from an AI or from a person. The text is Markdown, and it is never read as HTML.

The server can write the finished text with `markdownToHtml`. The element leaves it as it is, until a script sets `text` or calls `add`. A script can also give the Markdown to the element. Both ways make the same page from the same text.

It reads paragraphs, headings with `#`, lists, quotes, code, **strong**, *emphasis*, deleted words, links, tables, rules, maths and source marks. HTML shows as words, and a picture shows as its description. Nothing in the text loads anything.

All in it is the text of the writer. What your app says about the text is in `ubc-sources`, after it: the list of sources with what your app checked. Write both.

It shows at most 50,000 characters, about 8,000 words of English, with 4,000 different ones, and 5,000 elements. The sources count in it. A longer text ends with “…”, and `ubc-sources` says so. Put a longer reading in an ordinary page.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.writing = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `links` | `string` | The addresses that a link in the text can start with, with a space between two: "https://ubc.ca/notes /files". The pages of your own app also need it. The default is none. Any other link shows as its words and its address. After a link to another site stands the name of that site. |
| `heading` | `number` | The level of the heading that `#` makes, from 1 to 6. The default is 3. |
| `from` | `"model" \| "person"` | Who wrote the text. For "person", the sources are the notes of the writer: they stand at the end of the text, and nothing says what was checked. The default is "model". |
| `writing` | `boolean` | More words will come. What the element cannot judge yet, such as half of a link, waits. Turn it off at the end of the text. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `text` | `string` | The whole text, as Markdown. When the new text starts with the old one, only the end is new, and a selection stays. |
| `sources` | `{ id: string; title: string; by?: string; href?: string; known?: boolean; places?: { page?: string; quote?: string; checked?: boolean }[] }[]` | The sources that the text can cite with a mark, such as `[^week3]`. Set `known` only for a source that your app found itself. |

### Methods {#methods}

| Name | What it does |
|---|---|
| `add()` | Adds words at the end of the text. Call it for each piece of a reply that arrives. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The text, as the HTML that `markdownToHtml` made. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-control`, `--ubc-color-focus`

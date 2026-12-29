# Cards: reference `ubc-cards`

## How it works {#how}

What people wrote, as a list. It fills a `<ubc-stage>`.

The words can be in any language. They are always shown as words, never as HTML.

The content of the element shows until `items` is set, and when the script does not load. Put a `<ul>` there, with each name in `<small>`.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.moderate = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `moderate` | `boolean` | Adds a button to hide or show each card, and shows the hidden ones. Use it only on a page that the class does not see. |
| `unit` | `string` | What people wrote, in the plural. The default is "answers". It changes "New answers" and "No answers yet.", and it is the name of the list. |

### Data {#properties}

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `items` | `{ id: string \| number; text: string; by?: string \| null; hidden?: boolean \| 0 \| 1 \| null; lang?: string \| null }[]` | The cards, in the order to show them. Send a page that the class sees only the cards that the class may see. `id` is a string or a number, and each card has its own. 1 and "1" are the same id. A card with `hidden` shows only with the attribute `moderate`. `false`, 0, `null` and no value mean that it is not hidden. Any other value hides it. `lang` is the language of the words in `text`, such as "ar". A screen reader then reads them with the right voice. When items have the same id and one of them is hidden, all of them are hidden, also when that one is not right. An item that is not right is left out, and the others are drawn. A value that is not a list draws no cards. The first list that has something in it is not announced. The cards that come after it are. |

### Events {#events}

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-moderate` | `CustomEvent<{ id: string \| number, hidden: boolean }>` | A person pressed Hide or Show. `id` is as the app gave it last: a number stays a number. The card does not change until `items` says so. A double-click on one card, or a held key, sends one event. A second tap on Hide before `items` changes sends the same again. |
| `ubc-refit` | `CustomEvent<null>` | The list needs more or less space. `<ubc-stage>` uses it. |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | What shows until `items` is set. |
| `empty` | What shows when there are no cards. The default is "No answers yet." |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-cards {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-cards-column` | The least width of a column of ubc-cards. 100% always gives one column. | `17em` |
| `--ubc-cards-weight` | The weight of what people wrote. | `600` |
| `--ubc-cards-line` | The line above each card. | `var(--ubc-color-line)` |
| `--ubc-cards-background` | The background of each card. | `transparent` |
| `--ubc-cards-padding` | The space between the words of a card and its two sides. Write the unit. | `0px` |
| `--ubc-cards-radius` | The corners of a card. | `0px` |
| `--ubc-cards-gap` | The space between two cards: first above, then beside. | `0px 2em` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-m`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-action`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-cards::part(list)` in your stylesheet.

| Part | What it is |
|---|---|
| `list` | The list. |
| `card` | One card. |

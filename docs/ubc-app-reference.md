# App frame: reference `ubc-app`

## How it works {#how}

The frame of an app: a header, a link that skips it, links to the main pages, and the content of the page. When the links do not fit, they go behind a button with the word "Menu". On a phone, the header is one line: the name, the app's own thing and Menu. The links and the person are in the menu.

## Reference {#reference}

### Settings {#attributes}

Write these in the HTML, as attributes. In a script, each one is also a property: `element.name = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name of the app. |
| `person` | `string` | The name of the person who is signed in. Leave it out, or empty, when nobody is. |
| `sign-in`, in a script `signIn` | `string` | The address of the page to sign in. The link shows when there is no `person`. |
| `sign-out`, in a script `signOut` | `string` | The address to sign out. The link shows when there is a `person`. |
| `layout` | `"top" \| "side"` | Where the links are. "side" puts them in a column on the left. The default is "top". |
| `bar-place`, in a script `barPlace` | `"name" \| "person" \| "end"` | Where the app's own thing is: beside the name, before the person, or last. On a phone it is always between the name and Menu. The default is "name". |
| `bar-look`, in a script `barLook` | `"plain" \| "filled" \| "block"` | How the app's own thing looks: words after a thin line, a rounded shape, or a block as high as the bar. The default is "plain". |
| `menu` | `"over" \| "push" \| "full"` | How the menu opens on a phone. "over" opens it over the page, with the person last. "push" moves the page down, with the person first and the links in two columns. "full" fills the screen. The default is "over". |
| `aside-name`, in a script `asideName` | `string` | The name of the aside, for a person who uses a screen reader. The default is "Details". |

### Slots {#slots}

| Slot | What goes in it |
|---|---|
| No name | The content of the page. |
| `nav` | Links to the main pages: `<a slot="nav" href="…">`. A group of links is one element that holds a heading and links: `<div slot="nav"><h2>…</h2><ul>…</ul></div>`. The link to this page gets `aria-current="page"`, unless the app sets `aria-current` on a link itself. A link with a hash, such as `/#grades`, never gets it: the app sets it. |
| `bar` | One short thing of the app in the header: words, a link or a button, such as `<span slot="bar">87DDD381</span>`. |
| `aside` | Things beside the content. They go below the content when there is little room. `class="join-code"` on a paragraph or on a `<code>` makes a large code to join with. |
| `footer` | The footer. Nothing shows when the slot is empty. |

## Change its look {#look}

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-app {#own-values}

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-header-background` | The header of ubc-app. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-header-text` | The words, links and focus ring in the header. The links of the phone's menu have it too, but not in the menu "full". | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-header-height` | The least height of the header. On a phone the default is 3.5rem. The header grows when its words need more. | `4rem` |
| `--ubc-bar-background` | The app's own thing in the header, with bar-look="filled" or "block". | `var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text)))` |
| `--ubc-bar-text` | The words and the focus ring of that thing. | `var(--ubc-header-background, light-dark(var(--ubc-color-text), var(--ubc-color-surface)))` |
| `--ubc-side-width` | The width of the column of ubc-app layout="side". | `16rem` |
| `--ubc-side-background` | The background of the column. | `var(--ubc-color-surface)` |
| `--ubc-side-text` | The words, links and focus ring in the column. | `var(--ubc-color-text)` |
| `--ubc-side-edge` | The thin line between the column and the content. | `transparent` |
| `--ubc-side-current-background` | The link to this page, in the column and in a list of links in the aside. | `var(--ubc-color-text)` |
| `--ubc-side-current-text` | The words of that link. | `var(--ubc-color-page)` |
| `--ubc-side-current-edge` | The thick line at the start of that link. | `var(--ubc-side-current-background, var(--ubc-color-text))` |
| `--ubc-aside-width` | The width of the aside of ubc-app. | `18rem` |
| `--ubc-footer-background` | The footer of ubc-app. | `var(--ubc-color-page)` |
| `--ubc-footer-text` | The words, links and focus ring in the footer. | `var(--ubc-color-muted)` |
| `--ubc-footer-edge` | The thin line above the footer. | `var(--ubc-color-line)` |
| `--ubc-band-background` | The background of a band: a part of the content with data-ubc-band. Set the words with it. | `var(--ubc-color-surface)` |
| `--ubc-band-text` | The words, headings, links, quiet buttons and focus ring in a band. | `var(--ubc-color-text)` |
| `--ubc-band-padding` | The space above and below the content of a band. | `2.5rem` |
| `--ubc-band-inset` | The space at the two sides of data-ubc-band="wide". With 0px, a picture touches both edges. Write the unit. | `1.25rem` |

### Shared values that it uses {#shared-values}

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-page-width` | The widest that the content of a plain page becomes. | `64rem` |
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |

### Base values that it uses {#base-values}

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-s`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-space-6`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-focus`

### Values to read, and not to set {#given-values}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-band-room` | Read only. The width of the page of ubc-app, from edge to edge. A band uses it. | `100%` |
| `--ubc-bar-line` | Read only. It is 0 when the app's thing is on the second line of a phone's bar. Then it has no thin line before it. | `1` |

### Parts {#parts}

Use a part only when no named value does what you need. Write `ubc-app::part(header)` in your stylesheet.

| Part | What it is |
|---|---|
| `header` | The header. |
| `content` | The area around the content. |

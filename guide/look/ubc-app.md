# The look of ubc-app

Set a value in your own stylesheet, in `:root` or on one element. The ones that apps change most come first. `guide/look.md` has the values of the whole page, such as the colours and the corners.

A light header, and a quiet column of links:

```css
:root {
…
--ubc-header-background: var(--ubc-color-page);
--ubc-header-text: var(--ubc-color-text);
--ubc-side-background: var(--ubc-color-page);
--ubc-side-edge: var(--ubc-color-line);
--ubc-side-current-background: transparent;
--ubc-side-current-text: var(--ubc-color-action);
--ubc-side-current-edge: var(--ubc-color-action);
…
}
```

| Name | What it sets | Default |
|---|---|---|
| `--ubc-header-background` | The header of ubc-app. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-header-text` | The words, links and focus ring in the header. The links of the phone's menu have it too, but not in the menu "full". | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-side-current-background` | The link to this page, in the column and in a list of links in the aside. | `var(--ubc-color-text)` |
| `--ubc-side-current-text` | The words of that link. | `var(--ubc-color-page)` |
| `--ubc-side-background` | The background of the column. | `var(--ubc-color-surface)` |
| `--ubc-side-edge` | The thin line between the column and the content. | `transparent` |
| `--ubc-side-current-edge` | The thick line at the start of that link. | `var(--ubc-side-current-background, var(--ubc-color-text))` |
| `--ubc-footer-edge` | The thin line above the footer. | `var(--ubc-color-line)` |
| `--ubc-band-background` | The background of a band: a part of the content with data-ubc-band. Set the words with it. | `var(--ubc-color-surface)` |
| `--ubc-band-text` | The words, headings, links, quiet buttons and focus ring in a band. | `var(--ubc-color-text)` |
| `--ubc-bar-background` | The app's own thing in the header, with bar-look="filled" or "block". | from `--ubc-header-text` |
| `--ubc-bar-text` | The words and the focus ring of that thing. | from `--ubc-header-background` |
| `--ubc-side-width` | The width of the column of ubc-app layout="side". | `16rem` |
| `--ubc-aside-width` | The width of the aside of ubc-app. | `18rem` |
| `--ubc-footer-background` | The footer of ubc-app. | `var(--ubc-color-page)` |
| `--ubc-footer-text` | The words, links and focus ring in the footer. | `var(--ubc-color-muted)` |
| `--ubc-header-height` | The least height of the header. On a phone the default is 3.5rem. The header grows when its words need more. | `4rem` |
| `--ubc-side-text` | The words, links and focus ring in the column. | `var(--ubc-color-text)` |
| `--ubc-band-padding` | The space above and below the content of a band. | `2.5rem` |
| `--ubc-band-inset` | The space at the two sides of data-ubc-band="wide". With 0px, a picture touches both edges. Write the unit. | `1.25rem` |

It also uses these values. A change reaches other parts of the page too, so set them on this element alone if you need that:

- `--ubc-page-width`
- `--ubc-heading-weight`
- `--ubc-subheading-letter-spacing`

When no value does what you need, use a part: `ubc-app::part(header)`.

- `header`: The header.
- `content`: The area around the content.

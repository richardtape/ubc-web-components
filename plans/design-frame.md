# The looser frame, 0.2.0: what was chosen

Rich, 2026-12-23, after the three directions: *"yes these are great, if we can have all of these be options within the component so the developer can end up with these should they wish"*. Before that: *"this is a component. A developer needs to be able to adjust these and have them be optional as they see fit for their application."*

The working models: https://claude.ai/artifact/U5RXBM8iBa5gcVGTcpY8x9 (private to Rich). They show the look. This page wins where the two differ.

## Approaches
| | | |
|---|---|---|
| **One frame with separate settings** | Place, shape and menu are chosen apart, so they mix | **Chosen by Rich** |
| Only direction A | Least size, tests and words | Fewer looks |
| One setting with three whole designs | One word to choose | They cannot be mixed |

## The settings
All are optional. The defaults are direction A. The names are my call.

| Setting | Values | Default |
|---|---|---|
| `slot="bar"` | Words, a link or a button of the app | Nothing |
| `bar-place` | `name`: beside the name. `person`: at the right, before the person. `end`: last in the bar. For a laptop: on a phone the order is always the name, the app's thing, Menu | `name` |
| `bar-look` | `plain`: words after a thin line. `filled`: a rounded shape. `block`: a solid block as high as the bar | `plain` |
| `menu` | `over`: a sheet over the page, with the person last. `push`: the page moves down, the person is first, the links are in two columns, and the button says how many there are. `full`: it fills the screen, with *You are here* and the person at the bottom | `over` |
| `data-ubc-band` | On a part of the page. Empty: the colour reaches the edges and the words stay in the column. `wide`: the content uses the full width too | Stays in the column |

**Rich chose this on 2026-12-24:** `menu="full"` has only the large name. The small name beside Close is gone. The whole large name always shows, also when it is short, beside Close.

Named values set the colours of the app's thing and the space at the sides of a wide band. The header's present values keep their names.

## How it behaves
- **Answers of Rich:** one short thing in the bar. It may be a link or a button. With no links, *Sign in* is in the bar and there is no Menu. A person who is signed in with no links has a Menu, with the name and *Sign out*.
- **When a page gets the phone's bar:** always below 30rem of room. From 30rem to 48rem, when all of it does not fit on one line. From 48rem, the rule of 0.1.0 holds, so a laptop page stays the same to the pixel. Room is measured in rem, so large text counts. The choice never depends on the present layout, so it cannot alternate.
- `menu` changes only the phone's menu. On a laptop, many links open the list of 0.1.0.
- **The name gives way first.** When it is shortened, the open menu starts with the full name. With no Menu, the name goes to more lines and is never cut, because nothing else could show all of it. A screen reader always gets the full name.
- **Too much in the bar:** the bar gets a second line, nothing is cut, and the console warns the developer.
- When a window changes size or a tablet turns, the focus stays on the same link or button, and an open menu stays open while there is still a menu. This is tested for each of the three.
- `menu="full"` holds the focus until it closes, and the page behind is not read. The browser does this, with a real dialog, if it can be done. All three close with Escape and give the focus back.
- `layout="side"`: a band goes from the links to the edge of the window.
- **Colours of a band:** two named values, the background and the words, which a developer sets together. Headings and links in the band take the colour of the words. The docs say so, with an example that is easy to read in light and dark.
- With an aside, a band stays inside the content, because the aside is beside it.
- With no script, everything is there, in the order of the page.
- **For ubc-timer:** the height of the bar is a named value. The bar scrolls away with the page, as now.

## Size and proof
- At most 2,200 bytes more in `ubc.js` (the coordinator, 2026-12-23). If the menus do not fit, Rich decides which one waits. The bands are in `theme.css`.
- Every present example is compared with 0.1.0, before and after, in every theme on a laptop, and with text at 200%.

## Words in this release
- In the docs: the smallest page without `ubc-app`, with its own `<main>` and skip link, and a check of `theme.css` on it.
- In the docs, and proposed for `SKILL.md`: *Never style the inside of an element. Set its `--ubc-` values.*

## Left out
A bar that stays at the top while the page scrolls. Icons in the menu. Separate settings for the number of links, the two columns or *You are here*: each belongs to its menu.

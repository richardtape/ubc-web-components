# Join code: the design

**Status: Rich said yes on 2026-12-23, to these defaults too. All of it is built. Rich looked at the finished pages on 2026-12-23: "these look great". The test in a real room is still to come.**
Pictures of all the designs: https://claude.ai/artifact/Bu8UAN9XNoUXLZaDg4CQbL (Rich's page).

## What Rich chose (2026-12-23)
> "I like all of these. Can the component actually have them all, but the developer consuming the component can choose which one make sense given their circumstances?"

So every design is in the set. The developer chooses one for each place, and the three choices do not depend on each other.

## The choices
| Place | Class | When to use it |
|---|---|---|
| **The join page**, before the activity | `join-picture` (default) | A lecture hall. The picture has the full height, and the words are beside it |
| | `join-letters` | Most people type, or use laptops. The code goes across the wall |
| | `join-both` | A classroom of up to about 80, or the topic must be on the wall. Scan and type are equal, below a title |
| **During the question** | `join-line` (default) | One line across the bottom: address, code, picture |
| | `join-corner` | The quietest. A small picture and two lines of words |
| | `join-side` | Late people must scan from farther away. The question loses about a quarter of its width |
| **The phone** | `join-large` (default) | One very large box. After joining, the whole screen is blue |
| | no class | An ordinary page of the set, with help beside the box if the app wants it |

`class="join"` with no second class gives the default for its place. Claude recommended the defaults, and Rich said yes to them with this page.
The documentation starts with this table, so that a developer or an agent chooses by the room and not by taste.

## The answers that matter
- A lecture hall comes first: 100 to 300 people, the back row 15 to 25 m away. People scan and type, in a real mix.
- The wall shows how many have joined, and never names. The presenter starts the first question.
- Anyone with the code joins, with no sign-in. Each app decides how long a code lasts.
- During the question the code is always small. Nothing grows when the presenter asks.
- Someone with no phone uses a laptop, or answers with a neighbour.

## Decided by Claude, and open to change
- The count and the line for people with no phone are ordinary words in the page. An app leaves out what it does not want.
- A code never breaks onto two lines. A long address breaks only after a dot or a hyphen. In the narrow column at the side, a part of more than 15 letters breaks inside, and below a clock a part of more than 10.
- The code is one input, not a box for each letter. That is easier with a screen reader, and for pasting.

## Different from the plan
- The join page can show the picture at the full height of the wall, not 62vh. By the plan's own sum, that reads from about 21 m and not 13 m. **Not measured.**
- There are three layouts for each projector place, where the plan had one. That is more styles to test: each in light and dark, at each window size, with a short and a long address.
- `join-side` stands in a real column of `ubc-stage`, in its slot `side`, which it shares with a clock. Below a clock the picture is beside the words and smaller. When there is no room, the picture goes and the words stay.

## Left out
A code that grows on request, a start at a set time, answers on paper, and any control that lets a presenter change the layout during a class.

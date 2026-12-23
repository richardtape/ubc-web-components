# Decisions made for Rich in 0.1.0

Rich decided the large things. These are the ones that the controller decided while Rich was busy, each with what it costs if it is wrong. Tell the next session which to change. The ones most worth a look are first.

## Worth a look
| Decision | Why | If it is wrong |
|---|---|---|
| A bar is a share of all answers, not of the largest one. `total` changes what a full bar means | Small leads must not look large | Bars look less full |
| `ubc-table` gives no sort button to a column when it cannot be certain of the order | An instructor never sees a console warning, and no order is better than a wrong one | An app must say how to sort dates and letter grades |
| After Send, a copy of a student's words stays in that tab for one hour, offered by a button | A failed send must not lose words | On a shared computer, the next person in that tab can press the button, unless the app calls `clearAll()` |
| Hide is never made to wait, and Show is in another place | Hiding one too many can be undone, hiding too late cannot | A double tap on a page that takes cards away hides two |
| `saved` stays at least 6 seconds, then until the next key or press | WCAG 2.2.1 | A message can stay on a page that nobody touches |
| One script file, made with esbuild, a development tool only | 42 KB in 15 files became 31 KB in one | One more tool to keep |
| No fallback for browsers that cannot make one colour from another | All the supported browsers can | Firefox before 128 shows no colours |
| Three values that Quiet page alone used are gone, and two more | A public name is hard to remove later | Quiet page is further from the picture of B |

## Names
- `wide` on `ubc-table` (was `scroll`, which hides a method of the browser). The event `ubc-moderate` (was `ubc-hide`: it is sent for Show too). Changing them after publishing breaks apps.
- Settings also work as properties. 0, false and "false" turn an on/off setting off.
- The menu is part of `ubc-app`. A menu of actions would be another element, `ubc-menu`, later.

## Hidden cards: when in doubt, hide
- An unclear `hidden` means hidden. An item that is not right is left out alone. A value that is not a list draws no cards. If one of several items with one id is hidden, all are. 1 and "1" are one id. If wrong: an app's mistake empties the list for a moment.
- After a card is removed, the focus goes to a card that has Hide, never to another card's Show.

## Tables and charts
- Stripes on every table. Headings are chosen by meaning, not by place. Words stay whole, so a wide plain table needs the scrolling box.
- A decimal comma is not read as a number. A name with a photo sorts by the name. "Monday" and "December 4" sort by letter: the docs say what to add. A date as SQLite writes it sorts.
- A chart says the number of answers and the leading one, at most every 5 seconds, not each row. If wrong: one sentence to change.
- Ordinary data is accepted: a number as an id, "3" as a count, true and false as Yes and No. If wrong: a looser promise to keep.

## Answers
- One kept copy beside the words in the box. A newer one replaces it. Copies that differ only in white space are not offered. If wrong: a poem loses its line breaks after a failed send.
- An empty send keeps the copy. A draft that differs from the server's words waits until the person acts. The draft belongs to the address, with its query.

## The frame and the projector
- Links go behind Menu when the name and the links need more than two lines. The person's line does not count. If wrong: a header of three lines at some widths.
- `ubc-stage` is a whole page, not a part of `ubc-app`. The large join code is asked for with `class="join-code"`.
- `hidden` always hides, whatever an app's stylesheet says about `display`.

## Colours
- One value, `--ubc-color-brand`, makes a department's colours, and `data-ubc-brand` does it for a part of a page. A colour that is easy to read is used as it is, where that is possible.
- Values for one part are read with a fallback and never declared, so a change reaches any depth.

## How the work was done
- On `main` of a new repository, with separate working copies for work at the same time. The plan here is a copy: the original in the Manifest repository did not change.
- Small faults were fixed in the round where they were found. The controller made four small changes itself, each with a test or a later review: a choice that never stopped drawing, a hidden card that was not right, words in the docs, and two merges.
- Full tests ran during the evening, as Rich said ("carry on please").
- The three later plans were written before 0.1.0 was finished. Each begins by checking itself against it.

## Left for later, known and small
- The words inside the elements are English.
- `examples/look/`, the pictures of the first three directions, is still here. It is not in the package.
- check-theme can miss an import inside an import with a condition. The build does not run on Windows. In a table with merged headings, the sort button can sit under "out of 10". A page that updates by itself needs a Pause button: the docs say so, SKILL.md does not.

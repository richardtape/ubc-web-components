# The design of ubc-diagram

**Status: Rich said yes on 2026-12-24.** *"yes these all look great. Let's build a component that can handle all of these for a developer who can choose which layout and options they want."* No other approval is needed: when it looks like what was shown and all tests pass, the coordinator merges it. More bytes are fine: agree them with the coordinator.
The three looks, live: https://claude.ai/artifact/VW3GG79Dq9C3HPppiU3rev (private to Rich). Their source: `plans/design-diagram/`.

## What it is for
A developer or a model writes Mermaid. The page shows the diagram, its name, and the same facts in words. It is a component for many kinds of apps, so what apps differ on is a setting with a good default.

## What Rich said
- An author can make a box stand out with a fixed name. Yes.
- The app can mark one box as "you are here". Boxes that people press are left out of this version.
- All three looks stay, and the developer chooses.

## The looks
`look` on the element, or `data-diagrams` on any element around it. The nearest one wins. A look is only styles: the HTML inside is the same for each.

| Look | What it is | Use it for |
|---|---|---|
| `figure`, the default | Thin outlines, soft corners, the name below, the words closed | Readings, chat, most pages |
| `key` | Square boxes on a quiet ground. Each has a number, the same as in the list. The list is open, and beside the drawing when there is room | Long diagrams, lessons |
| `board` | Solid boxes, thick lines, questions in white, a large name on top | A projector, one main diagram |

## The settings
| Attribute | Meaning |
|---|---|
| `name`, `describe`, `brief` | As in `2026-12-22-specialist-content.md` |
| `look` | As above |
| `current="C"` | The box where the reader is, by its id in the source. It is filled, says "Here", and the list says "you are here" |
| `direction` | `down`, `up`, `right` or `left`: the way a flowchart runs, in place of what the source says |
| `fit` | `turn`, the default: a flowchart that is too wide is drawn downwards, with narrower boxes. `scroll`: it keeps its form and scrolls in its own box |
| `open` | The list in words starts open. `open="false"` keeps it closed in `key` |
| `words-first` | The words come before the drawing |
| `caption` | `caption="false"` hides the name that people see. With `brief`, `caption` shows it |

In the source, `:::important`, `:::warning` and `:::quiet` after a box. Each has its own edge or sign as well as a colour, and the list says it.
Colours and sizes are named values: `--ubc-diagram-box`, `-edge`, `-line`, `-text`, `-box-text`, `-background`, `-group`, `-line-width`.

## A narrow place
Mermaid cannot know the width on a server. So the renderer makes up to three drawings of a flowchart: as written, downwards, and downwards with narrow boxes. The styles show the first one that fits. 20 boxes went from 3,696 px to 322 px. What is still too wide scrolls in its own box, and words are never made smaller than the text of the page.

## Approaches
1. **One element, looks by name, all by styles** (chosen): one drawing serves each look, on a server too, and an app can change the look without a new drawing.
2. A look that draws again: it could give `board` its own spaces. But a page could not set it around a model's answer from a server.
3. An element for each look: three names for one thing.

So `board` differs a little from the sketch: its boxes have the same spaces and arrows as the others.

## What Mermaid cannot do
Bold words in a flowchart box (it measures ordinary letters), words beside an arrow, its hand-drawn style with our packages.

## Left out
Boxes that people press; the other diagram types; marks in a sequence.

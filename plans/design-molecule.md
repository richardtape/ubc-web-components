# The design of ubc-molecule

**Status: Rich said yes on 2026-12-24.** *"yes these all look great. Let's build a component that can handle all of these for a developer who can choose which layout and options they want."* No other approval is needed: when it looks like what was shown and all tests pass, it goes to the coordinator to merge. More bytes are fine: agree them with the coordinator.
The three looks, live: https://claude.ai/artifact/R1NC4SP7ro265mwuZQpABP (private to Rich). Their source: `plans/design-molecule/` on this branch.

## What it is for
A developer writes SMILES. The page shows the molecule, its name, and the same facts in words. It is a component for many kinds of apps, so what apps differ on is a setting, and each has a good default.

## What Rich said
- Highlighting a part of a molecule: yes. Students who press atoms, and reaction arrows: left out.
- All three looks stay, and the developer chooses.

## The looks
`look` on the element, or `data-molecules` on any element around it. The nearest one wins. The HTML inside is the same for each look.

| Look | What it is | In a `ubc-choice` | Use it for |
|---|---|---|---|
| `figure`, the default | Thin lines, bare on the page, one scale for all molecules, the name below | Two in a row; the chosen one is filled | Readings, long quizzes |
| `board` | Bold, in the middle of a quiet ground, the name on top | Four in a row, two on a phone; the chosen one has a thick edge | A projector, one key molecule, comparing four |
| `beside` | The drawing, and beside it the name, formula and words. One column when narrow. The list of a molecule with fewer than 12 atoms is open | One in a row | Teaching how to read a structure |

## The settings
| Attribute | Meaning |
|---|---|
| `name`, `describe`, `brief` | As in `2026-12-22-specialist-content.md` |
| `look` | As above |
| `mark="2-4 7"` | A band with an edge around these atoms. The numbers are those of the list in words |
| `hydrogens` | Draws every hydrogen |
| `stereo` | Writes (R), (S), (E) and (Z) on the drawing and in the words. Off, because it can be the answer of a question |
| `colors` | Oxygen, nitrogen and other elements have a colour. The letters stay, so colour is never the only sign |
| `caption` | What people see beside the drawing: any of `name formula describe`, or `none`. The default is all three, and `none` with `brief` |
| `open` | The list in words starts open. `open="false"` keeps it closed in `beside` |

Sizes and colours are named values: `--ubc-molecule-size` (the length of a bond), `-line`, `-label`, `-line-width`, `-ground`, `-mark`, `-mark-edge`.

## The same facts in words
The list names each atom, its hydrogens, charge, and what it joins. It says a wedge and a dashed bond as the drawing shows them, and on which sides of a double bond the parts are. It says (R) or (E) only with `stereo`. A marked atom says "marked".

## A wrong drawing is the worst fault
- OpenChemLib draws. We never move a line of it. Our code adds the band and the letters of `stereo`, each in the widest gap between bonds.
- The library takes some wrong SMILES in silence, such as `CC(=O`. So our own reader looks at the source first, and refuses it. After drawing, we count atoms and letters against that reader.
- An atom with too many bonds is drawn, and one sentence under it says so.

## Approaches
1. **One element, looks by name** (chosen): one word to learn, and it is the same as in `ubc-formula`.
2. Only named values: a developer must find a good mix alone.
3. An element for each look: three names for one thing.

## Left out
Pressing atoms; reactions; a circle in benzene; groups written as CH₃ (the library then breaks the drawing); drawing by students.

## Before a release
**A chemist looks at ten drawings.** `content/designs/for-a-chemist/for-a-chemist.html` has them. Nobody has done this yet.

# The design of ubc-formula

**Status: Rich said yes on 2026-12-23: *"I agree with the plan."*** The plan to build it is `plans/2026-12-23-formula.md`.
The three looks, live: https://claude.ai/artifact/1fZNqTvgatACC8dGBcEHpm (private to Rich).

## What Rich said
- Readings come first. The tutor's answer, the quiz and the projector are needed too.
- In the first version the instructor or an AI writes the LaTeX. A separate plan, after this one, helps students to write it.
- An equation has a number only where the author asks. The author writes the number.
- Words for an equation (`describe`) are for a screen reader only. There is no control to copy the LaTeX.
- On the three looks: *"Is it possible that the component can do all of these, and the developer chooses which one they want in each of their scenarios."*

## What we build
One element with three looks. The developer chooses in one of two ways:

| Where | What to write | Example |
|---|---|---|
| One equation | `look` on the element | `<ubc-formula block look="board" number="2.2">…</ubc-formula>` |
| A page, or a part of it | `data-formulas` on any element around the equations | `<main data-formulas="textbook">` |

The nearest one wins, so a page can be `lines` and its key formula `board`. The second way also reaches equations that a model writes, where nobody can add an attribute.

| Look | What it is | Use it for |
|---|---|---|
| `lines`, the default | At the left edge, at the size of the words, the number in front: 2.2 | Worked examples, long calculations, phones, a tutor's answer |
| `textbook` | In the middle, a little larger, the number at the right: (2.2) | A reading with one important equation at a time |
| `board` | Large, on a quiet ground, with "Equation 2.2" above it | A key formula, a projector |

- **A look changes only where things stand and how large they are.** The maths, the number, the words for a screen reader and the order in which it reads are the same in each.
- **A number makes a place to link to.** `number="2.2"` gives the element `id="equation-2.2"`, so `<a href="#equation-2.2">equation 2.2</a>` works. `\tag{2.2}` at the end of the LaTeX does the same as `number`.
- **A theme can adjust any look** with `--ubc-formula-size`, `--ubc-formula-ground` and `--ubc-formula-font`.
- **Long equations** scroll in their own box. The edge that hides more fades. The number stays in sight. The fade needs `content.js`. Without a script the box scrolls, but nothing shows that there is more.
- **On paper** nothing can scroll, so a wide equation becomes smaller until it fits. This needs `content.js` too. Without a script it goes over the edge of the paper.
- **Wrong LaTeX** stands where the equation would stand, with its number, so a link to it still works.

## The ways we looked at
1. **One element, looks by name** (chosen). One word to learn, and each look is tested.
2. Only named values, such as one for the side and one for the ground. A developer must find a good mix alone, and some mixes are bad.
3. Three elements. The Markdown reader makes only `ubc-formula`, so a tutor's answer could have one look only.

## Our own calls, for Rich to correct
- The default is `lines`.
- A projector does not change the look by itself. Equations grow there, in every look.
- On a phone, `board` keeps the margin of the page. In the sketch its ground went to the edges of the screen. That goes wrong inside a chat or a table.
- The fade at the edge replaces the shade of the sketch, because it works on every ground.
- The word "Equation" is English in this version.

## Left out
Numbers that count by themselves; a list of equations; a visible sentence under an equation; copying; writing maths; a look for maths in a line, which always follows the words around it; diagrams of algebra (`\begin{CD}`); commands of one's own (`\newcommand` and `\def`).

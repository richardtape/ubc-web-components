# Design: `ubc-flashcards`

> **Status: Rich said yes on 2026-12-31:** *"yes, approved"*.
> The drawings: https://claude.ai/artifact/CShoktLqJXwDDaDSEnACbM. They also show a "Wall", which Rich left out.

## What it is for
A student looks at a question, thinks, and then sees the answer. Many UBC apps want this for different ends: a self-test, sorting by what is known, spaced review, or the steps of a worked answer. So how a card looks, turns and moves is ours. What a choice means, what is saved and which card comes next is the app's.

BiocBot has such cards today, with "Know it" and "Review again". EngE-AI shows the steps of an answer as cards with one side.

## What Rich asked for (2026-12-31)
| Point | Rich's words |
|---|---|
| Content | *"They need to be able to handle other components like math, images, diagrams, or SMILEs etc."* |
| Access | *"They need to be accessible."* |
| Looks | *"They need to be flexible in design."* |
| Speed | *"'flipping' the card needs to be smooth regardless of what is on them."* |
| After a turn | *"that's the application's decision. We're making a component that can support different use-cases."* |
| Which designs | *"I think we can skip the 'wall' that is unlikely to be used. However the rest are really good and I'd like the component to support those."* |

All else here was our proposal, and Rich approved it.

## Approaches
1. **One element with `layout` (recommended to Rich with the drawings, and chosen).** The HTML of the cards stays the same, and one word changes the design. It is like `ubc-question` and `ubc-notes`.
2. An element for each design. Four names to learn, and a new design means new HTML.
3. Only one card, `ubc-flashcard`, and each app builds the deck. Small, but each app writes the moves, the focus and the piles again. That is the part that is hard to make accessible.

## The layouts
| `layout` | What a person does | Use it when |
|---|---|---|
| `turn` (default) | One card. It turns over in its place | A self-test |
| `piles` | As `turn`. Each choice is a pile, and the card goes to it | Sorting, then one pile again |
| `beside` | Nothing turns. The answer has its own place, beside the question or below it on a phone | Long answers, diagrams, comparing |
| `strip` | The cards are in a row that a person swipes. Each one turns | Cards with an order |

An unknown `layout` warns, and gives `turn`. `piles` with no choices warns, and gives `turn`.

## How a developer uses it
```html
<ubc-flashcards layout="turn">
  <ol>
    <li data-card="aspirin">
      <div>
        <p>Which medicine is this?</p>
        <ubc-molecule name="A common medicine">CC(=O)Oc1ccccc1C(=O)O</ubc-molecule>
      </div>
      <details>
        <summary>Show the answer</summary>
        <div><p><strong>Aspirin</strong>, or acetylsalicylic acid.</p></div>
      </details>
    </li>
  </ol>
  <div data-choices>
    <button type="button" value="again">Review again</button>
    <button type="button" value="know">Know it</button>
  </div>
</ubc-flashcards>
```
- **A side is ordinary HTML**: words, tables, pictures, and our own elements. The element never copies it, never reads it as a source, and leaves it in the page.
- **Why `<details>`:** the answer is closed before the script comes, and when it never comes. So it never flashes, and a person can still open it.
- **A card with no `<details>`** has one side. It has no turn, and its choices show at once.
- **`data-choices`** has as many buttons as the app wants, in its own words. Without it, there are only the turn and the moves.
- **`data-choice="know"` on an `<li>`** is a choice that the app knows, such as one from its server. In `piles` the card is in that pile, and in each layout it counts in `ubc-end`. The app can write it at any time, and it wins over what the element remembers. Taking it away brings the card back. The element reads it and never writes it.

### What the app hears and does
| Event | `detail` | When |
|---|---|---|
| `ubc-flip` | `{ id, side }`, with `side` "front" or "back" | A person turned a card |
| `ubc-card` | `{ id }` | A person came to another card |
| `ubc-choose` | `{ id, value }` | A person pressed a choice. Then the next card comes. With `preventDefault()` nothing moves and nothing counts. The app then writes `data-choice` when its server has it, and `current` for the next card |
| `ubc-round` | `{ ids }` | A person goes through some of the cards again. Those cards have no choice then |
| `ubc-end` | `{ choices }`, a list of `{ id, value }` for the whole deck | In `piles`: no card is left. In the others: a choice, or Next, on the last card in the order |

- `current` is an attribute and a property: the `data-card` of the card that shows. An app sets it to choose the next card, as in spaced review. A change by the app sends no event. (`ubc-flip`, because `ubc-turn` is a message in a chat.)
- The order is the order of the `<li>`. The app can add, take away and move cards at any time. The card that shows stays, by its id. When it is gone, the next one shows.
- `words` replaces our words by name, as in `ubc-record`.

## How it behaves
- **Turning.** The button *Show the answer* is below the card. A press on the card turns it too, but not on a link, a button or a field in it, and not at the end of a selection of text. A second press in the middle of a turn turns it back from there.
- **After the turn** the choices take the place of that button, with *Show the question* beside them. Their room is there from the start, so nothing moves.
- **Moves.** *Previous* and *Next* are above the card, with *Card 3 of 8*. A new card always shows its question first. In `strip`, a swipe does the same as Next, and a card that is turned stays so. The buttons are below the card in the middle. The cards beside it are only to see: a press on one brings it to the middle.
- **`piles`.** Each pile always shows its words and its number of cards, also to a screen reader. It is a button that works only after the turn. Next goes past a card with no choice, and stops at the last one. *8 left* takes the place of *Card 3 of 8*. At the end, a person can go through one pile again, or through all. The other layouts say *That was the last card.*
- **Size.** The place is as high as the highest card, up to 34em, so the buttons stay. In a stage it is only as high as the card that shows. A higher card makes the place grow while it shows. No card scrolls inside itself.
- **On a projector** sizes are in em, and `ubc-refit` tells the stage. `turn` and `beside` are meant for it.

## Access
- The side that nobody sees is `inert`. So a screen reader and the Tab key do not find the answer early.
- After a turn, the focus goes to the new side. It is a group with the name "Question" or "Answer", and a person reads on from there, with the formulas, tables and drawings whole. Tab then reaches the choices. A new card gives the focus to its question.
- Some screen readers say only "Answer" at that moment, and the person moves on to read. We do not read the side out ourselves, because that makes a formula or a table flat. A try with VoiceOver and NVDA must show if this is good enough.
- When the app changes the card, the focus moves only if it was in the cards. We never take it from another part of the page.
- On a side that has the focus, Space turns the card, and the left and right arrows go to another card. Each of these has a button too, and nothing needs a swipe or a drag.
- With less motion set on the device, a card changes sides at once, and a card goes to its pile with no flight.
- Before the turn, nobody can press a choice, and Tab does not reach one.
- Words, 44 px, 320 px, text of 200%, forced colours, light and dark: as for each element.
- Our docs warn about names. A screen reader says the `name` of a molecule or a diagram, so a name must not give the answer away.

## How it stays smooth
- Both sides are drawn before a person can turn the card. The turn moves the finished picture, and only `transform` changes. Nothing is measured, drawn or written during it.
- A press does little work: a class, `inert`, the focus, one event.
- Measured on the drawings on 2026-12-31, on a Mac, with a molecule and then a flowchart: eight turns with no late frame in Chromium, Firefox and WebKit. With 200 cards, a press took 4 to 12 ms.
- A test holds the rule: during a turn, `getAnimations()` has only `transform` and `opacity`. A script to run by hand measures frames, also on a processor that is four times slower. A test of frames on a busy machine would fail for no reason.
- Not known yet: an old phone. Rich can press "Test the turn" on the page with the drawings.

## Goals, and what would make it a failure
- An app changes the design with one word. BiocBot could use it with its own two buttons, its own saving and its own order.
- **Failure:** the answer shows, or is read out, before the turn. The turn stutters. A person with a keyboard loses their place. A choice is sent twice for one press.

## Left out
- Saving, a timetable for review, points and shuffling: the app does these.
- A test or an exam. The answer is in the page, so anybody can find it. `ubc-question` is for that.
- Making and editing cards. Decks and their list. Cards that turn by themselves. Sound.
- "Wall", all cards at once.

## Without the script, and on paper
The cards are a list, each with its question and a closed answer. The choices do not show. On paper, each question has its answer below it.

## Size and files
An extra, so only a page with the tag loads it: `src/flashcards.ts`, the element, and its parts in `src/flashcards/`, one job each. The aim is 9,000 bytes, compressed. The default limit is 8,000, and we raise it with a reason.

## What the builder decides
The words of our buttons, the curve and length of the turn (about 0.4 s), the flight to a pile, the named values for the theme, and how the parts divide the work.

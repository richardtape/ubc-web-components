# Design: `ubc-menu`

> **Status: Rich said yes on 2026-12-25:** *"'Actions' should be changeable as always, but yes, that's a good default. Three dots as a setting is fine, agreed. Yes design approved with that tweak if it's not already incorporated"*
> A fresh reader checked it as a builder on 2026-12-25. The gaps that they found are filled in.
> The drawings: https://claude.ai/artifact/3o8MJPrnacUjZYrMfpMPoU

## What it is for
A button that opens a short list of actions about one thing: Rename, Copy and Delete for a file, a post or a booking. It serves instructors and students, in rows of a table and beside single things. The menu of the page itself is in `ubc-app`, and stays there. What an action does, and who may do it, are the app's.

## What Rich chose (2026-12-25)
| Question | Answer |
|---|---|
| Which design? | *"the button designs look great, I'd like a component that can handle all of those layouts and the application developer can choose which one."* |
| Where, and for whom? | *"Yes your suggestions for the menu are fine."* So: instructors and students, table rows and single things |
| Delete? | It asks again in the same place. An app can use its own dialog |
| The most used action? | It can stay outside, beside the button |
| Choices with a tick? | No. Only actions |

`sheet` is the default. The button says "Actions", an app can change that word, and three dots are a setting. It is an extra, so only a page with a menu loads it.

## Approaches
1. **One element, with one setting for the layout (chosen).** Opening, the keyboard, the question of Delete and the names are written once.
2. An element for each layout. An agent must choose between three names, and a change of layout means new HTML.
3. A pattern with `<details>` and no script. It cannot close on Escape or on a press outside, stay inside the window, or ask before Delete.

## The layouts
| `layout` | What a person sees | Use it when |
|---|---|---|
| `sheet` (default) | On a phone, a panel from the bottom, with the name of the thing on top. On a laptop, the same panel beside the button | Most pages. Long names, and rows that look alike |
| `card` | A small list beside the button, on every screen | Quick, repeated work in a table on a laptop |
| `strip` | The actions unfold in the page, below the row or the thing | Nothing may be covered, and the page may move |

An unknown `layout` gives a warning, and the default.

## How a developer uses it
```html
<form method="post" action="/files/f2">
  <ubc-menu about="Ice core data">
    <details>
      <summary>Actions</summary>
      <ul>
        <li><a href="/files/f2/rename">Rename</a></li>
        <li><button name="action" value="copy">Copy the link</button></li>
        <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
        <li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it."
          data-yes="Delete" data-no="Keep it">Delete</button></li>
      </ul>
    </details>
  </ubc-menu>
</form>
```
| Setting | Meaning |
|---|---|
| `about` | The name of the thing. The button is then "Actions for Ice core data" for a screen reader, and `sheet` has it as its heading. Without it, the element warns |
| `layout` | As above |
| `button="dots"` | Three dots in place of the word. The name for a screen reader stays |
| `data-asks` on a button | This action is dangerous. It stands apart, last, and asks first. The value is the whole question, in the app's own words and language: *Cancel your booking?* |
| `data-note` | What the person must know before they answer: *Another student can take the time at once.* |
| `data-yes`, `data-no` | The words of the two buttons. The defaults are the words of the action, and "Keep it" |

- **Every word can change.** The word on the button is what the app writes in `<summary>`: *Actions*, *Manage*, *Gérer*. With an empty `<summary>` it is "Actions". A screen reader hears that word, then "for", then `about`. For another language, the app writes the whole name in `aria-label` on the `<summary>`, and the element keeps it. `close="Fermer"` changes the word of the Close button in `sheet`. The question, its note and its two buttons are the app's words already.
- **An action is an ordinary link, or an ordinary button of a form.** The element sends nothing itself. An app with a script listens to `submit`, as for any form.
- **An action that is not available** is `disabled`, with the reason in `<small>`. With the script, the keyboard can reach the line, so its reason can be heard.
- **An app's own dialog:** the event `ubc-menu-ask`, with `{ action, about, go }`, comes before the question. After `preventDefault()` the menu closes and asks nothing. The app asks in its own dialog. After a yes it calls `go()`: the element then sends the action with `asked=yes`, and does not ask again.

## How it behaves
- **It is a button that opens a list, not `role="menu"`.** The lines are real links and buttons. `role="menu"` promises the keys and the silence of a desktop menu, takes the meaning of a link away, and allows no reason beside a line and no question. The W3C's own patterns have both forms, and this is the right one for a few ordinary actions.
- Tab goes through the lines. Arrow keys, Home and End do too. Escape, a press outside and the button close it. The focus goes back to the button, but not when the person pressed another control: then it is there. Only one menu is open in a page.
- `sheet` on a phone is a modal `<dialog>`, so the focus stays in it, and it has a Close button. The other forms do not hold the focus.
- **Delete** turns the list into the question, in the same place. The focus goes to *Keep it*. A quick double press deletes nothing.
- After an action the menu closes. **The app says what happened**, with `ubc-message` for example, because only the app knows. After a deletion the app removes the row and moves the focus to the next one. The docs have an example that does both.
- `card` and `sheet` stay in the window, over a header that stays in place, and are not cut by a table that scrolls. `strip` is a part of the page: it scrolls with it. In a table that scrolls sideways, it is as wide as the part in sight, and stays there. When its button scrolls out of sight, `card` and the laptop form of `sheet` close.
- `strip` in a table needs no other HTML: the element makes room in its own row.
- When `strip` opens or closes, what the person pressed stays where it is, if the page can scroll. At the top of a page it cannot, and then the page moves. No empty space stays.
- When the row of an open menu moves or goes, as when `ubc-table` sorts, filters or changes to blocks, the menu closes. The menu sees this itself.
- **The search of `ubc-table` must not read a menu.** Today it would find "delete" in every row. This needs one small change in `src/table.ts`, in the core: it leaves out `ubc-menu`. We ask the coordinator.

## With no script
`<details>` opens the list, and each action works. **A dangerous action still asks:** the element adds `asked=yes` to the form only after a person said yes. So a server that gets `action=delete` without `asked=yes` answers with a page that asks. The docs show that page.

This is for a slip, not for safety. The server also checks who the person is and what they may do, and refuses posts from other sites.

## A limit that stays
`ubc-table` takes no buttons in data from a script (`columns` and `rows`). A table with menus is HTML that the server writes. The docs say so.

## What it costs
In the drawings, the scripts are 3.0 KB for `card` and 3.7 KB for `sheet`, compressed. `strip` is 4.9 KB with the code of its demonstration. An extra may have 8,000 bytes, with about 2 KB for its base. The layouts share the button, the keys and the question. If two layouts and the shared part show that 8,000 is not enough, we stop before the third and bring the numbers to the coordinator. 

The links and buttons stay in the page, in their form, and never go into a shadow root. The script adds one stylesheet for the layouts to the document, in `@layer ubc`, so one class of an app still wins. A small helper in `src/` does this, and `ubc-question` uses it too. `theme.css` has only what shows before the script.

## What to mend from the drawings
- `sheet`: with 200% text at 320 px, the question is partly out of view.
- `strip`: empty space stays when a menu closes at the top of the page. Take it out, and let the page move there. The question on a phone also has a gap.
- `card`: on a very small window, Delete can be half hidden.

## Left out
A menu inside a menu. Choices with a tick. Icons. A swipe to close. Actions on several rows at once. A press with the right mouse button.

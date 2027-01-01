# ubc-menu
A button with a list of actions about one thing. Do not use it for the page's menu, a choice or one action.

```html
<form method="post" action="/files/f2">
<ubc-menu about="Ice core data">
<details>
<summary>Actions</summary>
<ul>
…
<li><button name="action" value="delete" data-asks="Delete “Ice core data”?" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>
</ul>
</details>
</ubc-menu>
</form>
```

In a table, the server writes each row, with one form and one menu in a cell:

```html
<td data-sort="2027-01-12">January 12</td>
<td>
<a href="/files/f2" aria-label="Open Ice core data">Open</a>
<form method="post" action="/files/f2">
<ubc-menu about="Ice core data">
…
</ubc-menu>
</form>
</td>
```

- `<li>`: link or submit button. `about`: the thing.
- `layout`: "sheet", "card" or "strip" (in the page). `button="dots"`.
- After a yes, the post has asked=yes. That is no proof: check the person and their rights. Without it, answer with a page that asks.
- Script: on submit, read new FormData(form, event.submitter) before any await. Say what happened, move the focus.
- `disabled`: say why in `<small>`.
- Words: `close`, `again`. French: `aria-label` on `<summary>`.
- Own dialog: `ubc-menu-ask`, preventDefault(), detail.go().

## More
- Its script is `/ui/menu.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-menu.md`.
- Long examples and details: `docs/ubc-menu-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.

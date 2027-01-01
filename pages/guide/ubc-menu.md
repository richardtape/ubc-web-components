# ubc-menu
A button with a list of actions about one thing. Do not use it for the page's menu, a choice or one action.

<!-- part menu/smallest.html | <form | <ul> | value="delete" | </form> -->

In a table, the server writes each row, with one form and one menu in a cell:

<!-- part menu/table.html | <td data-sort="2027-01-12"> | <ubc-menu about="Ice core data" | </ubc-menu> | </td> -->

- `<li>`: link or submit button. `about`: the thing.
- `layout`: "sheet", "card" or "strip" (in the page). `button="dots"`.
- After a yes, the post has asked=yes. That is no proof: check the person and their rights. Without it, answer with a page that asks.
- Script: on submit, read new FormData(form, event.submitter) before any await. Say what happened, move the focus.
- `disabled`: say why in `<small>`.
- Words: `close`, `again`. French: `aria-label` on `<summary>`.
- Own dialog: `ubc-menu-ask`, preventDefault(), detail.go().

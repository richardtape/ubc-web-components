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

- `<li>`: link or submit button. `about`: the thing.
- `layout`: "sheet", "card" or "strip" (in the page). `button="dots"`.
- After a yes, the post has asked=yes. That is no proof: check the person and their rights. Without it, answer with a page that asks.
- Script: on submit, read new FormData(form, event.submitter) before any await. Say what happened, move the focus.
- `disabled`: say why in `<small>`.
- Words: `close`, `again`. French: `aria-label` on `<summary>`.
- Own dialog: `ubc-menu-ask`, preventDefault(), detail.go().

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/menu.js` yourself.

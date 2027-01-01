# Actions menu `ubc-menu`

A button that opens a short list of actions about one thing, such as a file, a post or a booking. It asks before it deletes.

Accessibility checks:

- [↻ **Automated** changed since 0.5.6](accessibility.md#check-ubc-menu)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-menu)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-menu)
- [– **Phone** not yet](accessibility.md#check-ubc-menu)

[Example: The actions of one post](examples/menu/post.html)

post.html:

```html
<form method="post" action="/posts/p1">
  <ubc-menu about="Post by Ada Lee">
    <details>
      <summary>Actions</summary>
      <ul>
        <li><a href="/posts/p1/edit">Edit</a></li>
        <li><button name="action" value="copy">Copy the link</button></li>
        <li><button name="action" value="delete" data-asks="Delete your post?" data-note="Its 2 replies stay." data-yes="Delete" data-no="Keep it">Delete</button></li>
      </ul>
    </details>
  </ubc-menu>
</form>
```

Each action is an ordinary link, or an ordinary button of a form. So the list opens and each action works without the script too.

## Use it when {#when}

- One thing has a short list of actions, such as a file, a post or a booking.
- Each row of a table, or each item of a list, has actions of its own.
- One action can do harm, such as *Delete*. With `data-asks` on its button, the menu asks before it sends that one.

## Use something else when {#not}

- You need the menu of the page. Use [ubc-app](ubc-app.md).
- A person makes a choice with a tick, such as the order of a list. Use an ordinary `<select>`.
- One or two actions have room. Show the buttons. A menu hides them, and each use needs one more press.
- You need a menu inside a menu, or actions for several rows at once. It has neither.

## What your app must provide {#need}

- The form, the `<details>` and the list of actions, in the HTML. Each thing has a form of its own.
- The name of the thing, in `about`.
- A server that checks each post: who the person is, and what they may do. `asked=yes` is no proof.
- A page that asks, for a dangerous action that arrives without `asked=yes`.
- The words of people, escaped, in the HTML that your server writes.
- The words that say what happened, also when it fails. The menu says nothing, because only your app knows.

[A server to copy](ubc-menu-build.md#example) needs only Node.

## The other pages {#pages}

[Build with it](ubc-menu-build.md) has these parts:

- [The smallest example](ubc-menu-build.md#smallest)
- [Layouts](ubc-menu-build.md#layouts)
- [Data and events](ubc-menu-build.md#data)
- [What your server does](ubc-menu-build.md#server)
- [When things go wrong](ubc-menu-build.md#wrong)
- [Keyboard and screen reader](ubc-menu-build.md#keyboard)
- [Without the script](ubc-menu-build.md#no-script)
- [Limits](ubc-menu-build.md#limits)

[Reference](ubc-menu-reference.md) lists each setting, event, slot, part and named value.

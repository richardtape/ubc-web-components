# Message `ubc-message`

What the page says to a person: it is saved, it failed, or there is nothing here yet. A screen reader says it too.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-message)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-message)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-message)
- [– **Phone** not yet](accessibility.md#check-ubc-message)

[Example: It failed, and the answer is still here](examples/message/failed.html)

failed.html:

```html
<ubc-message kind="failed">
  <p>We could not send your answer. It is still here, so check your connection and send it again.</p>
</ubc-message>
```

You write the words inside the element. `kind` says which of the four kinds it is.

## Use it when {#when}

- Something is saved, and the person must know it.
- Something failed. The message says what happened, and what to do now.
- A place has nothing in it yet. The message says what will be there.
- The person must know something, such as when a quiz closes.

## Use something else when {#not}

- An answer is missing or too long. The form already says that beside the answer.
- You show the result of a quiz. [ubc-choice](ubc-choice-build.md#marked) shows if an answer is right.
- The words are ordinary text. Write a paragraph.
- You ask a question. Use a `<dialog>`.

## What your app must provide {#need}

- The words. For a failure, they say what happened, and what to do now.
- The `kind`: `failed`, `saved`, `empty` or `info`.
- A script that shows the message, when something happens after the page opens.

## The other pages {#pages}

[Build with it](ubc-message-build.md) has these parts:

- [The smallest example](ubc-message-build.md#smallest)
- [Layouts](ubc-message-build.md#layouts)
- [Data and events](ubc-message-build.md#data)
- [What your server does](ubc-message-build.md#server)
- [When things go wrong](ubc-message-build.md#wrong)
- [Keyboard and screen reader](ubc-message-build.md#keyboard)
- [Without the script](ubc-message-build.md#no-script)
- [Limits](ubc-message-build.md#limits)

[Reference](ubc-message-reference.md) lists each setting, event, slot, part and named value.

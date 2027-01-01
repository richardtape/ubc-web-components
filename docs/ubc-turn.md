# Chat message `ubc-turn`

One message of a conversation, with the name of its writer.

Accessibility checks:

- [↻ **Automated** changed since 0.7.0](accessibility.md#check-ubc-turn)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-turn)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-turn)
- [– **Phone** not yet](accessibility.md#check-ubc-turn)

[Example: Eight messages](examples/chat/finished.html)

finished.html:

```html
<ubc-turn id="m1" from="me"><p>Good morning, Mr. Bell. I’m Sam, a student nurse. What brought you in today?</p></ubc-turn>
<ubc-turn id="m2" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">My breathing. I get to the top of the stairs and I have to sit down. My daughter made me come.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
```

[ubc-chat](ubc-chat.md) shows each message with this element. Your server writes the tag, or `ubc-chat` makes it from its data. So you seldom write it yourself.

## Use it when {#when}

- A page has a conversation in [ubc-chat](ubc-chat.md).
- Your server writes the messages of that conversation into the page.
- A message needs a button of your app, such as “Report this answer”.

## Use something else when {#not}

- A message has no conversation around it. Do not use this element alone. It is a part of [ubc-chat](ubc-chat.md).
- You have the words of people. Do not write this tag by hand from them. `turnsToHtml` does that on your server, and makes the words safe.

## What your app must provide {#need}

- A [ubc-chat](ubc-chat.md) around the messages.
- The messages: from `turnsToHtml` on your server, or as the `turns` of `ubc-chat` in a script.
- For each message, who wrote it. Another person needs a name. An AI with no name is called “Assistant”.
- The script of each button that you put in a message.

## The other pages {#pages}

[Build with it](ubc-turn-build.md) has these parts:

- [The smallest example](ubc-turn-build.md#smallest)
- [Layouts](ubc-turn-build.md#layouts)
- [Data and events](ubc-turn-build.md#data)
- [What your server does](ubc-turn-build.md#server)
- [When things go wrong](ubc-turn-build.md#wrong)
- [Keyboard and screen reader](ubc-turn-build.md#keyboard)
- [Without the script](ubc-turn-build.md#no-script)
- [Limits](ubc-turn-build.md#limits)

[Reference](ubc-turn-reference.md) lists each setting, event, slot, part and named value.

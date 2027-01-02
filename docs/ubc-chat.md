# Conversation `ubc-chat`

A conversation with an AI, between people, or both. It has four layouts, and the reply shows while it arrives.

Accessibility checks:

- [✓ **Automated** passed 0.7.1](accessibility.md#check-ubc-chat)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-chat)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-chat)
- [↻ **Phone** changed since 0.3.0](accessibility.md#check-ubc-chat)

[Example: An empty conversation, with first questions](examples/chat/smallest.html)

smallest.html:

```html
<form slot="box" method="post" action="/chat">
<ubc-writing name="message" keep="chat">
<label for="message">Your question</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
</ubc-writing>
<button>Send</button>
</form>
<span slot="note">Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.</span>
```

It shows the messages, and the box to write in. Without the script, a person can still read and send, because the forms post.

## Use it when {#when}

- A student asks an AI, such as a tutor, and reads the reply while it arrives.
- People talk with each other, with an AI as a guide or with none.
- A student practises a talk in a role-play.
- A class reads a talk that is finished.

## Use something else when {#not}

- Nobody replies to the answers. Use [ubc-cards](ubc-cards.md).
- You have one text of an AI. Use [ubc-prose](ubc-prose.md).
- A form has more than one question. Use [ubc-writing](ubc-writing.md).

## What your app must provide {#need}

- A form with `slot="box"`, and in it a box with the name `message`.
- A server that takes each message, and gives the reply.
- A script that listens for `ubc-send`, so that the reply shows while it arrives.
- Words in the slot `note` that say who can read the conversation, and that AI can be wrong.
- The stylesheet `/ui/content/content.css`, when a reply can have [maths or a diagram](ubc-prose-build.md#maths).

[Conversations](chat.md) has the page, the script and the server, step by step.

## The other pages {#pages}

[Build with it](ubc-chat-build.md) has these parts:

- [The smallest example](ubc-chat-build.md#smallest)
- [Layouts](ubc-chat-build.md#layouts)
- [Data and events](ubc-chat-build.md#data)
- [What your server does](ubc-chat-build.md#server)
- [When things go wrong](ubc-chat-build.md#wrong)
- [Keyboard and screen reader](ubc-chat-build.md#keyboard)
- [Without the script](ubc-chat-build.md#no-script)
- [Limits](ubc-chat-build.md#limits)

[Reference](ubc-chat-reference.md) lists each setting, event, slot, part and named value.

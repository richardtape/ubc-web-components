# Dictation `ubc-speak`

A button in the box of ubc-writing: a person speaks, and your app writes the words down. It never sends anything by itself.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-speak)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-speak)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-speak)
- [– **Phone** not yet](accessibility.md#check-ubc-speak)

[Example: A longer answer, with the word on the button](examples/speak/smallest.html)

smallest.html:

```html
<form method="post" action="/answers">
  <ubc-writing name="explain" max="600">
    <label for="explain">Your answer</label>
    <textarea id="explain" name="explain" required></textarea>
    <ubc-speak slot="tools" look="word"></ubc-speak>
    <p slot="below">No service hears you here. The words are made up.</p>
  </ubc-writing>
  <button>Send answer</button>
</form>
```

The element sends the sound nowhere. Your app gets the sound, sends it to your own server, and gives the words back.

## Use it when {#when}

- A person wants to speak a longer answer, or a message in a conversation.
- Your app has a service that writes the words down.
- The person must check the words in the box before they go.

## Use something else when {#not}

- The person hands in the recording. Use [ubc-record](ubc-record.md). This sound is only for the words.
- A person has a live conversation by voice with an AI. Use a tool of your own. Its button can stand in the same box.
- You have no service that writes the words down. The element has none.

## What your app must provide {#need}

- A [ubc-writing](ubc-writing.md) with its textarea. The button stands in its box.
- A listener for `ubc-speak`. It sends the sound to your own server, and gives the words back.
- A server with a service that writes the words down. Never put the key of the service in a page.
- One short sentence near the box that tells the person where the voice goes, before the first press.
- The answer to this question: which service does your data level allow?
- A page over HTTPS. Without it, the browser gives no microphone.

[The voice of a person is private](ubc-speak-build.md#safe) says what more you must do.

## The other pages {#pages}

[Build with it](ubc-speak-build.md) has these parts:

- [The smallest example](ubc-speak-build.md#smallest)
- [Layouts](ubc-speak-build.md#layouts)
- [Data and events](ubc-speak-build.md#data)
- [What your server does](ubc-speak-build.md#server)
- [When things go wrong](ubc-speak-build.md#wrong)
- [Keyboard and screen reader](ubc-speak-build.md#keyboard)
- [Without the script](ubc-speak-build.md#no-script)
- [Limits](ubc-speak-build.md#limits)

[Reference](ubc-speak-reference.md) lists each setting, event, slot, part and named value.

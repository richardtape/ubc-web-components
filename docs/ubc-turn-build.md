# Chat message: build with it `ubc-turn`

## The smallest example {#smallest}

These are messages that the server wrote. [ubc-chat](ubc-chat.md) is around them, and this element shows each one.

### Eight messages

[Example: Eight messages](examples/chat/finished.html)

finished.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Interview with Harold Bell, Nursing practice</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
<ubc-app name="Nursing practice" person="Sam Rivera">
<ubc-chat name="Interview with Harold Bell" by="Harold Bell">
<div slot="top">
<h1>Interview with Harold Bell</h1>
<p>Your talk of 14 January. In class, use the numbers: “What would you ask after line 6?”</p>
</div>
<ubc-turn id="m1" from="me"><p>Good morning, Mr. Bell. I’m Sam, a student nurse. What brought you in today?</p></ubc-turn>
<ubc-turn id="m2" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">My breathing. I get to the top of the stairs and I have to sit down. My daughter made me come.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m3" from="me"><p>When did that start?</p></ubc-turn>
<ubc-turn id="m4" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">Last week, maybe. No, before that. On Sunday I slept in my chair, because I couldn’t lie flat.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m5" from="me"><p>Are you taking your medicines as usual?</p></ubc-turn>
<ubc-turn id="m6" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">Most of them. I stopped the water pill. It had me up all night, and I was tired of it.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
<ubc-turn id="m7" from="me"><p>I understand. What time of day did you take it?</p></ubc-turn>
<ubc-turn id="m8" from="model" by="Harold Bell"><ubc-prose heading="3"><p dir="ltr">After supper. Nobody ever told me when.</p></ubc-prose><ubc-sources></ubc-sources></ubc-turn>
</ubc-chat>
</ubc-app>
</body>
</html>
```

- `from` says who wrote the message: `me`, `person` or `model`. `me` is the person who looks at the page, and `model` is an AI.
- `by` is the name of the writer. A message from `me` says “You”.
- The words of a person are in a paragraph. The words of an AI are in a [ubc-prose](ubc-prose.md).
- The name of an AI always ends with “AI”. No setting removes it.

## Layouts {#layouts}

This element has no layout of its own. The `layout` of `ubc-chat` says how each message looks. [Layouts of ubc-chat](ubc-chat-build.md#layouts) shows the four.

[Change a part of a layout](ubc-chat-build.md#change) says how to change the background of a message, and how to take away its number.

## Data and events {#data}

`turnsToHtml` and the `turns` of `ubc-chat` take the same list of messages.

Each message is `{ id, from, by, text, lang, state, sources }`. The text of an AI is Markdown. The text of a person is plain words, and its lines stay.

`ubc-chat` sends a message again. This element only tells it, with the event `ubc-again`, that a person pressed “Try again”.

[The reference](ubc-turn-reference.md) has each setting, the event and the slots.

### A button of your own {#actions}

Put a button with `slot="actions"` in a message, such as “Report this answer”. Your script listens for its press.

## What your server does {#server}

Your server writes each message into the page.

1. Write `import { turnsToHtml } from 'ubc-web-components'`.
2. Put `turnsToHtml(turns, { by, links, heading })` inside `ubc-chat`. Do not escape the HTML again.
3. Give it the same `by`, `links` and `heading` as the element. In the options, `links` can be a list too.

Do not write the tag by hand from the words of people. `turnsToHtml` makes the words safe.

This element sends nothing. [The server of ubc-chat](ubc-chat-build.md#server) takes each new message.

## When things go wrong {#wrong}

- **A reply is not complete.** Its `state` is `stopped`, `cut` or `failed`. The message says so in words, outside the line around the text of the AI.
- **A person can try again.** The button “Try again” is there only when this person asked, and only when the `ubc-chat` has a box.
- **A message has no writer.** The console warns. It also warns when a person is called AI.

[The reference](ubc-turn-reference.md#how) has the words of each state. [When a reply goes wrong](ubc-chat-build.md#wrong) shows them.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- The name of each writer is a heading, in words. An AI is always called AI.
- The headings in a reply are below the heading of the message.
- `lang` is for the message, and not for its name or our words.
- Each state says itself in words.
- The text of an AI ends at its line, and what the app says is outside it.
- In forced colours, a person still sees whose message it is.
- A word of 2,000 letters with no space fits at 320 px.

[ubc-chat](ubc-chat-build.md#keyboard) says what a screen reader hears when a message comes.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The messages that your server wrote are in the HTML of the page. Without the script, the page still says that a reply is not complete.

## Limits {#limits}

- It is not for a page with no `ubc-chat`.
- It sends no message. `ubc-chat` does that.
- No setting takes “AI” away from the name of an AI.
- The words that the element adds are in English.

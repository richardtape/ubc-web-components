# Conversations

A tutor that answers from the course notes, from the page to the server.

### The tutor. There is no AI behind it here

[Example: The tutor. There is no AI behind it here](examples/chat/tutor.html)

[tutor.html](code/chat/tutor.html.txt): the whole file, 5,926 characters.

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

## 1. The page {#page}

1. Copy the example above, or one of the [other layouts](ubc-chat-build.md#layouts).
2. Keep the name `message` on the box. Your server reads it.
3. Change the words below the box. Say who can read the conversation.
4. If the AI can write maths or diagrams, add the line for `/ui/content/content.css`. [AI text](ubc-prose-build.md#maths) has it, and says how the AI writes them.

## 2. The script of the page {#script}

Call `answer` at once in the listener. Do not write `await` before it.

ask.js:

```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/chat', detail.request))
})
```

When this script does not load, the form posts, and your server answers with the whole page.

## 3. The server {#server}

The server saves the message, and then sends the reply piece by piece with `startReply`.

[server.js](code/chat/server.js.txt): the whole file, 3,166 characters.

- Save the message before `startReply`. The browser then forgets the draft of the person.
- Give the `ids`. Then a list from your server and the messages in the page are the same ones.
- Send the sources before the words.
- Set `known` only for a source that your app found itself. Set `checked` only when `quoteIsIn` says yes.
- Limit the length of a message on the server. A browser can send anything.
- Give each person only their own conversation. An `id` from the browser is not a proof.
- For maths in saved replies, write `await drawIn(turnsToHtml(turns, settings))`. Import `drawIn` from `ubc-web-components/content`. Without it, the browser draws them, and a page with no script shows the LaTeX.
- In a long conversation, give each message a call of `drawIn` of its own. One call stops after about 20,000 tags, and the browser draws the rest.

## How a reply ends {#ends}

| What happens | What the person reads |
|---|---|
| The person presses Stop | This reply was stopped. It is not complete. |
| `reply.end('cut')`, or the connection breaks | This reply was cut off. It is not complete. |
| `reply.fail()`, status 500, or no network | We could not get a reply. Your message is still here. |
| Status 401 or 403 | You are signed out, or you may not use this. Sign in, and try again. |
| Status 413 | Your message is too long. Make it shorter. |
| Status 429 | Many people are asking now. Wait a minute, then try again. |

After each of these stands “Try again”. It posts the message again. When your server has the message already, the form also has `again`, with the `id` of that message. Keep one question, and not two.

## A conversation between people {#people}

When no AI answers, save the message and answer with status 204. Then give the new list to `turns`, on each page that shows the conversation.

seminar.js:

```js
const chat = document.querySelector('ubc-chat')
let latest = 0
const load = async () => {
  const number = ++latest
  const answer = await fetch('turns.json').catch(() => {})
  const turns = answer?.ok && await answer.json()
  // An older answer can come after a newer one. It does not count.
  if (turns && number === latest) chat.turns = turns
}
// The server answers 204: it has the message, and no AI answers it.
chat.addEventListener('ubc-send', ({ detail }) => {
  detail.answer(fetch('/messages', detail.request))
})
load()
// Call load() again when your server says that there is something new.
```

## What we cannot do for you {#own}

- We cannot say if a reply is true. Tell people to check what matters.
- A person who has heavy thoughts can write them to an AI. Decide with your faculty what the app says then.
- Nobody has tried a conversation with a real screen reader yet. [Accessibility](accessibility.md) says what we tested.

# The chat: what Rich chose, and what changes in the plan

**Rich, 2026-12-24/25, about the four designs** (Study page, Transcript, Round table, Face to face): *"I like them all. And I think the component should be able to handle all of these designs and layouts. I approve of this. Please build the component so that application developers can use this component in their apps to get any of these layouts and customizations therein. Remember WCAG 2.2 AA compliance. Please build this yourself, making good decisions."*

The four open questions got no separate answers, so they stand as they were proposed on the design page that Rich approved.

| Question | Decision |
|---|---|
| All four? | Yes: `layout="transcript\|study\|round\|facing"` on `ubc-chat`. The HTML and the script of the app are the same in each |
| The default | `transcript` |
| Sources | Open in `study`, beside the answer when there is room. Folded to one line in the others, and the line says how many are not checked. `sources="open\|folded"` changes it |
| Earlier messages in `facing` | Behind one button. `history="all\|last"` changes it, in each layout |

## What is different from the plan
- **Settings that are new on `ubc-chat`:** `layout`, `sources`, `history`, and `start` (the number of the first message, when a link leads to older ones).
- **Slot `top`** holds the heading of the page and a sentence, so that they stand in line with the messages.
- **The number of a message** (transcript) is text, so a person can search for it and hear it. `ubc-turn::part(number)` can hide it.
- **`chat.js` holds its own copy of the base, and imports nothing.** The plan had `import './prose.js'`. After the plan, the core learned to load each extra by its tag, and the rule is that no script asks for another file. The core loads `prose.js` when a message with `ubc-prose` comes.
- **The reply shows when the server answers**, and not at the press: only then do we know that an AI answers and not only people (204). After 1 s with no answer the message says *Sending.*
- **A message that the server did not take** says so itself, and has *Try again*. A reply that failed has its own message.
- **Try again** posts `message`, and `again` with the id of the message when the server has it. So a server keeps one question.
- **The place of the reader** is held by `ubc-chat` itself, for each change of height above, and not only for `ubc-drawn`. The browser's own scroll anchoring is off inside the chat, so that the two never add up.
- **The focus behind the bar:** the chat moves the page itself. A `scroll-padding` on the page would move the page at each key in the box.
- **`turnsToHtml(turns, options)`** for the server. Without it each app escapes the words of people by hand, and one mistake there is a hole.
- **`ubc-writing.take()`** is the small method. It gives the words the same protection as a form that the browser sends: they stay in this tab for an hour, until the server has them.
- *"This reply was stopped. It is not complete."* stands in place of the older *"You stopped this reply"*: the server cannot know who stopped it.

## Known limits
- A box keeps one copy of sent words. When message A failed and B is sent after it, A stays on the page with *Try again*, but a page that is loaded again offers B only.
- Without `ids` from the server, the chat finds its own message in a list by the words. So give the ids.
- Nobody has tried it with a real screen reader, a real phone or the real Safari.

## Left out
Files in a message, editing, voice, ratings, opening at the newest message (link to `#id` for that), hiding the rows of a very long conversation.

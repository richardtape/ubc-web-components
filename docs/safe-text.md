# Safe text

How to show words that an AI or a student wrote, so that they cannot harm the page.

## What to do {#do}

1. For a conversation, use [ubc-chat](ubc-chat.md). On the server, write its messages with `turnsToHtml`.
2. For a long text in Markdown, use [ubc-prose](ubc-prose.md). On the server, write it with `markdownToHtml`.
3. For short answers, use [ubc-cards](ubc-cards.md) or [ubc-table](ubc-table.md), and give them data.
4. For your own HTML on a server, [escape the words](app.md#escape) first.

## What not to do {#not}

- Do not use another Markdown package for these words. Many of them let HTML, pictures and links through.
- Do not write the words into HTML yourself, and do not use `innerHTML` for them.
- Do not list a site in `links` that sends people on to other sites.

## Say where a link can go {#links}

An AI can write a link that takes the words of a person to another site. So a link works only when its address starts with one that you list. [See the rules for links](ubc-prose-build.md#links).

## Maths {#drawings}

For finished text with maths, write `await drawIn(markdownToHtml(text))` on the server. Import `drawIn` from `ubc-web-components/content`. [Maths and chemical equations](ubc-formula-build.md#draw) shows how.

## What we do not do {#limits}

- We cannot say if a text is true.
- Our words on a source say what your app checked, and only that.
- Limit the length of a text on your server, and let a teacher remove a message.

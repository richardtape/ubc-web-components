# ubc-cards
What people wrote, as a list. Do not use it for cards that a person turns: `ubc-flashcards`. Set `items` in a script: all cards each time, first card first.

```html
<ubc-cards></ubc-cards>
```

```js
document.querySelector('ubc-cards').items = [
{ id: 'a1', text: 'Dark roads and roofs hold the heat.', by: 'Priya' },
{ id: 'a2', text: 'There are fewer trees.' },
]
```

- `id`: a string or a number, its own for each card. Optional: `by`, a name, and `lang`, their language.
- `unit`: what people wrote, in the plural. The default is "answers".
- `slot="empty"`: what shows when there are no cards.

For a projector, send the newest 8. Cards that change by themselves need a Pause button.

To hide cards, write `<ubc-cards moderate>` on the presenter's page only. On `ubc-moderate`, save its `event.detail`, `{ id, hidden }`, on your server. Then set `items`: the card changes only then. The presenter's list keeps it, with `hidden: true`. Never send a hidden card to the class.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/cards.js` yourself.

# Cards `ubc-cards`

What people wrote, as a list of cards. Use it for questions, comments and short answers, on a projector or on a page.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-cards)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-cards)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-cards)
- [– **Phone** not yet](accessibility.md#check-ubc-cards)

[Example: What the class wrote](examples/cards/phone.html)

phone.html:

```html
<ubc-cards>
  <ul>
    <li>Why clouds can cool and warm at the same time <small>Priya</small></li>
    <li>The units on the forcing graph</li>
    <li>I can say what positive feedback is, but not why it does not run away for ever. <small>Mei-Ling</small></li>
    <li lang="ar" dir="auto">لماذا يستغرق المحيط كل هذا الوقت ليسخن؟ <small>ليلى</small></li>
    <li>Which feedbacks are fast and which are slow <small>Sam</small></li>
    <li>Nothing yet 🎉 <small>Tomás</small></li>
  </ul>
</ubc-cards>
```

A script sets `items`, the list of the cards. The list inside the element shows until then, and when the script does not load.

## Use it when {#when}

- People wrote questions, comments or short answers, in any language.
- A class reads them on a projector or on a page.
- A presenter must be able to hide a card.

## Use something else when {#not}

- You need boxes with a title and a link. A card has only words and the name of the person.
- You show the number of people that chose each answer. Use [ubc-chart](ubc-chart.md).
- You show records with columns. Use [ubc-table](ubc-table.md).

## What your app must provide {#need}

- The list of the cards, from your server. Each card has its own `id`.
- A server that never sends a hidden card to a page that the class sees.
- A server that refuses very long answers.
- A listener for `ubc-moderate` on the page of the presenter. It sends each change to your server.
- A Pause button, when the cards change by themselves.

## The other pages {#pages}

[Build with it](ubc-cards-build.md) has these parts:

- [The smallest example](ubc-cards-build.md#smallest)
- [Layouts](ubc-cards-build.md#layouts)
- [Data and events](ubc-cards-build.md#data)
- [What your server does](ubc-cards-build.md#server)
- [When things go wrong](ubc-cards-build.md#wrong)
- [Keyboard and screen reader](ubc-cards-build.md#keyboard)
- [Without the script](ubc-cards-build.md#no-script)
- [Limits](ubc-cards-build.md#limits)

[Reference](ubc-cards-reference.md) lists each setting, event, slot, part and named value.

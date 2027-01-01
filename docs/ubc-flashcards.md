# Flashcards `ubc-flashcards`

A deck of cards that a person turns: first the question, and then the answer.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-flashcards)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-flashcards)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-flashcards)
- [– **Phone** not yet](accessibility.md#check-ubc-flashcards)

[Example: Three cards of a course](examples/flashcards/smallest.html)

smallest.html:

```html
<ubc-flashcards>
  <ol>
    <li data-card="osmosis">
      <div><p>What is osmosis?</p></div>
      <details>
        <summary>Show the answer</summary>
        <div><p><strong>Water moves through a membrane</strong> to the side with more dissolved in it.</p></div>
      </details>
    </li>
```

A side holds ordinary HTML, such as words, a table, a picture or a formula. Your app hears each turn, each move and each choice, and decides what a choice means.

## Use it when {#when}

- A student tests what they know, alone, on a phone or a laptop.
- The student says how it went, such as “Know it”, and your app chooses the next card.
- A class says the answer, and then you turn the card on a projector.

## Use something else when {#not}

- It is a test or an exam. The answer is in the page, so anybody can find it. Use [ubc-question](ubc-question.md).
- The student chooses one of several answers. Use [ubc-choice](ubc-choice.md).

## What your app must provide {#need}

- A list, with an `<li>` for each card.
- A name for each card, in `data-card`. The events have this name.
- A place to keep the choices. The element saves nothing.

## The other pages {#pages}

[Build with it](ubc-flashcards-build.md) has these parts:

- [The smallest example](ubc-flashcards-build.md#smallest)
- [Layouts](ubc-flashcards-build.md#layouts)
- [Data and events](ubc-flashcards-build.md#data)
- [What your server does](ubc-flashcards-build.md#server)
- [When things go wrong](ubc-flashcards-build.md#wrong)
- [Keyboard and screen reader](ubc-flashcards-build.md#keyboard)
- [Without the script](ubc-flashcards-build.md#no-script)
- [Limits](ubc-flashcards-build.md#limits)

[Reference](ubc-flashcards-reference.md) lists each setting, event, slot, part and named value.

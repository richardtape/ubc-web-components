# Question `ubc-question`

More than a choice: put in order, match, fill the blank, or write a number with its unit. It has three layouts, and your server marks the answer.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-question)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-question)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-question)
- [– **Phone** not yet](accessibility.md#check-ubc-question)

[Example: Put in order](examples/question/order.html)

order.html:

```html
<form method="post" action="marked.html">
  <ubc-question kind="order" required>
    <fieldset>
      <legend><h1>Water leaves the sea and comes back to it. Put the steps in order.</h1> <small>Start at the sea.</small></legend>
      <ol>
        <li><label for="condensation">Condensation</label>
          <select id="condensation" name="condensation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
        <li><label for="runoff">Runoff</label>
          <select id="runoff" name="runoff"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
        <li><label for="evaporation">Evaporation</label>
          <select id="evaporation" name="evaporation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
        <li><label for="precipitation">Precipitation</label>
          <select id="precipitation" name="precipitation"><option value="">Place</option><option>1</option><option>2</option><option>3</option><option>4</option></select></li>
      </ol>
    </fieldset>
  </ubc-question>
  <button>Send answer</button>
</form>
```

The fields inside stay ordinary fields. The form posts them, with the script and without it.

## Use it when {#when}

- A person puts lines in order, matches them, fills a blank or writes a number.
- A quiz or an exam has such questions, and your server marks them.
- The same question is for a phone, an exam or a projector. Its three layouts take the same HTML.

## Use something else when {#not}

- A person picks from answers that you wrote. Use [ubc-choice](ubc-choice.md).
- The answer is in sentences. Use [ubc-writing](ubc-writing.md).
- The quiz has a time limit. Add a [ubc-timer](ubc-timer.md), because this element has no clock.
- The page must mark the answer. This element gives no points and marks nothing.

## What your app must provide {#need}

- The `<fieldset>` with the question in its `<legend>`, the fields, the form and the button. They are ordinary HTML.
- A server that shuffles the lines and the partners, checks each value, and marks the answer.
- The right answer, which stays on your server until the person can no longer answer.
- Words before the first question that say what is required. The element does not say this to the person.
- A name in words for each formula and each picture.
- The marks, the right answers and the explanations, in the HTML of the marked question.

[A quiz and its server](question-server.md) has a whole server to copy.

## The other pages {#pages}

[Build with it](ubc-question-build.md) has these parts:

- [The smallest example](ubc-question-build.md#smallest)
- [Layouts](ubc-question-build.md#layouts)
- [Data and events](ubc-question-build.md#data)
- [What your server does](ubc-question-build.md#server)
- [When things go wrong](ubc-question-build.md#wrong)
- [Keyboard and screen reader](ubc-question-build.md#keyboard)
- [Without the script](ubc-question-build.md#no-script)
- [Limits](ubc-question-build.md#limits)

[Reference](ubc-question-reference.md) lists each setting, event, slot, part and named value.

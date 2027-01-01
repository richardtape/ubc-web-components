# Choice `ubc-choice`

A question that a person answers with a choice: one answer, more than one, or a rating. The choices are large, for a thumb on a phone.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-choice)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-choice)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-choice)
- [– **Phone** not yet](accessibility.md#check-ubc-choice)

[Example: One answer](examples/choice/one.html)

one.html:

```html
<form method="post" action="sent.html">
  <ubc-choice name="gas" kind="one" required>
    <fieldset>
      <legend><h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1></legend>
      <label><input type="radio" name="gas" value="water"> Water vapour</label>
      <label><input type="radio" name="gas" value="carbon-dioxide"> Carbon dioxide</label>
      <label><input type="radio" name="gas" value="methane"> Methane</label>
      <label><input type="radio" name="gas" value="ozone"> Ozone</label>
      <label><input type="radio" name="gas" value="nitrogen"> Nitrogen</label>
    </fieldset>
  </ubc-choice>
  <p>You can change your answer until voting closes.</p>
  <button>Send answer</button>
</form>
```

It makes the large choices from the inputs inside it. They stay ordinary inputs, so the form posts the answer, with the script and without it.

## Use it when {#when}

- A poll, a quiz or a survey asks a question with a few choices.
- A person chooses one answer, more than one, or a number in a rating.
- A person books a time. [Times to book](times.md) shows how.
- The server marks the answer, and the page then shows the result.

## Use something else when {#not}

- There are more than about ten choices. Use a `<select>` in a `<label>`. [Times to book](times.md) are different.
- The answer is in words. Use [ubc-writing](ubc-writing.md).
- A choice must change a page immediately. This element is an answer in a form.

## What your app must provide {#need}

- The fieldset with the question, the inputs, the `<form>` and the button. They are ordinary HTML.
- A server that takes the post of the form, and checks the answer again.
- The right answer, which stays on the server. The server marks the answer, because the element does not.
- Words before the first question that say which questions need an answer. The element does not add such words.

## The other pages {#pages}

[Build with it](ubc-choice-build.md) has these parts:

- [The smallest example](ubc-choice-build.md#smallest)
- [Layouts](ubc-choice-build.md#layouts)
- [Data and events](ubc-choice-build.md#data)
- [What your server does](ubc-choice-build.md#server)
- [When things go wrong](ubc-choice-build.md#wrong)
- [Keyboard and screen reader](ubc-choice-build.md#keyboard)
- [Without the script](ubc-choice-build.md#no-script)
- [Limits](ubc-choice-build.md#limits)

[Reference](ubc-choice-reference.md) lists each setting, event, slot, part and named value.

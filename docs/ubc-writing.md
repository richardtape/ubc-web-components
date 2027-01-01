# Writing `ubc-writing`

An answer in the words of the person. It counts the characters, gives more room when needed, and can keep a draft.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-writing)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-writing)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-writing)
- [↻ **Phone** changed since 0.5.0](accessibility.md#check-ubc-writing)

[Example: A draft that stays](examples/writing/reflection.html)

reflection.html:

```html
<form method="post" action="sent.html">
  <ubc-writing name="reflection" max="500" keep="week-3">
    <h1><label for="reflection">What changed your mind this week?</label></h1>
    <p id="reflection-help">Write three or four sentences about one idea from class. We keep a draft in this browser until you send it.</p>
    <textarea id="reflection" name="reflection" aria-describedby="reflection-help" autocomplete="off" required></textarea>
  </ubc-writing>
  <button>Send reflection</button>
  <button type="reset" class="quiet">Delete my draft</button>
</form>
```

It adds the count and the draft to the textarea inside it. The textarea stays ordinary, so the form posts the words, with the script and without it.

## Use it when {#when}

- A person answers in their own words, such as in a reflection.
- The answer has a limit of characters.
- A person must find a draft again after the page closes.
- Your app has tools for the words, such as “Add a file”.

## Use something else when {#not}

- The answer is a name, a number or a date. Use an `<input>` in a `<label>`.
- The words need bold, lists or pictures. This is plain text.

## What your app must provide {#need}

- The `<textarea>`, its `<label>`, the form and the button.
- A server that checks the length too, and refuses a longer text. Anyone can send words without your page.
- The words that your server has, in the textarea, when the page opens again.
- For a draft: `autocomplete="off"` on the textarea, and a page after sign-out that removes all drafts.

[Keep a draft](ubc-writing-build.md#keep) says how to protect the words on a computer that people share.

## The other pages {#pages}

[Build with it](ubc-writing-build.md) has these parts:

- [The smallest example](ubc-writing-build.md#smallest)
- [Layouts](ubc-writing-build.md#layouts)
- [Data and events](ubc-writing-build.md#data)
- [What your server does](ubc-writing-build.md#server)
- [When things go wrong](ubc-writing-build.md#wrong)
- [Keyboard and screen reader](ubc-writing-build.md#keyboard)
- [Without the script](ubc-writing-build.md#no-script)
- [Limits](ubc-writing-build.md#limits)

[Reference](ubc-writing-reference.md) lists each setting, event, slot, part and named value.
